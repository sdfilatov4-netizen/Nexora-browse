using Microsoft.Web.WebView2.Core;
using System.Diagnostics;
namespace Nexora;
sealed partial class Browser
{
    readonly bool checkingStartup=Environment.GetCommandLineArgs().Contains("--startup-check");
    readonly Stopwatch startup=Stopwatch.StartNew();
    readonly TaskCompletionSource startupFilter=new(TaskCreationOptions.RunContinuationsAsynchronously);
    int shellAttempt;
    ulong shellNavigation;
    bool shellLoaded,filterStarted,retrying;
    void StartupLog(string stage)
    {
        try{File.AppendAllText(Path.Combine(profile,"startup.log"),$"{startup.ElapsedMilliseconds}ms {stage}\n");}
        catch(IOException){}
        catch(UnauthorizedAccessException){}
    }
    void InitStartupCheck()
    {
        try{File.WriteAllText(Path.Combine(profile,"startup.log"),"Starting\n");}catch(IOException){}catch(UnauthorizedAccessException){}
    }
    void WatchStartup(CoreWebView2 ui)
    {
        StartupLog("WebView initialized");
        ui.NavigationStarting+=(_,e)=>{
            if(e.Uri!=Home||filterStarted)return;
            shellNavigation=e.NavigationId;
            StartupLog("navigation home");
            if(checkingStartup&&shellAttempt==1&&Environment.GetCommandLineArgs().Contains("--cancel-first"))
                e.Cancel=true;
        };
        ui.NavigationCompleted+=(_,e)=>{
            if(exiting||filterStarted||e.NavigationId!=shellNavigation)return;
            StartupLog($"navigation completed {e.IsSuccess} {e.WebErrorStatus}");
            if(!e.IsSuccess){_=RetryShell();return;}
            shellLoaded=true;
            StartFilterWhenReady();
        };
        ui.ProcessFailed+=(_,e)=>StartupLog($"shell process failed {e.ProcessFailedKind}");
    }
    // Removing a WebView2 extension can abort pending navigations in the same profile.
    // Wait for both the document and its JS bridge before modifying the extension.
    async void StartFilterWhenReady()
    {
        if(exiting||filterStarted||!ready||!shellLoaded)return;
        filterStarted=true;
        try{await ApplyShield();}
        finally{
            startupFilter.TrySetResult();
            if(!exiting)ShieldState();
        }
    }
    void LoadShell()
    {
        shellLoaded=false;
        shellNavigation=0;
        shell.CoreWebView2.Navigate(Home);
        _=WatchAttempt(++shellAttempt);
    }
    async Task WatchAttempt(int attempt)
    {
        await Task.Delay(12000);
        if(!exiting&&!filterStarted&&attempt==shellAttempt)await RetryShell();
    }
    async Task RetryShell()
    {
        if(retrying||exiting||filterStarted)return;
        retrying=true;
        await Task.Delay(350);
        retrying=false;
        if(exiting||filterStarted)return;
        if(shellAttempt>=3){
            StartupLog("shell failed to initialize");
            if(test||MessageBox.Show(this,"Главная страница NEXORA не загрузилась. Попробовать ещё раз?",
                "NEXORA",MessageBoxButtons.RetryCancel,MessageBoxIcon.Warning)!=DialogResult.Retry){
                if(test)Environment.ExitCode=1;
                Close();return;
            }
            shellAttempt=0;
        }
        StartupLog("retry shell");
        LoadShell();
    }
    async Task CheckStartup(){
        for(int i=0;i<20&&!exiting;i++){
            await Task.Delay(1000);
            if(exiting)return;
            if(shell.CoreWebView2 is not {} ui)continue;
            try{
                var result=await ui.ExecuteScriptAsync("[document.readyState,document.scripts.length,document.querySelectorAll('#tabs .selected').length,!!document.querySelector('#wall img'),!!document.querySelector('#welcome')]").WaitAsync(TimeSpan.FromSeconds(2));
                StartupLog(result);
                bool retried=!Environment.GetCommandLineArgs().Contains("--cancel-first")||shellAttempt>1;
                if(retried&&ready&&cover==null&&result.StartsWith("[\"complete\",1,1,")&&startupFilter.Task.IsCompleted&&shieldError.Length==0&&result.EndsWith("false]")){
                    StartupLog("PASS");Close();return;
                }
            }catch(Exception e){StartupLog(e.GetType().Name);}
        }
        if(!exiting){Environment.ExitCode=1;StartupLog("FAIL");Close();}
    }
}
