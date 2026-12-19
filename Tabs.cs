using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Nexora;

sealed partial class Browser
{
    static bool Web(string? value) =>
        Uri.TryCreate(value, UriKind.Absolute, out var u) && (u.Scheme is "http" or "https")
        && u.Host.Length > 0 && u.UserInfo.Length == 0 && u.Host != "ui.nexora.invalid";

    bool syncQueued, focusNew;
    void Sync()
    {
        if (exiting || !ready || syncQueued) return;
        syncQueued = true;
        BeginInvoke(FlushTabs);
    }

    // Merge related WebView events without querying background controllers over COM.
    void FlushTabs()
    {
        if (!syncQueued || exiting || IsDisposed) return;
        syncQueued = false;
        if (test) testSyncCount++;
        var title = selected.Title.Length > 0 ? selected.Title + " — NEXORA" : "NEXORA";
        if (Text != title) Text = title;
        Send(new {
            tabs = tabs.Select(t => new { id = t.Id, title = t.Title, url = t.Url, busy = t.Busy,
                audio = t.Audio, muted = t.Muted, asleep = t.Asleep, parked = t.Parked, keep = t.Keep }),
            id = selected.Id, back = selected.Back, forward = selected.Forward,
            zoom = selected.Zoom, reopen = closed.Count > 0, focusNew, measure = test && tabRendered != null
        });
        focusNew = false;
    }

    void NewTab(string url = "", bool background = false)
    {
        var t = new Tab(++next) { Url = url };
        tabs.Add(t);
        if (!background) SelectTab(t);
        else { Sync(); Dirty(); }
        if (url == "" && !background) focusNew = true;
    }

    void SelectTab(Tab t)
    {
        focusNew = false;
        if (selected != null && selected != t)
        {
            if (full) Fullscreen(false);
            if (selected.View != null) selected.View.Hide();
            selected.Inactive = DateTime.UtcNow;
        }
        selected = t;
        t.CanDrop = false;
        if (t.View != null)
        {
            Place();
            if (t.Asleep) { t.View.CoreWebView2?.Resume(); t.Asleep = false; }
            t.View.Show(); t.View.BringToFront(); cover?.BringToFront(); t.View.Focus();
        }
        else if (t.Url != "")
        {
            if(t.Parked){t.RestoreUrl = t.Url; t.Parked = false;}
            Navigate(t, t.Url);
        }
        else if (!shell.ContainsFocus) shell.Focus();
        Sync(); Dirty();
    }

    void CloseTab(Tab t)
    {
        int i = tabs.IndexOf(t);
        if (i < 0) return;
        if (t.Url != "")
        {
            if (closed.Count >= 30) { var keep = closed.Take(29).Reverse().ToArray(); closed.Clear(); foreach (var url in keep) closed.Push(url); }
            closed.Push(t.Url);
        }
        tabs.RemoveAt(i);
        if (tabs.Count == 0) NewTab();
        else if (selected == t) SelectTab(tabs[Math.Min(i, tabs.Count - 1)]);
        t.View?.Dispose();
        t.View = null;
        Sync(); Dirty();
    }

    void Reopen() { if (closed.TryPop(out string? link)) NewTab(link); }

    async void Navigate(Tab t, string url)
    {
        if (!Web(url)) { Notify("Введите адрес сайта с http или https"); return; }
        t.Url = url;
        t.Busy = true;
        Sync();
        if (t.View != null)
        {
            if (t.View.CoreWebView2 is { } core) { core.Resume(); core.Navigate(url); t.View.Focus(); }
            return;
        }
        var view = new WebView2 { DefaultBackgroundColor = BackColor, Visible = false };
        t.View = view;
        Controls.Add(view);
        Place();
        view.BringToFront();
        cover?.BringToFront();
        view.Visible = t == selected;
        try
        {
            // Draw the shell during filter setup, but keep sites behind the filter.
            await startupFilter.Task;
            if(exiting||view.IsDisposed)return;
            await view.EnsureCoreWebView2Async(engine);
            if (exiting || view.IsDisposed) return;
            var page = view.CoreWebView2;
            TrackTabState(t,page);
            page.DownloadStarting += OnDownload;
            if (test) RegisterTestPage(page);
            page.Settings.IsWebMessageEnabled = page.Settings.AreHostObjectsAllowed = false;
            page.Settings.IsStatusBarEnabled = true;
            view.AllowExternalDrop = false;
            BindKeys(view);
            page.NewWindowRequested += (_, e) => {
                e.Handled = true;
                string destination = e.Uri;
                if (e.IsUserInitiated && Web(destination)) BeginInvoke(() => NewTab(destination));
                else if (selected == t) Notify("Всплывающее окно заблокировано");
            };
            page.LaunchingExternalUriScheme += (_, e) => e.Cancel = true;
            page.NavigationStarting += (_, e) => {
                if (!Web(e.Uri)) { e.Cancel = true; if (selected == t) Notify("Этот тип ссылки не поддерживается"); return; }
                t.CanDrop = false;
                t.Busy = true; Sync();
            };
            page.SourceChanged += (_, _) => {
                var source = page.Source;
                if (Web(source)) { t.Url = source; Sync(); Dirty(); }
            };
            page.DocumentTitleChanged += (_, _) => {
                string s = page.DocumentTitle;
                s = s[..Math.Min(s.Length, 200)];
                if (s == t.Title) return;
                t.Title = s;
                if (!titleTimer.Enabled) titleTimer.Start();
            };
            page.HistoryChanged += (_, _) => {
                t.Back = page.CanGoBack; t.Forward = page.CanGoForward;
                if (selected == t) Sync();
            };
            page.NavigationCompleted += (_, e) => {
                t.Busy = false;
                var previousUrl = t.RestoreUrl;
                t.RestoreUrl = "";
                if (e.IsSuccess && previousUrl == page.Source && t.ScrollY > 0)
                    _ = page.ExecuteScriptAsync("window.scrollTo(0," + t.ScrollY + ")");
                Sync();
                if (e.IsSuccess && previousUrl != t.Url && Web(t.Url) && prefs.On("remember", true))
                {
                    prefs.history.RemoveAll(v => v.url == t.Url);
                    prefs.history.Insert(0, new(t.Url, t.Title, DateTime.Now));
                    if (prefs.history.Count > 400) prefs.history.RemoveAt(400);
                    Dirty();
                    Send(new { visit = prefs.history[0] });
                }
            };
            page.IsDocumentPlayingAudioChanged += (_, _) => { t.Audio = page.IsDocumentPlayingAudio; Sync(); };
            page.FaviconChanged += async (_, _) => {
                string source = page.Source;
                try
                {
                    using var stream = await page.GetFaviconAsync(CoreWebView2FaviconImageFormat.Png);
                    if (view.IsDisposed || exiting || source != page.Source) return;
                    string image = "";
                    if (stream != null && stream.Length is > 0 and <= 65536)
                    {
                        using var data = new MemoryStream();
                        stream.CopyTo(data);
                        image = Convert.ToBase64String(data.ToArray());
                    }
                    Send(new { favicon = t.Id, image, source });
                }
                catch (Exception ex) when (ex is InvalidOperationException or IOException or NotSupportedException or System.Runtime.InteropServices.COMException) { }
            };
            page.IsMutedChanged += (_, _) => { t.Muted = page.IsMuted; Sync(); };
            page.ContainsFullScreenElementChanged += (_, _) => {
                if (selected == t) Fullscreen(page.ContainsFullScreenElement);
            };
            view.ZoomFactorChanged += (_, _) => { t.Zoom = view.ZoomFactor; if (selected == t) Sync(); };
            page.ProcessFailed += (_, e) => {
                if (exiting || view.IsDisposed) return;
                if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited)
                    Notify("Страница остановлена. Обновите вкладку.");
            };
            if(t.Zoom!=1)view.ZoomFactor=t.Zoom;
            page.IsMuted=t.Muted;
            page.Navigate(t.Url);
            if (selected == t) view.Focus();
        }
        catch (Exception ex)
        {
            if(test)File.WriteAllText("navigation-error.log",ex.ToString());
            if (exiting || view.IsDisposed) return;
            view.Dispose(); t.View = null; t.Url = ""; t.Busy = false;
            Sync(); Notify(ex.Message);
        }
    }

    void BindKeys(WebView2 view)
    {
        view.PreviewKeyDown += (_, e) => { if (e.Control && e.KeyCode == Keys.Tab) e.IsInputKey = true; };
        view.KeyDown += (_, e) => {
            cover?.Skip();
            var key = e.KeyData;
            var ctrl = Keys.Control;
            Action? work = key switch {
                Keys.Control | Keys.T => () => NewTab(),
                Keys.Control | Keys.W or Keys.F4 | Keys.Control => () => CloseTab(selected),
                Keys.Control | Keys.Shift | Keys.T => Reopen,
                Keys.Control | Keys.Tab or Keys.Control | Keys.PageDown => () => Cycle(1),
                Keys.Control | Keys.Shift | Keys.Tab or Keys.Control | Keys.PageUp => () => Cycle(-1),
                Keys.Control | Keys.L or Keys.Alt | Keys.D or Keys.F6 => () => Ui("address"),
                Keys.Control | Keys.H => () => Ui("history"),
                Keys.Control | Keys.Shift | Keys.O => () => Ui("bookmarks"),
                Keys.Control | Keys.D => () => Ui("bookmark"),
                Keys.Control | Keys.J => () => Ui("downloads"),
                Keys.Control | Keys.Oemcomma => () => Ui("settings"),
                Keys.Control | Keys.Shift | Keys.G => () => Ui("game"),
                Keys.F11 => () => Fullscreen(!full),
                Keys.Escape when full => () => Fullscreen(false),
                Keys.Alt | Keys.Home => () => NewTab(),
                _ => null
            };
            if (e.Modifiers == ctrl && e.KeyCode is >= Keys.D1 and <= Keys.D9)
            {
                int index = e.KeyCode == Keys.D9 ? tabs.Count - 1 : e.KeyCode - Keys.D1;
                if (index < tabs.Count) work = () => SelectTab(tabs[index]);
            }
            if (work == null) return;
            e.Handled = e.SuppressKeyPress = true;
            BeginInvoke(work);
        };
    }

    void Cycle(int step) => SelectTab(tabs[(tabs.IndexOf(selected) + step + tabs.Count) % tabs.Count]);
    void Ui(string action)
    {
        if (full) Fullscreen(false);
        shell.Focus();
        // A shortcut may arrive before the queued selection change reaches the shell.
        if (syncQueued) FlushTabs();
        Send(new { action });
    }
}
