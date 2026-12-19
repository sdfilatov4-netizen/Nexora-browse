using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Text.Json;
using System.Runtime.InteropServices;
using Timer = System.Windows.Forms.Timer;

namespace Nexora;

sealed partial class Browser : Form
{
    readonly WebView2 shell = new();
    readonly List<Tab> tabs = [];
    readonly Stack<string> closed = new();
    readonly Timer sleeper = new() { Interval = 15000 }, writer = new() { Interval = 650 };
    readonly Timer titleTimer = new() { Interval = 100 };
    readonly Prefs prefs;
    readonly string file, profile;
    readonly bool test;
    Task pendingSave = Task.CompletedTask;
    bool importing;
    const string Home = "https://ui.nexora.invalid/";
    CoreWebView2Environment engine = null!;
    Tab selected = null!;
    int next, top = 92, left = 56, right;
    bool ready, exiting, full;
    FormWindowState previous;
    Rectangle beforeFull;
    FormWindowState lastVisible = FormWindowState.Normal;
    string Wallpaper => Path.Combine(profile, "wallpaper.jpg");
    [DllImport("dwmapi.dll")]
    static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);
    [DllImport("dwmapi.dll")]
    static extern int DwmGetWindowAttribute(IntPtr hwnd, int attribute, out int value, int size);
    int cornerMode;

    void UpdateFrame()
    {
        int mode = !full && WindowState == FormWindowState.Normal ? 2 : 1;
        if (cornerMode == mode || !IsHandleCreated) return;
        cornerMode = mode;
        if (OperatingSystem.IsWindowsVersionAtLeast(10, 0, 22000))
            DwmSetWindowAttribute(Handle, 33, ref mode, sizeof(int));
        Send(new { maximized = mode == 1 });
    }

    public void ShowExisting()
    {
        if (WindowState == FormWindowState.Minimized) WindowState = lastVisible;
        Activate();
    }

    public Browser(string folder, bool smoke)
    {
        test = smoke;
        profile = folder;
        prefs = Prefs.Load(file = Path.Combine(profile, "browser.json"));
        InitDownloads();
        Text = "NEXORA";
        Icon = new Icon(Program.Resource("nexora.ico"));
        FormBorderStyle = FormBorderStyle.None;
        BackColor = Color.FromArgb(14, 23, 30);
        StartPosition = FormStartPosition.CenterScreen;
        var area = Screen.PrimaryScreen!.WorkingArea;
        MaximizedBounds = new Rectangle(Point.Empty, area.Size);
        MinimumSize = new Size(720, 470);
        Size = new Size(Math.Min(area.Width, prefs.width > 0 ? prefs.width : 1360),
            Math.Min(area.Height, prefs.height > 0 ? prefs.height : 854));
        shell.DefaultBackgroundColor = BackColor;
        Controls.Add(shell);
        InitStartupCheck();
        ShowGreeting(false);
        Resize += (_, _) => Place();
        DpiChanged += (_, _) => Place();
        Shown += async (_, _) => await Start();
        writer.Tick += (_, _) => Save();
        titleTimer.Tick += (_, _) => { titleTimer.Stop(); Sync(); };
        sleeper.Tick += async (_, _) => await SleepTabs();
        FormClosing += (_, e) => {
            if (!test && (tabs.Any(t => t.Audio) || downloads.Count > 0) &&
                MessageBox.Show(this, downloads.Count > 0 ? "Есть незавершённые загрузки. Прервать их и выйти?" : "Вкладка воспроизводит звук. Выйти из браузера?", "NEXORA",
                    MessageBoxButtons.YesNo) != DialogResult.Yes) { e.Cancel = true; return; }
            exiting = true;
            sleeper.Stop();
            if (ready) Save();
        };
        FormClosed += (_, _) => { sleeper.Dispose(); writer.Dispose(); titleTimer.Dispose(); downloadTimer.Dispose(); };
    }

    // Only the embedded script bundle gets this document's nonce. Preferences arrive later via IPC.
    static MemoryStream ShellDocument(string nonce)
    {
        var template=Program.Read("index.html");
        const string style="/* nexora-styles */",script="<!-- nexora-code -->";
        int head=template.IndexOf(style,StringComparison.Ordinal),body=template.IndexOf(script,StringComparison.Ordinal);
        var page=new MemoryStream(256*1024);
        void Write(string text)=>page.Write(System.Text.Encoding.UTF8.GetBytes(text));
        void Append(string name){
            using var part=Program.Resource(name);
            part.CopyTo(page);
        }
        Write(template[..head]);
        foreach(string name in new[]{"ui","style","chrome","sites","design","widgets"}){
            Append(name+".css");
            page.WriteByte(10);
        }
        Write(template[(head+style.Length)..body]);
        Write($"<script nonce=\"{nonce}\">");
        foreach(string name in new[]{"ui","chrome","sites","design","widgets","style"}){
            Append(name+".js");
            page.Write("\n;\n"u8);
        }
        Write("</script>");
        Write(template[(body+script.Length)..]);
        page.Position=0;
        return page;
    }

    async Task Start()
    {
        try
        {
            if(checkingStartup)_=CheckStartup();
            Place();
            if (prefs.maximized || Width == Screen.FromControl(this).WorkingArea.Width) Maximize();
            engine = await CoreWebView2Environment.CreateAsync(null, Path.Combine(profile, "WebView"),
                new CoreWebView2EnvironmentOptions { AreBrowserExtensionsEnabled=true });
            if (exiting) return;
            await shell.EnsureCoreWebView2Async(engine);
            if (exiting) return;
            var ui = shell.CoreWebView2;
            WatchStartup(ui);
            ui.Settings.AreDevToolsEnabled = ui.Settings.AreDefaultContextMenusEnabled =
                ui.Settings.IsZoomControlEnabled = ui.Settings.IsPinchZoomEnabled =
                ui.Settings.AreBrowserAcceleratorKeysEnabled = false;
            ui.Settings.IsNonClientRegionSupportEnabled = true;
            shell.AllowExternalDrop = false;
            BindKeys(shell);
            ui.AddWebResourceRequestedFilter(Home + "*", CoreWebView2WebResourceContext.All);
            ui.WebResourceRequested += (_, e) => {
                string name = e.Request.Uri[Home.Length..];
                if(name.Length==0){
                    StartupLog("shell resource page");
                    string nonce=Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(18));
                    e.Response=engine.CreateWebResourceResponse(ShellDocument(nonce),200,"OK",
                        "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\n"+
                        $"Content-Security-Policy: default-src 'none'; script-src 'nonce-{nonce}'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'");
                    return;
                }
                if (name.StartsWith("wallpaper?", StringComparison.Ordinal) && File.Exists(Wallpaper))
                {
                    e.Response = engine.CreateWebResourceResponse(new FileStream(Wallpaper, FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete),
                        200, "OK", "Content-Type: image/jpeg\r\nCache-Control: no-store");
                    return;
                }
                var (resource, type) = name switch {
                    "Manrope.ttf" => (name, "font/ttf"),
                    _ when name.EndsWith(".jpg", StringComparison.Ordinal) &&
                        typeof(Program).Assembly.GetManifestResourceInfo(name) != null => (name, "image/jpeg"),
                    _ => ("", "")
                };
                e.Response = resource.Length == 0 ? engine.CreateWebResourceResponse(null, 404, "Missing", "") :
                    engine.CreateWebResourceResponse(Program.Resource(resource), 200, "OK",
                    "Content-Type: " + type + "\r\nCache-Control: " + "private, max-age=3600");
            };
            ui.NavigationStarting += (_, e) => { if(e.Uri != Home)e.Cancel = true; };
            ui.NewWindowRequested += (_, e) => e.Handled = true;
            ui.WebMessageReceived += (_, e) => {
                if (e.Source != Home || exiting) return;
                try { Receive(JsonSerializer.Deserialize<JsonElement>(e.WebMessageAsJson)); }
                catch (Exception ex) { Notify(ex.Message); }
            };
            LoadShell();
        }
        catch (WebView2RuntimeNotFoundException) when (!test && !exiting)
        {
            const string download = "https://go.microsoft.com/fwlink/p/?LinkId=2124703";
            if (MessageBox.Show(this, "Для открытия сайтов нужен Microsoft Edge WebView2 Runtime.\n\n" +
                "Скачать установщик с сайта Microsoft через системный браузер? " +
                "После установки снова откройте NEXORA.", "NEXORA · Первый запуск",
                MessageBoxButtons.YesNo, MessageBoxIcon.Information) == DialogResult.Yes)
            {
                try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(download) { UseShellExecute = true })?.Dispose(); }
                catch (Exception ex) when (ex is System.ComponentModel.Win32Exception or InvalidOperationException)
                {
                    MessageBox.Show(this, "Откройте ссылку в браузере и установите WebView2 Runtime.\n" + download, Text);
                }
            }
            Close();
        }
        catch (Exception ex) when (!exiting)
        {
            if (test) { Environment.ExitCode = 1; File.WriteAllText("smoke.log", ex.ToString()); }
            else MessageBox.Show(this, "Не удалось запустить WebView2.\n" + ex.Message, Text);
            Close();
        }
        catch (Exception) when (exiting) { }
    }

    void Receive(JsonElement msg)
    {
        string action = msg.GetProperty("cmd").GetString()!;
        msg.TryGetProperty("arg", out var arg);
        if (action == "ready")
        {
            StartupLog("ready");
            if (!ready)
            {
                if (prefs.On("restore"))
                    foreach (string url in prefs.session)
                        tabs.Add(new(++next) { Url = Web(url) ? url : "" });
                if (tabs.Count == 0) tabs.Add(new(++next));
                ready = true;
                if(cover is {} greeting)_=WaitForPaint(greeting);
                sleeper.Start();
                StartFilterWhenReady();
            }
            Send(new { init = true, prefs.options, prefs.history, wallpaper = File.Exists(Wallpaper), maximized = cornerMode == 1 });
            PublishDownloads();
            ShieldState();
            SelectTab(selected ?? tabs[Math.Clamp(prefs.active, 0, tabs.Count - 1)]);
            if (test && !checkingStartup) _ = Environment.GetCommandLineArgs().Contains("--frames") ? FrameTest() :
                Environment.GetCommandLineArgs().Contains("--bench") ? Benchmark() : Smoke();
            return;
        }
        if (!ready) return;
        var page = selected.View?.CoreWebView2;
        switch (action)
        {
            case "about":
                Send(new {
                    about = typeof(Program).Assembly.GetName().Version!.ToString(3),
                    runtime = engine.BrowserVersionString,
                    notices = new Dictionary<string, string> {
                        ["Правила блокировки"] = Program.Read("NOTICE.md"),
                        ["Manrope"] = Program.Read("OFL.txt"),
                        ["Microsoft WebView2 SDK"] = Program.Read("WebView2-LICENSE.txt") + "\n" + Program.Read("WebView2-NOTICE.txt"),
                        [".NET и Windows Desktop"] = Program.Read("Dotnet-LICENSE.txt") + "\n" + Program.Read("Desktop-LICENSE.txt"),
                        ["Компоненты .NET"] = Program.Read("Dotnet-NOTICES.txt")
                    }
                });
                break;
            case "welcome": ShowGreeting(true);break;
            case "painted": StartupLog("page painted");cover?.Ready();break;
            case "shield":if(startupFilter.Task.IsCompleted)_ = ConfigureShield(arg.Clone());break;
            case "marked" when test:
                if (arg.GetInt32() == selected.Id) tabRendered?.TrySetResult(selected.Id);
                break;
            case "layout":
                left = arg[0].GetInt32(); top = arg[1].GetInt32(); right = arg[2].GetInt32();
                if(!placing)Place(); break;
            case "options":
                int oldSleep = prefs.Number("sleep", 5);
                prefs.options = arg.Clone(); Dirty();
                if (oldSleep > 0 && prefs.Number("sleep", 5) <= 0)
                {
                    foreach (var item in tabs.Where(v => v.Asleep))
                    {
                        item.View?.CoreWebView2?.Resume();
                        item.Asleep = false;
                    }
                    Sync();
                }
                break;
            case "clearHistory":
                prefs.history.Clear(); Dirty(); Send(new { prefs.history }); break;
            case "forget":
                prefs.history.RemoveAll(v => v.url == arg.GetString());
                Dirty(); Send(new { prefs.history }); break;
            case "transfer": HandleDownload(arg); break;
            case "clearData": _ = ClearData(); break;
            case "pickWallpaper": BeginInvoke(PickWallpaper); break;
            case "resetWallpaper":
                File.Delete(Wallpaper);
                Send(new { wallpaper = false }); break;
            case "new": NewTab(); break;
            case "open": Navigate(selected, arg.GetString()!); break;
            case "newUrl": if (Web(arg.GetString())) NewTab(arg.GetString()!); break;
            case "select": if (Find(arg) is Tab t) SelectTab(t); break;
            case "keep":
                selected.Keep = !selected.Keep;
                Sync(); break;
            case "close": if (Find(arg) is Tab c) CloseTab(c); break;
            case "mute":
                if (Find(arg)?.View?.CoreWebView2 is { } audio) { audio.IsMuted = !audio.IsMuted; Sync(); }
                break;
            case "move":
                if (Find(arg[0]) is Tab src && Find(arg[1]) is Tab dst)
                {
                    int index = tabs.IndexOf(dst);
                    tabs.Remove(src); tabs.Insert(index, src); Sync(); Dirty();
                }
                break;
            case "restore": Reopen(); break;
            case "back": if (page?.CanGoBack == true) page.GoBack(); break;
            case "forward": if (page?.CanGoForward == true) page.GoForward(); break;
            case "reload": if (selected.Busy) page?.Stop(); else page?.Reload(); break;
            case "archive":
                var owner = page ?? shell.CoreWebView2;
                if (owner.IsDefaultDownloadDialogOpen) owner.CloseDefaultDownloadDialog();
                else owner.OpenDefaultDownloadDialog();
                break;
            case "zoom":
                if (selected.View is { } w) w.ZoomFactor = Math.Clamp(arg.GetDouble(), .25, 4);
                Sync(); break;
            case "min": WindowState = FormWindowState.Minimized; break;
            case "max": Maximize(); break;
            case "quit": Close(); break;
            case "full": Fullscreen(!full); break;
            case "focus": selected.View?.Focus(); break;
        }
    }

    async void PickWallpaper()
    {
        if (importing) return;
        using var dialog = new OpenFileDialog { Title = "Обои NEXORA", Filter = "Изображения|*.png;*.jpg;*.jpeg;*.bmp" };
        if (dialog.ShowDialog(this) != DialogResult.OK) return;
        importing = true;
        string path = dialog.FileName;
        try
        {
            await Task.Run(() => ImportWallpaper(path));
            Send(new { wallpaper = true });
        }
        catch (Exception ex) { Notify("Не удалось открыть обои. " + ex.Message); }
        finally { importing = false; }
    }

    void ImportWallpaper(string path)
    {
            if (new FileInfo(path).Length > 32 * 1024 * 1024) throw new IOException("Выберите файл до 32 МБ");
            using var source = Image.FromFile(path);
            if ((long)source.Width * source.Height > 50000000) throw new IOException("Изображение больше 50 Мп");
            double scale = Math.Min(1, 3200d / Math.Max(source.Width, source.Height));
            using var preview = new Bitmap(source, Math.Max(1, (int)(source.Width * scale)), Math.Max(1, (int)(source.Height * scale)));
            preview.Save(Wallpaper + ".tmp", System.Drawing.Imaging.ImageFormat.Jpeg);
            File.Move(Wallpaper + ".tmp", Wallpaper, true);
    }

    Tab? Find(JsonElement value) => tabs.Find(t => t.Id == value.GetInt32());
    void Send(object message)
    {
        if (ready && !exiting) shell.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(message));
    }
    void Notify(string text) => Send(new { toast = text });
    void Dirty() { writer.Stop(); writer.Start(); }
    void Save()
    {
        writer.Stop();
        prefs.session = prefs.On("restore") ? tabs.Select(t => t.Url).ToList() : [];
        prefs.active = tabs.IndexOf(selected);
        if (!full && WindowState != FormWindowState.Minimized)
        {
            prefs.maximized = WindowState == FormWindowState.Maximized;
            var size = prefs.maximized ? RestoreBounds.Size : Size;
            prefs.width = size.Width; prefs.height = size.Height;
        }
        var snapshot = prefs.Snapshot();
        pendingSave = pendingSave.ContinueWith(_ => {
            try { snapshot.Save(file); }
            catch (Exception ex) {
                if (!exiting && IsHandleCreated)
                    BeginInvoke(() => Notify("Ошибка сохранения. " + ex.Message));
            }
        }, TaskScheduler.Default);
        if (exiting) pendingSave.GetAwaiter().GetResult();
    }

    async Task ClearData()
    {
        try
        {
            await shell.CoreWebView2.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.AllSite |
                CoreWebView2BrowsingDataKinds.DiskCache | CoreWebView2BrowsingDataKinds.BrowsingHistory);
            prefs.history.Clear(); Dirty(); Send(new { prefs.history }); Notify("Данные сайтов и история очищены");
        }
        catch (Exception ex) { Notify(ex.Message); }
    }

    void Maximize()
    {
        var monitor = Screen.FromControl(this);
        MaximizedBounds = new Rectangle(Point.Empty, monitor.WorkingArea.Size);
        WindowState = WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized;
    }
    void Fullscreen(bool on)
    {
        if (on == full) return;
        full = on;
        if (on)
        {
            previous = WindowState;
            WindowState = FormWindowState.Normal;
            beforeFull = Bounds;
            Bounds = Screen.FromControl(this).Bounds;
            Send(new { full, site = selected.Url });
        }
        else
        {
            Bounds = beforeFull;
            WindowState = previous;
            Send(new { full });
        }
        Place();
    }

    int Px(int units) => (int)Math.Round(units * DeviceDpi / 96.0);
    int Edge => full || WindowState == FormWindowState.Maximized ? 0 : Px(4);
    bool placing;
    void Place()
    {
        if (WindowState == FormWindowState.Minimized || exiting) return;
        UpdateFrame();
        lastVisible = WindowState;
        var rect = ClientRectangle;
        rect.Inflate(-Edge, -Edge);
        shell.Bounds = rect;
        if(cover!=null)cover.Bounds=rect;
        if (!full) rect = Rectangle.FromLTRB(rect.Left + Px(left), rect.Top + Px(top),
            Math.Max(rect.Left + Px(left + 1), rect.Right - Px(right)), rect.Bottom);
        if (selected?.View is { } view && view.Bounds!=rect){
            // WebView2 resizing can pump messages. Reconcile any newer bounds after it returns.
            var applied=(left,top,right);
            placing=true;
            try{view.Bounds=rect;}finally{placing=false;}
            if(applied!=(left,top,right)&&!exiting)BeginInvoke(Place);
        }
    }

    protected override void WndProc(ref Message m)
    {
        base.WndProc(ref m);
        if (m.Msg != 0x84 || Edge == 0) return;
        var p = PointToClient(new Point(m.LParam.ToInt32()));
        bool l = p.X < Edge, r = p.X >= Width - Edge, u = p.Y < Edge, d = p.Y >= Height - Edge;
        if (l || r || u || d)
            m.Result = u ? (l ? 13 : r ? 14 : 12) : d ? (l ? 16 : r ? 17 : 15) : l ? 10 : 11;
    }
}
