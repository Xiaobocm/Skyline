# Skyline microphone recorder (Windows PowerShell 5.1 + winmm waveIn, ASCII only).
# Records 16 kHz mono 16-bit PCM with simple energy VAD, writes a WAV file and prints one event line.
# Usage: powershell -Sta -File record.ps1 -Out <wav> [-MaxMs 15000] [-SilenceMs 1100] [-Threshold 380]
param(
  [Parameter(Mandatory = $true)][string]$Out,
  [int]$MaxMs = 15000,
  [int]$SilenceMs = 1100,
  [int]$Threshold = 380,
  [int]$Device = -1
)
$mark = '@@SKYLINE_REC@@'
$code = @'
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class SkylineRec
{
    [StructLayout(LayoutKind.Sequential)]
    struct WAVEFORMATEX { public ushort wFormatTag; public ushort nChannels; public uint nSamplesPerSec; public uint nAvgBytesPerSec; public ushort nBlockAlign; public ushort wBitsPerSample; public ushort cbSize; }
    [StructLayout(LayoutKind.Sequential)]
    struct WAVEHDR { public IntPtr lpData; public uint dwBufferLength; public uint dwBytesRecorded; public IntPtr dwUser; public uint dwFlags; public uint dwLoops; public IntPtr lpNext; public IntPtr reserved; }

    [DllImport("winmm.dll")] static extern uint waveInGetNumDevs();
    [DllImport("winmm.dll")] static extern int waveInOpen(out IntPtr hwi, uint uDeviceID, ref WAVEFORMATEX fmt, IntPtr cb, IntPtr inst, uint flags);
    [DllImport("winmm.dll")] static extern int waveInPrepareHeader(IntPtr hwi, IntPtr hdr, int size);
    [DllImport("winmm.dll")] static extern int waveInUnprepareHeader(IntPtr hwi, IntPtr hdr, int size);
    [DllImport("winmm.dll")] static extern int waveInAddBuffer(IntPtr hwi, IntPtr hdr, int size);
    [DllImport("winmm.dll")] static extern int waveInStart(IntPtr hwi);
    [DllImport("winmm.dll")] static extern int waveInStop(IntPtr hwi);
    [DllImport("winmm.dll")] static extern int waveInReset(IntPtr hwi);
    [DllImport("winmm.dll")] static extern int waveInClose(IntPtr hwi);

    static string Err(string m)
    {
        return "{\"ok\":false,\"error\":\"" + m.Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\r", " ").Replace("\n", " ") + "\"}";
    }

    public static string Record(string outPath, int maxMs, int silenceMs, int threshold, int device)
    {
        IntPtr h = IntPtr.Zero;
        try
        {
            if (waveInGetNumDevs() == 0) return Err("no microphone device");
            WAVEFORMATEX fmt = new WAVEFORMATEX();
            fmt.wFormatTag = 1; fmt.nChannels = 1; fmt.nSamplesPerSec = 16000; fmt.wBitsPerSample = 16;
            fmt.nBlockAlign = 2; fmt.nAvgBytesPerSec = 32000; fmt.cbSize = 0;
            uint devId = device < 0 ? 0xFFFFFFFFu : (uint)device;
            int rc = waveInOpen(out h, devId, ref fmt, IntPtr.Zero, IntPtr.Zero, 0);
            if (rc != 0) return Err("waveInOpen failed (" + rc + ")");
            int n = 4, bufSize = 3200;
            IntPtr[] data = new IntPtr[n];
            IntPtr[] hdr = new IntPtr[n];
            int hdrSize = Marshal.SizeOf(typeof(WAVEHDR));
            for (int i = 0; i < n; i++)
            {
                data[i] = Marshal.AllocHGlobal(bufSize);
                hdr[i] = Marshal.AllocHGlobal(hdrSize);
                WAVEHDR hh = new WAVEHDR();
                hh.lpData = data[i]; hh.dwBufferLength = (uint)bufSize;
                Marshal.StructureToPtr(hh, hdr[i], false);
                waveInPrepareHeader(h, hdr[i], hdrSize);
                waveInAddBuffer(h, hdr[i], hdrSize);
            }
            waveInStart(h);
            MemoryStream ms = new MemoryStream();
            int start = Environment.TickCount, lastVoice = 0, totalMs = 0;
            bool speech = false;
            while (true)
            {
                bool got = false;
                for (int i = 0; i < n; i++)
                {
                    WAVEHDR wh = (WAVEHDR)Marshal.PtrToStructure(hdr[i], typeof(WAVEHDR));
                    if ((wh.dwFlags & 1u) == 0) continue;
                    got = true;
                    int bytes = (int)wh.dwBytesRecorded;
                    if (bytes > 0)
                    {
                        byte[] b = new byte[bytes];
                        Marshal.Copy(data[i], b, 0, bytes);
                        ms.Write(b, 0, bytes);
                        double sum = 0;
                        int cnt = bytes / 2;
                        for (int k = 0; k + 1 < bytes; k += 2) { short s = (short)(b[k] | (b[k + 1] << 8)); sum += (double)s * s; }
                        double rms = cnt > 0 ? Math.Sqrt(sum / cnt) : 0;
                        totalMs += (bytes * 1000) / 32000;
                        if (rms >= threshold) { speech = true; lastVoice = Environment.TickCount; }
                    }
                    waveInUnprepareHeader(h, hdr[i], hdrSize);
                    wh.dwFlags = 0; wh.dwBytesRecorded = 0;
                    Marshal.StructureToPtr(wh, hdr[i], false);
                    waveInPrepareHeader(h, hdr[i], hdrSize);
                    waveInAddBuffer(h, hdr[i], hdrSize);
                }
                int now = Environment.TickCount;
                int elapsed = now - start;
                if (speech && now - lastVoice >= silenceMs) break;
                if (!speech && elapsed >= Math.Min(5000, maxMs)) break;
                if (elapsed >= maxMs) break;
                if (!got) Thread.Sleep(20);
            }
            waveInStop(h); waveInReset(h);
            for (int i = 0; i < n; i++)
            {
                waveInUnprepareHeader(h, hdr[i], hdrSize);
                Marshal.FreeHGlobal(hdr[i]);
                Marshal.FreeHGlobal(data[i]);
            }
            waveInClose(h); h = IntPtr.Zero;
            byte[] pcm = ms.ToArray();
            using (FileStream fs = new FileStream(outPath, FileMode.Create, FileAccess.Write))
            using (BinaryWriter w = new BinaryWriter(fs))
            {
                w.Write(Encoding.ASCII.GetBytes("RIFF")); w.Write((uint)(36 + pcm.Length)); w.Write(Encoding.ASCII.GetBytes("WAVEfmt "));
                w.Write((uint)16); w.Write((ushort)1); w.Write((ushort)1); w.Write((uint)16000); w.Write((uint)32000); w.Write((ushort)2); w.Write((ushort)16);
                w.Write(Encoding.ASCII.GetBytes("data")); w.Write((uint)pcm.Length); w.Write(pcm);
            }
            return "{\"ok\":true,\"path\":\"" + outPath.Replace("\\", "\\\\").Replace("\"", "\\\"") + "\",\"ms\":" + totalMs + ",\"speech\":" + (speech ? "true" : "false") + ",\"bytes\":" + pcm.Length + "}";
        }
        catch (Exception e)
        {
            if (h != IntPtr.Zero) { try { waveInClose(h); } catch { } }
            return Err(e.Message);
        }
    }
}
'@
try {
  Add-Type -TypeDefinition $code
  $res = [SkylineRec]::Record($Out, $MaxMs, $SilenceMs, $Threshold, $Device)
  [Console]::Out.WriteLine($mark + $res)
  [Console]::Out.Flush()
} catch {
  $msg = $_.Exception.Message.Replace('\', '\\').Replace('"', "'").Replace("`r", ' ').Replace("`n", ' ')
  [Console]::Out.WriteLine($mark + '{"ok":false,"error":"' + $msg + '"}')
  [Console]::Out.Flush()
  exit 1
}
