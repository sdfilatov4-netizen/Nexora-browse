using Microsoft.Web.WebView2.Core;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Nexora;
sealed partial class Browser
{
    const string ShieldName = "NEXORA · Защита от рекламы";
    CoreWebView2BrowserExtension? blocker;
    string shieldError = "";
    bool installing;
    readonly JsonElement listInfo = JsonSerializer.Deserialize<JsonElement>(Program.Read("summary.json"));
    void ShieldState() => Send(new {
        shield = new { enabled = prefs.blockAds, exceptions = prefs.allowedSites, error = shieldError, installing = installing || !startupFilter.Task.IsCompleted, listInfo }
    });

    string WriteRules(string folder, string[] allowed)
    {
        Directory.CreateDirectory(folder);
        var excluded = allowed.Select(s=>"*://*."+s+"/*").Append("https://ui.nexora.invalid/*").ToArray();
        var manifest = new {
            manifest_version=3, name=ShieldName, version="1.0.0",
            permissions=new[]{"declarativeNetRequest"},
            declarative_net_request=new {rule_resources=new[]{
                new {id="network",enabled=true,path="network.json"},
                new {id="exceptions",enabled=true,path="exceptions.json"}
            }},
            content_scripts=new[]{new {matches=new[]{"http://*/*","https://*/*"},exclude_matches=excluded,
                css=new[]{"hide.css"},run_at="document_start",all_frames=true}}
        };
        var exceptions = allowed.Append("ui.nexora.invalid").ToArray();
        var rules = new[]{new {id=1,priority=100,action=new{type="allowAllRequests"},
            condition=new{requestDomains=exceptions,resourceTypes=new[]{"main_frame"}}}};
        File.WriteAllText(Path.Combine(folder,"manifest.json"),JsonSerializer.Serialize(manifest));
        File.WriteAllText(Path.Combine(folder,"exceptions.json"),JsonSerializer.Serialize(rules));
        File.WriteAllText(Path.Combine(folder,"hide.css"),Program.Read("hide.css"));
        using var output=File.Create(Path.Combine(folder,"network.json"));
        using var reader=new GZipStream(Program.Resource("rules.gz"),CompressionMode.Decompress);
        reader.CopyTo(output);
        return folder;
    }

    async Task ApplyShield()
    {
        if (installing) return;
        installing=true; shieldError=""; ShieldState();
        try
        {
            var owner=shell.CoreWebView2.Profile;
            var folder=Path.Combine(profile,"Shield");
            // UI-only builds should not uninstall an unchanged extension.
            using var rules=Program.Resource("rules.gz");
            string version="manifest-v1|"+Convert.ToHexString(SHA256.HashData(rules))+"|"+
                Program.Read("hide.css")+"|"+string.Join("|",prefs.allowedSites);
            var signature=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(version)));
            blocker=(await owner.GetBrowserExtensionsAsync()).FirstOrDefault(e=>e.Name==ShieldName);
            if (blocker!=null && prefs.shieldRevision!=signature)
            {
                StartupLog("updating filter");
                await blocker.RemoveAsync();
                blocker=null;
            }
            if (blocker==null && prefs.blockAds)
            {
                var sites=prefs.allowedSites.ToArray();
                await Task.Run(()=>WriteRules(folder,sites));
                if(exiting)return;
                blocker=await owner.AddBrowserExtensionAsync(folder);
                prefs.shieldRevision=signature;
                if(!exiting&&ready)Dirty();
            }
            if(blocker!=null && blocker.IsEnabled!=prefs.blockAds)await blocker.EnableAsync(prefs.blockAds);
        }
        catch(Exception ex)
        {
            shieldError="Фильтр не запустился. "+ex.Message;
            if(test)File.WriteAllText("shield-error.log",ex.ToString());
        }
        finally { installing=false; ShieldState(); StartupLog(shieldError.Length==0?"filter ready":"filter failed"); }
    }

    async Task ConfigureShield(JsonElement arg)
    {
        if(installing)return;
        switch(arg.GetString()){
            case "global":prefs.blockAds=!prefs.blockAds;break;
            case "site":
                if(!Uri.TryCreate(selected.Url,UriKind.Absolute,out var uri) || uri.HostNameType!=UriHostNameType.Dns)return;
                string site=uri.IdnHost.ToLowerInvariant();
                var match=prefs.allowedSites.Find(d=>site==d || site.EndsWith("."+d,StringComparison.Ordinal));
                if(match!=null)prefs.allowedSites.Remove(match);else prefs.allowedSites.Add(site);
                break;
            case "reset":prefs.allowedSites.Clear();break;
            case "retry":break;
            default:return;
        }
        await ApplyShield();
        if(exiting)return;
        Dirty();
        Notify(shieldError.Length==0?"Настройки применены. Обновите открытую страницу.":shieldError);
    }
}
