# Skyline continuous microphone stream (Windows PowerShell 5.1 + winmm waveIn, ASCII only).
# Emits 100 ms PCM chunks (16 kHz, mono, signed 16-bit little-endian) as base64 lines:
#   @@SKYLINE_MIC@@<base64>      errors:  @@SKYLINE_MIC@@ERR:<message>
param(
  [switch]$List,
  [int]$Device = -1
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$mark = '@@SKYLINE_MIC@@'
$code = @'
using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class SkylineMic
{
    [StructLayout(LayoutKind.Sequential)]
    struct WAVEFORMATEX { public ushort wFormatTag; public ushort nChannels; public uint nSamplesPerSec; public uint nAvgBytesPerSec; public ushort nBlockAlign; public ushort wBitsPerSample; public ushort cbSize; }
    [StructLayout(LayoutKind.Sequential)]
    struct WAVEHDR { public IntPtr lpData; public uint dwBufferLength; public uint dwBytesRecorded; public IntPtr dwUser; public uint dwFlags; public uint dwLoops; public IntPtr lpNext; public IntPtr reserved; }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct WAVEINCAPS { public ushort wMid; public ushort wPid; public uint vDriverVersion; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string szPname; public uint dwFormats; public ushort wChannels; public ushort wReserved1; }

    [DllImport("winmm.dll")] static extern uint waveInGetNumDevs();
    [DllImport("winmm.dll", CharSet = CharSet.Unicode)] static extern int waveInGetDevCapsW(UIntPtr uDeviceID, out WAVEINCAPS caps, uint cbCaps);
    [DllImport("winmm.dll")] static extern int waveInOpen(out IntPtr hwi, uint uDeviceID, ref WAVEFORMATEX fmt, IntPtr cb, IntPtr inst, uint flags);
    [DllImport("winmm.dll")] static extern int waveInPrepareHeader(IntPtr hwi, IntPtr hdr, int size);
    [DllImport("winmm.dll")] static extern int waveInUnprepareHeader(IntPtr hwi, IntPtr hdr, int size);
    [DllImport("winmm.dll")] static extern int waveInAddBuffer(IntPtr hwi, IntPtr hdr, int size);
    [DllImport("winmm.dll")] static extern int waveInStart(IntPtr hwi);
    [DllImport("winmm.dll")] static extern int waveInStop(IntPtr hwi);
    [DllImport("winmm.dll")] static extern int waveInReset(IntPtr hwi);
    [DllImport("winmm.dll")] static extern int waveInClose(IntPtr hwi);

    public static string ListDevices(string mark)
    {
        StringBuilder sb = new StringBuilder();
        uint n = waveInGetNumDevs();
        for (uint i = 0; i < n; i++)
        {
            WAVEINCAPS caps;
            int rc = waveInGetDevCapsW(new UIntPtr(i), out caps, (uint)Marshal.SizeOf(typeof(WAVEINCAPS)));
            string name = rc == 0 && caps.szPname != null ? caps.szPname : ("Device " + i);
            sb.Append(mark).Append("DEV|").Append(i).Append("|").Append(name.Replace("|", " ").Replace("\r", " ").Replace("\n", " ")).Append("\n");
        }
        return sb.ToString();
    }

    public static string Run(string mark)
    {
        return RunOn(mark, -1);
    }

    public static string RunOn(string mark, int device)
    {
        IntPtr h = IntPtr.Zero;
        try
        {
            if (waveInGetNumDevs() == 0) return "ERR:no microphone device";
            WAVEFORMATEX fmt = new WAVEFORMATEX();
            fmt.wFormatTag = 1; fmt.nChannels = 1; fmt.nSamplesPerSec = 16000; fmt.wBitsPerSample = 16; fmt.nBlockAlign = 2; fmt.nAvgBytesPerSec = 32000; fmt.cbSize = 0;
            uint devId = device < 0 ? 0xFFFFFFFFu : (uint)device;
            int rc = waveInOpen(out h, devId, ref fmt, IntPtr.Zero, IntPtr.Zero, 0);
            if (rc != 0) return "ERR:waveInOpen failed (" + rc + ")";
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
                        Console.Out.WriteLine(mark + Convert.ToBase64String(b));
                        Console.Out.Flush();
                    }
                    waveInUnprepareHeader(h, hdr[i], hdrSize);
                    wh.dwFlags = 0; wh.dwBytesRecorded = 0;
                    Marshal.StructureToPtr(wh, hdr[i], false);
                    waveInPrepareHeader(h, hdr[i], hdrSize);
                    waveInAddBuffer(h, hdr[i], hdrSize);
                }
                if (!got) Thread.Sleep(15);
            }
        }
        catch (Exception e)
        {
            if (h != IntPtr.Zero) { try { waveInClose(h); } catch { } }
            return "ERR:" + e.Message.Replace("\r", " ").Replace("\n", " ");
        }
    }
}
'@
try {
  Add-Type -TypeDefinition $code
  if ($List) {
    [Console]::Out.Write([SkylineMic]::ListDevices($mark))
    [Console]::Out.Flush()
    exit 0
  }
  $r = [SkylineMic]::RunOn($mark, $Device)
  [Console]::Out.WriteLine($mark + $r)
  [Console]::Out.Flush()
} catch {
  [Console]::Out.WriteLine($mark + 'ERR:' + $_.Exception.Message.Replace("`r", ' ').Replace("`n", ' '))
  [Console]::Out.Flush()
  exit 1
}
