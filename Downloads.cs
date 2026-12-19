using Microsoft.Web.WebView2.Core;
using System.Diagnostics;
using System.Text.Json;

namespace Nexora;

sealed record DownloadItem(string id, string path, string site, DateTime date, long bytes, long total, string status);

sealed partial class Browser
{
    readonly Dictionary<string,CoreWebView2DownloadOperation> downloads = [];
    readonly System.Windows.Forms.Timer downloadTimer = new() { Interval = 300 };

    void InitDownloads()
    {
        prefs.transfers = prefs.transfers.Select(d => d.status is "active" or "paused"
            ? d with { status = "stopped" } : d).ToList();
        downloadTimer.Tick += (_, _) => {
            downloadTimer.Stop();
            foreach (var id in downloads.Keys.ToArray()) RefreshDownload(id);
            PublishDownloads();
        };
    }

    void PublishDownloads() => Send(new {
        transfers = prefs.transfers.Select(d => new {
            d.id, name = Path.GetFileName(d.path), d.site, d.date, d.bytes, d.total, d.status
        })
    });

    void OnDownload(object? sender, CoreWebView2DownloadStartingEventArgs e)
    {
        var op = e.DownloadOperation;
        string id = Guid.NewGuid().ToString("N");
        string site = Uri.TryCreate(op.Uri, UriKind.Absolute, out var u) ? u.Host : "";
        if (test) e.ResultFilePath = Path.Combine(profile, "sample-" + id + ".txt");
        e.Handled = true;
        downloads.Add(id, op);
        prefs.transfers.Insert(0, new(id, e.ResultFilePath, site, DateTime.Now, 0, -1, "active"));
        op.BytesReceivedChanged += (_, _) => { if (!exiting && !downloadTimer.Enabled) downloadTimer.Start(); };
        op.StateChanged += (_, _) => {
            if (exiting) return;
            RefreshDownload(id);
            PublishDownloads();
        };
        RefreshDownload(id);
        PublishDownloads();
        Dirty();
        Notify("Загрузка · " + Path.GetFileName(e.ResultFilePath) + "   —   Ctrl+J");
    }

    void RefreshDownload(string id)
    {
        int i = prefs.transfers.FindIndex(d => d.id == id);
        if (i < 0 || !downloads.TryGetValue(id, out var op)) return;
        var item = prefs.transfers[i];
        string state = op.State switch {
            CoreWebView2DownloadState.Completed => "done",
            CoreWebView2DownloadState.InProgress => "active",
            _ when op.InterruptReason == CoreWebView2DownloadInterruptReason.UserCanceled => "canceled",
            _ when op.CanResume => "paused",
            _ => "stopped"
        };
        prefs.transfers[i] = item with {
            path = string.IsNullOrEmpty(op.ResultFilePath) ? item.path : op.ResultFilePath,
            bytes = op.BytesReceived, total = (long)(op.TotalBytesToReceive ?? 0), status = state
        };
        if (state is "done" or "stopped" or "canceled")
        {
            downloads.Remove(id);
            int last;
            while (prefs.transfers.Count > 150 && (last = prefs.transfers.FindLastIndex(d => !downloads.ContainsKey(d.id))) >= 0)
                prefs.transfers.RemoveAt(last);
        }
        if (state != item.status) Dirty();
    }

    void HandleDownload(JsonElement arg)
    {
        var action = arg.GetProperty("action").GetString();
        if (action == "clear") {
            prefs.transfers.RemoveAll(d => !downloads.ContainsKey(d.id));
            PublishDownloads(); Dirty(); return;
        }
        string id = arg.GetProperty("id").GetString()!;
        var item = prefs.transfers.Find(d => d.id == id);
        if (item == null) return;
        if (downloads.TryGetValue(id, out var op))
        {
            if (action == "pause" && item.status == "active") op.Pause();
            if (action == "resume" && op.CanResume) op.Resume();
            if (action == "cancel") op.Cancel();
            RefreshDownload(id);
        }
        else if (action == "remove") { prefs.transfers.Remove(item); Dirty(); }
        else if (action == "folder" && item.status == "done")
        {
            if (!Path.IsPathFullyQualified(item.path) || !File.Exists(item.path))
            {
                Notify("Файл перемещён или удалён"); return;
            }
            var info = new ProcessStartInfo(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "explorer.exe"));
            info.Arguments = "/select,\"" + item.path.Replace("\"", "") + "\"";
            Process.Start(info)?.Dispose();
        }
        PublishDownloads();
    }
}
