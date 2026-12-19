using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text.Json;

namespace Nexora;

sealed partial class Browser
{
    [StructLayout(LayoutKind.Sequential)]
    struct Counters {
        public uint Size, Faults;
        public nuint Peak, Working, PeakPaged, Paged, PeakNonPaged, NonPaged, File, PeakFile, Private, Resident, SharedCommit;
    }
    [DllImport("psapi.dll", SetLastError=true)]
    static extern bool GetProcessMemoryInfo(IntPtr process, ref Counters counters, uint size);

    (long ram, long commit, double cpu, int processes) MeasureMemory()
    {
        long ram=0,commit=0;
        double cpu=0;
        int n=0;
        foreach (int id in engine.GetProcessInfos().Select(i=>i.ProcessId).Append(Environment.ProcessId).Distinct())
        {
            using var proc = Process.GetProcessById(id);
            var mem = new Counters { Size = (uint)Marshal.SizeOf<Counters>() };
            if (!GetProcessMemoryInfo(proc.Handle, ref mem, mem.Size) || mem.Resident == 0)
                throw new Exception($"Memory sample failed for {id}, {Marshal.GetLastWin32Error()}");
            ram += (long)mem.Resident; commit += (long)mem.Private;
            cpu += proc.TotalProcessorTime.TotalMilliseconds;
            n++;
        }
        return (ram,commit,cpu,n);
    }

    async Task Benchmark()
    {
        var rows=new List<object>();
        async Task Record(string stage)
        {
            await Task.Delay(1800);
#if LONG_BENCH
            var cpus=engine.GetProcessInfos().ToDictionary(p=>p.ProcessId,p=>p.Kind.ToString());
            cpus.Add(Environment.ProcessId,"NEXORA");
            double Read(int pid){using var proc=Process.GetProcessById(pid);return proc.TotalProcessorTime.TotalMilliseconds;}
            var startCpu=cpus.Keys.ToDictionary(pid=>pid,Read);
#endif
            var start=MeasureMemory();
            var timer=Stopwatch.StartNew();
            var samples=new List<long>();
            for(int i=0;i<5;i++){await Task.Delay(400);samples.Add(MeasureMemory().ram);}
            var end=MeasureMemory();
            rows.Add(new { stage, views=tabs.Count(t=>t.View!=null), end.processes, ram=samples.Order().ElementAt(2),
#if LONG_BENCH
                processCpu=cpus.ToDictionary(k=>k.Value+"-"+k.Key,k=>Read(k.Key)-startCpu[k.Key]),
#endif
                end.commit, cpuMs=Math.Round(end.cpu-start.cpu,2), wallMs=timer.ElapsedMilliseconds });
        }
        try {
            await Record("home");
            for(int i=0;i<12;i++)
            {
                if(i==0)Navigate(selected,"https://perf.test/0");
                else NewTab("https://perf.test/"+i);
                for(int j=0;j<120 && (selected.Busy||!selected.Title.Contains("Test"));j++)await Task.Delay(50);
                if(selected.Busy || selected.View==null || !selected.Title.Contains("Test"))throw new Exception($"Test page failed {i} {selected.Url} {selected.Title} busy {selected.Busy} {selected.View?.CoreWebView2?.Source} {shieldError}");
                if(i==0)await Record("one");
            }
            await Record("twelve");
            foreach(var t in tabs.Where(t=>t!=selected)) t.Inactive=DateTime.UtcNow.AddMinutes(-6);
            await SleepTabs();
            await Record("aged6");
            foreach(var t in tabs.Where(t=>t!=selected)) t.Inactive=DateTime.UtcNow.AddMinutes(-16);
            await SleepTabs();
            await Record("aged16");
#if LONG_BENCH
            for(int i=1;i<=8;i++)await Record("idle"+i);
#endif
            SelectTab(tabs[0]);
            for(int j=0;j<120 && selected.Busy;j++)await Task.Delay(50);
            if(selected.Busy || selected.View==null || await selected.View.CoreWebView2.ExecuteScriptAsync("document.querySelectorAll('article').length")!="250")
                throw new Exception("Restored page failed");
            File.WriteAllText("benchmark.json",JsonSerializer.Serialize(new{engine.BrowserVersionString,rows},new JsonSerializerOptions{WriteIndented=true}));
        }
        catch(Exception ex){File.WriteAllText("benchmark.json",ex.ToString());Environment.ExitCode=1;}
        Close();
    }
}
