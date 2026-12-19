using System.Text.Json;
using System.Diagnostics;
namespace Nexora;
sealed partial class Browser
{
    async Task FrameTest()
    {
        Task<string> Js(string js)=>shell.CoreWebView2.ExecuteScriptAsync(js);
        var rows=new List<object>();
        try{
            await startupFilter.Task;
            await Task.Delay(2800);
            await Js("Object.assign(p,{theme:3,game:true,glow:100,scene:'auto'});appearance()");
            foreach(var paint in new[]{"gradient","flow","flow","gradient","always"}){
                await Js("changeEdge('type','gradient')");
                if(paint!="gradient")await Js($"changeEdge('play','{(paint=="always"?"always":"auto")}');changeEdge('type','flow')");
                await Task.Delay(900);
                var count=await Js("document.querySelectorAll('.stroke').length");
                var active=await Js("document.querySelectorAll('.stroke em').length");
                if(count=="0")throw new InvalidOperationException("No outlines");
                var start=MeasureMemory();
                var elapsed=Stopwatch.StartNew();
                await Js("""
                    window.frameSample=null;
                    requestAnimationFrame(first=>{
                      let last=first,deltas=[];
                      function tick(t){
                        deltas.push(t-last);last=t;
                        if(t-first<3000){requestAnimationFrame(tick);return}
                        deltas.sort((a,b)=>a-b);
                        window.frameSample={frames:deltas.length,p95:deltas[Math.floor(deltas.length*.95)],longFrames:deltas.filter(x=>x>20).length,ms:t-first};
                      }
                      requestAnimationFrame(tick);
                    })
                    """);
                await Task.Delay(3100);
                string stats;
                while((stats=await Js("window.frameSample"))=="null"&&elapsed.ElapsedMilliseconds<15000)await Task.Delay(100);
                var end=MeasureMemory();
                rows.Add(new{paint,count,active,cpuMs=Math.Round(end.cpu-start.cpu),wallMs=elapsed.ElapsedMilliseconds,stats=JsonSerializer.Deserialize<JsonElement>(stats)});
                if(paint=="flow"){
                    await Task.Delay(1800);
                    var idle=MeasureMemory();
                    var wait=Stopwatch.StartNew();
                    await Task.Delay(3000);
                    var late=MeasureMemory();
                    rows.Add(new{paint="after-first-loop",count,cpuMs=Math.Round(late.cpu-idle.cpu),wallMs=wait.ElapsedMilliseconds,
                        active=await Js("document.getAnimations().filter(a=>a.playState==='running').length")});
                }
            }
            // An existing profile can have a long eased cycle and no explicit play option.
            await Js("""
                Object.assign(p,{buttonForm:"leaf",tabForm:"shield",tileForm:"square"});
                p.outlines[designKey()]={all:{...baseEdge(),type:"flow",seconds:6.5,ease:"ease-in-out",
                    intensity:100,alpha:100,width:3,length:260,angle:244}};
                delete design().all.play;
                applyDesign();
                """);
            await Task.Delay(750);
            await Js("""
                window.probes=[...document.querySelectorAll('.stroke[data-paint=flow]')]
                    .filter(l=>l.clientWidth&&l.clientHeight)
                    .map(l=>({l,a:l.effect,position:getComputedStyle(l.firstElementChild).transform}));
                """);
            for(int i=0;i<5;i++){
                await Task.Delay(4100);
                var sample=await Js("""
                    (()=>{
                        let moving=0,loop=Infinity;
                        for(const probe of window.probes){
                            const {l,a}=probe;
                            if(!a||!l.isConnected||a!==l.effect||a.playState!=="running"||!l.firstElementChild)continue;
                            const next=getComputedStyle(l.firstElementChild).transform;
                            if(next!==probe.position)moving++;
                            probe.position=next;
                            loop=Math.min(loop,a.effect.getComputedTiming().currentIteration);
                        }
                        return {total:window.probes.length,moving,loop};
                    })()
                    """);
                var status=JsonSerializer.Deserialize<JsonElement>(sample);
                rows.Add(new{paint="continuous",status});
                if(status.GetProperty("total").GetInt32()<5||status.GetProperty("moving").GetInt32()!=status.GetProperty("total").GetInt32()
                    ||i==4&&status.GetProperty("loop").GetInt32()<3)
                    throw new Exception("Flow stopped: "+sample);
                if(i==1||i==4){
                    Directory.CreateDirectory("preview");
                    await using var target=File.Create($"preview/flow-{i}.png");
                    await shell.CoreWebView2.CapturePreviewAsync(Microsoft.Web.WebView2.Core.CoreWebView2CapturePreviewImageFormat.Png,target);
                }
                if(i==2)await Js("refreshEdges();applyDesign()");
            }
            File.WriteAllText("frames.json",JsonSerializer.Serialize(rows));
        }catch(Exception e){File.WriteAllText("frames.json",e.ToString());Environment.ExitCode=1;}
        Close();
    }
}
