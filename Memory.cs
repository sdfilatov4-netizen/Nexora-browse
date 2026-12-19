using Microsoft.Web.WebView2.Core;
using System.Runtime.InteropServices;

namespace Nexora;
sealed partial class Browser
{
    bool sweeping;
    // Refuse to discard unknown navigation methods or a page with back/forward history.
    void TrackTabState(Tab tab, CoreWebView2 page)
    {
        page.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.Document,
            CoreWebView2WebResourceRequestSourceKinds.Document);
        page.WebResourceRequested += (_,e) => {
            if(e.ResourceContext != CoreWebView2WebResourceContext.Document)return;
            var req=e.Request;
            if(req.Method!="GET"){tab.SafeGet=false;return;}
            if(req.Uri==tab.Url || (req.Headers.Contains("Sec-Fetch-Dest") && req.Headers.GetHeader("Sec-Fetch-Dest")=="document"))
                tab.SafeGet=true;
        };
    }

    // Only a scroll position leaves the page. A failed or slow check vetoes eviction.
    const string Probe = """
    (()=>{
      if(document.readyState!=='complete'||window.opener||document.pictureInPictureElement||
        document.querySelector('iframe,frame,object,embed,[contenteditable]:not([contenteditable=false]),[role=textbox],input[type=file],canvas'))return -1;
      for(const m of document.querySelectorAll('audio,video'))if(!m.paused||m.srcObject)return -1;
      for(const i of document.querySelectorAll('input,textarea,option')){
        if(i.tagName==='OPTION'){if(i.selected!==i.defaultSelected)return -1}
        else if(i.type!=='hidden' && (i.value!==i.defaultValue || i.checked!==i.defaultChecked || (i.type==='password' && i.value)))return -1;
      }
      return Math.max(0,Math.round(scrollY));
    })()
    """;
    bool Protected(Tab t) => exiting || t==selected || t.Keep || t.Busy || t.Audio || t.View==null ||
        downloads.Count!=0 || prefs.Number("sleep",5)<=0;

    async Task SleepTabs()
    {
        if(sweeping || exiting || prefs.Number("sleep",5)<=0 || downloads.Count>0)return;
        sweeping=true;
        try
        {
            var candidates=tabs.Where(t=>t.View!=null && selected!=t).OrderBy(t=>t.Inactive).ToArray();
            int live=candidates.Length+(selected.View==null?0:1);
            foreach(var t in candidates)
            {
                if(Protected(t)||t.Suspending||t.View?.CoreWebView2 is not {} page)continue;
                int cap=prefs.Number("limit",4);
                double age=(DateTime.UtcNow-t.Inactive).TotalMinutes;
                bool drop=cap>0 && ((live>cap && age>=1) || age>=15);
                bool sleep=age>=prefs.Number("sleep",5);
                if(!drop&&!sleep||t.Asleep&&!drop)continue;
                var since=t.Inactive;
                try
                {
                    t.Suspending=true;
                    if(!t.Asleep)
                    {
                        t.CanDrop=false;
                        if(cap>0 && t.SafeGet && !t.Back && !t.Forward && Web(t.Url))
                        {
                            var result=await page.ExecuteScriptAsync(Probe).WaitAsync(TimeSpan.FromMilliseconds(850));
                            if(Protected(t)||t.Inactive!=since)continue;
                            t.CanDrop=int.TryParse(result,out t.ScrollY)&&t.ScrollY>=0;
                        }
                    }
                    if(drop && t.CanDrop && t.SafeGet && !t.Back && !t.Forward && !Protected(t) &&
                        (!t.Asleep || page.IsSuspended) && prefs.Number("limit",4)==cap)
                    {
                        var old=t.View!;
                        t.View=null;t.Parked=true;t.Asleep=false;t.CanDrop=false;
                        old.Dispose();
                        live--;
                        Sync();
                        await Task.Yield();
                    }
                    else if(sleep && !t.Asleep && !Protected(t))
                    {
                        t.Asleep=await page.TrySuspendAsync();
                        if(exiting||t.View==null)continue;
                        if(Protected(t)||since!=t.Inactive){page.Resume();t.Asleep=false;}
                        Sync();
                    }
                }
                catch(Exception e) when(e is InvalidOperationException or COMException or TimeoutException){ t.CanDrop=false; }
                finally{t.Suspending=false;}
            }
        }
        finally{sweeping=false;}
    }
}
