# dsh-skyline desktop worker (Windows PowerShell 5.1, ASCII only).
# Protocol: one JSON request per line on stdin, one "@@SKYLINE@@{json}" line per response on stdout.
#   request : {"id":1,"action":"screenshot","args":{...}}
#   ready   : @@SKYLINE@@{"type":"ready","pid":123,"apartment":"STA"}
#   result  : @@SKYLINE@@{"type":"result","id":1,"ok":true,"data":{...}}
#   failure : @@SKYLINE@@{"type":"result","id":1,"ok":false,"error":"..."}

$ErrorActionPreference = 'Stop'
try {
  [Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
  [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
  $OutputEncoding = New-Object System.Text.UTF8Encoding($false)
} catch {}

$mark = '@@SKYLINE@@'

$code = @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;

public static class SkylineNative
{
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll")] static extern int GetSystemMetrics(int nIndex);
    [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr hWnd);
    [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr hWnd, IntPtr hDC);
    [DllImport("gdi32.dll")] static extern bool BitBlt(IntPtr hdcDest, int nXDest, int nYDest, int nWidth, int nHeight, IntPtr hdcSrc, int nXSrc, int nYSrc, int dwRop);
    [DllImport("gdi32.dll")] static extern bool StretchBlt(IntPtr hdcDest, int xDest, int yDest, int widthDest, int heightDest, IntPtr hdcSrc, int xSrc, int ySrc, int widthSrc, int heightSrc, int rop);
    [DllImport("gdi32.dll")] static extern int SetStretchBltMode(IntPtr hdc, int mode);
    [DllImport("user32.dll")] static extern bool SetCursorPos(int X, int Y);
    [DllImport("user32.dll")] static extern void mouse_event(uint dwFlags, uint dx, uint dy, int dwData, UIntPtr dwExtraInfo);
    [DllImport("user32.dll")] static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
    [DllImport("user32.dll")] static extern uint MapVirtualKey(uint uCode, uint uMapType);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr hWnd);
    [DllImport("user32.dll")] static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
    [DllImport("user32.dll")] static extern bool OpenClipboard(IntPtr hWndNewOwner);
    [DllImport("user32.dll")] static extern bool CloseClipboard();
    [DllImport("user32.dll")] static extern bool EmptyClipboard();
    [DllImport("user32.dll")] static extern IntPtr GetClipboardData(uint uFormat);
    [DllImport("user32.dll")] static extern IntPtr SetClipboardData(uint uFormat, IntPtr hMem);
    [DllImport("user32.dll")] static extern bool IsClipboardFormatAvailable(uint format);
    [DllImport("kernel32.dll")] static extern IntPtr GlobalAlloc(uint uFlags, UIntPtr dwBytes);
    [DllImport("kernel32.dll")] static extern IntPtr GlobalLock(IntPtr hMem);
    [DllImport("kernel32.dll")] static extern bool GlobalUnlock(IntPtr hMem);
    [DllImport("kernel32.dll")] static extern IntPtr GlobalFree(IntPtr hMem);

    private static double lastScale = 1.0;
    private static int lastOriginX = 0;
    private static int lastOriginY = 0;
    private static bool hasShot = false;
    private static ImageCodecInfo jpegCodec = null;
    private static Bitmap lastFrameBitmap = null;
    private static int lastFrameWidth = 0;
    private static int lastFrameHeight = 0;
    private static double lastFrameScale = 1.0;
    private static int lastFrameOriginX = 0;
    private static int lastFrameOriginY = 0;
    private static int lastFrameOriginalWidth = 0;
    private static int lastFrameOriginalHeight = 0;
    private static int lastFrameTick = 0;
    private static int lastAppPid = 0;
    private static string lastAppName = "";

    private static void RememberFrame(Bitmap bitmap, int width, int height, double scale, int vx, int vy, int vw, int vh)
    {
        Bitmap old = lastFrameBitmap;
        lastFrameBitmap = bitmap;
        lastFrameWidth = width;
        lastFrameHeight = height;
        lastFrameScale = scale;
        lastFrameOriginX = vx;
        lastFrameOriginY = vy;
        lastFrameOriginalWidth = vw;
        lastFrameOriginalHeight = vh;
        lastFrameTick = Environment.TickCount;
        if (old != null && !ReferenceEquals(old, bitmap))
        {
            try { old.Dispose(); } catch { }
        }
    }

    public static bool HasRecentFrame()
    {
        if (lastFrameBitmap == null) return false;
        int age = unchecked(Environment.TickCount - lastFrameTick);
        return age >= 0 && age <= 2000;
    }

    private static void ClampCaptureOptions(ref int maxWidth, ref int maxHeight, ref int maxBytes)
    {
        if (maxWidth < 0) maxWidth = 0;
        if (maxWidth > 8192) maxWidth = 8192;
        if (maxHeight < 0) maxHeight = 0;
        if (maxHeight > 8192) maxHeight = 8192;
        if (maxBytes > 16777216) maxBytes = 16777216;
    }

    static SkylineNative()
    {
        try
        {
            if (!SetProcessDpiAwarenessContext(new IntPtr(-4))) SetProcessDPIAware();
        }
        catch
        {
            try { SetProcessDPIAware(); } catch { }
        }
    }

    private static int[] VirtualScreen()
    {
        int x = GetSystemMetrics(76);
        int y = GetSystemMetrics(77);
        int w = GetSystemMetrics(78);
        int h = GetSystemMetrics(79);
        if (w <= 0 || h <= 0) throw new InvalidOperationException("no desktop display is available");
        return new int[] { x, y, w, h };
    }

    public static int[] ScreenRect()
    {
        return VirtualScreen();
    }

    private static int[] ReadLuma(Bitmap source)
    {
        const int cellW = 16;
        const int cellH = 9;
        int[] lum = new int[cellW * cellH];
        Rectangle rect = new Rectangle(0, 0, source.Width, source.Height);
        BitmapData data = source.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
        try
        {
            for (int gy = 0; gy < cellH; gy++)
            {
                int py = Math.Min(source.Height - 1, (int)(((double)gy + 0.5) * source.Height / cellH));
                IntPtr row = IntPtr.Add(data.Scan0, py * data.Stride);
                for (int gx = 0; gx < cellW; gx++)
                {
                    int px = Math.Min(source.Width - 1, (int)(((double)gx + 0.5) * source.Width / cellW));
                    int offset = px * 3;
                    lum[gy * cellW + gx] = (int)(0.299 * Marshal.ReadByte(row, offset + 2) + 0.587 * Marshal.ReadByte(row, offset + 1) + 0.114 * Marshal.ReadByte(row, offset));
                }
            }
        }
        finally { source.UnlockBits(data); }
        return lum;
    }

    private static string LumaToString(int[] values)
    {
        System.Text.StringBuilder sig = new System.Text.StringBuilder(512);
        for (int i = 0; i < values.Length; i++)
        {
            if (i > 0) sig.Append(',');
            sig.Append(values[i]);
        }
        return sig.ToString();
    }

    private static Bitmap CaptureDesktop(int w, int h, Bitmap reuse = null)
    {
        int[] vs = VirtualScreen();
        Bitmap captured = (reuse != null && reuse.Width == w && reuse.Height == h) ? reuse : new Bitmap(w, h, PixelFormat.Format24bppRgb);
        try
        {
            using (Graphics g = Graphics.FromImage(captured))
            {
                IntPtr hdcDst = g.GetHdc();
                IntPtr hdcSrc = GetDC(IntPtr.Zero);
                try
                {
                    // COLORONCOLOR (3) is roughly 2x faster than HALFTONE for full-desktop
                    // readback and keeps the 16x9 signature consistent between screenshot
                    // and signature calls.
                    SetStretchBltMode(hdcDst, 3);
                    bool ok = StretchBlt(hdcDst, 0, 0, w, h, hdcSrc, vs[0], vs[1], vs[2], vs[3], 0x00CC0020 | 0x40000000);
                    if (!ok) throw new InvalidOperationException("desktop capture failed (BitBlt failed)");
                }
                finally
                {
                    g.ReleaseHdc(hdcDst);
                    ReleaseDC(IntPtr.Zero, hdcSrc);
                }
            }
            return captured;
        }
        catch
        {
            if (!ReferenceEquals(captured, reuse)) captured.Dispose();
            throw;
        }
    }

    public static string Signature(int maxWidth, int maxHeight, out int width, out int height, out double scale, out int originalWidth, out int originalHeight, out int screenX, out int screenY)
    {
        int maxBytes = 0;
        ClampCaptureOptions(ref maxWidth, ref maxHeight, ref maxBytes);
        int[] vs = VirtualScreen();
        int vx = vs[0], vy = vs[1], vw = vs[2], vh = vs[3];
        screenX = vx;
        screenY = vy;
        originalWidth = vw;
        originalHeight = vh;
        double s = 1.0;
        if (maxWidth > 0 && vw > maxWidth) s = Math.Min(s, (double)maxWidth / (double)vw);
        if (maxHeight > 0 && vh > maxHeight) s = Math.Min(s, (double)maxHeight / (double)vh);
        width = Math.Max(1, (int)Math.Round((double)vw * s));
        height = Math.Max(1, (int)Math.Round((double)vh * s));
        scale = (double)width / (double)vw;
        // Reuse the previous cached frame bitmap as the capture target when its
        // size still matches so watch/observe sampling stops allocating a bitmap
        // on every tick.
        Bitmap captured = CaptureDesktop(width, height, lastFrameBitmap);
        try
        {
            string luma = LumaToString(ReadLuma(captured));
            RememberFrame(captured, width, height, scale, vx, vy, vw, vh);
            captured = null;
            return luma;
        }
        finally
        {
            if (captured != null) captured.Dispose();
        }
    }

    private static int[] MapPoint(int x, int y)
    {
        int[] vs = VirtualScreen();
        double scale = hasShot ? lastScale : 1.0;
        if (scale <= 0.0) scale = 1.0;
        int ox = hasShot ? lastOriginX : vs[0];
        int oy = hasShot ? lastOriginY : vs[1];
        int sx = ox + (int)Math.Round((double)x / scale);
        int sy = oy + (int)Math.Round((double)y / scale);
        int maxX = vs[0] + vs[2] - 1;
        int maxY = vs[1] + vs[3] - 1;
        if (sx < vs[0]) sx = vs[0];
        if (sx > maxX) sx = maxX;
        if (sy < vs[1]) sy = vs[1];
        if (sy > maxY) sy = maxY;
        return new int[] { sx, sy };
    }

    public static string Capture(int maxWidth, int maxHeight, int maxBytes, out int width, out int height, out double scale, out int originalWidth, out int originalHeight, out int screenX, out int screenY, out string signature, string format, int quality)
    {
        if (maxBytes <= 0) maxBytes = 6291456;
        ClampCaptureOptions(ref maxWidth, ref maxHeight, ref maxBytes);
        int[] vs = VirtualScreen();
        int vx = vs[0];
        int vy = vs[1];
        int vw = vs[2];
        int vh = vs[3];
        screenX = vx;
        screenY = vy;
        originalWidth = vw;
        originalHeight = vh;
        width = vw;
        height = vh;
        scale = 1.0;
        double s = 1.0;
        if (maxWidth > 0 && vw > maxWidth) s = Math.Min(s, (double)maxWidth / (double)vw);
        if (maxHeight > 0 && vh > maxHeight) s = Math.Min(s, (double)maxHeight / (double)vh);
        byte[] bytes = null;
        signature = "";
        for (int attempt = 0; attempt < 8; attempt++)
        {
            int w = Math.Max(1, (int)Math.Round((double)vw * s));
            int h = Math.Max(1, (int)Math.Round((double)vh * s));
            using (Bitmap captured = CaptureDesktop(w, h))
            {
                bytes = EncodeImage(captured, format, quality);
                width = w;
                height = h;
                scale = (double)w / (double)vw;
                if (maxBytes <= 0 || bytes.Length <= maxBytes || w <= 64 || h <= 64)
                {
                    signature = LumaToString(ReadLuma(captured));
                    break;
                }
                double factor = Math.Sqrt((double)maxBytes / (double)bytes.Length) * 0.92;
                if (factor > 0.9) factor = 0.9;
                if (factor < 0.35) factor = 0.35;
                s = s * factor;
            }
        }
        lastScale = scale;
        lastOriginX = vx;
        lastOriginY = vy;
        hasShot = true;
        return Convert.ToBase64String(bytes);
    }

    public static string CaptureLast(int maxBytes, out int width, out int height, out double scale, out int originalWidth, out int originalHeight, out int screenX, out int screenY, out string signature, string format, int quality)
    {
        width = 0; height = 0; scale = 1.0; originalWidth = 0; originalHeight = 0; screenX = 0; screenY = 0; signature = "";
        if (!HasRecentFrame()) return null;
        if (maxBytes <= 0) maxBytes = 6291456;
        if (maxBytes > 16777216) maxBytes = 16777216;
        width = lastFrameWidth;
        height = lastFrameHeight;
        scale = lastFrameScale;
        originalWidth = lastFrameOriginalWidth;
        originalHeight = lastFrameOriginalHeight;
        screenX = lastFrameOriginX;
        screenY = lastFrameOriginY;
        byte[] bytes = EncodeImage(lastFrameBitmap, format, quality);
        if (bytes == null || bytes.Length > maxBytes) return null;
        lastScale = scale;
        lastOriginX = screenX;
        lastOriginY = screenY;
        hasShot = true;
        signature = LumaToString(ReadLuma(lastFrameBitmap));
        return Convert.ToBase64String(bytes);
    }

    private static byte[] EncodePng(Bitmap bitmap)
    {
        using (MemoryStream ms = new MemoryStream())
        {
            bitmap.Save(ms, ImageFormat.Png);
            return ms.ToArray();
        }
    }

    private static byte[] EncodeImage(Bitmap bitmap, string format, int quality)
    {
        bool jpeg = string.Equals(format, "jpeg", StringComparison.OrdinalIgnoreCase) || string.Equals(format, "jpg", StringComparison.OrdinalIgnoreCase);
        if (!jpeg) return EncodePng(bitmap);
        if (quality < 30) quality = 30;
        if (quality > 100) quality = 100;
        ImageCodecInfo codec = jpegCodec;
        if (codec == null)
        {
            foreach (ImageCodecInfo c in ImageCodecInfo.GetImageEncoders())
            {
                if (c.MimeType == "image/jpeg") { codec = c; break; }
            }
            jpegCodec = codec;
        }
        if (codec == null) return EncodePng(bitmap);
        using (MemoryStream ms = new MemoryStream())
        {
            using (EncoderParameters p = new EncoderParameters(1))
            {
                p.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, (long)quality);
                bitmap.Save(ms, codec, p);
            }
            return ms.ToArray();
        }
    }

    public static int[] MoveTo(int x, int y)
    {
        int[] p = MapPoint(x, y);
        if (!SetCursorPos(p[0], p[1])) throw new InvalidOperationException("SetCursorPos failed");
        return p;
    }

    private static void MouseButton(string button, bool down)
    {
        uint flag;
        string b = (button ?? "left").Trim().ToLowerInvariant();
        if (b == "left") flag = down ? 0x0002u : 0x0004u;
        else if (b == "right") flag = down ? 0x0008u : 0x0010u;
        else if (b == "middle") flag = down ? 0x0020u : 0x0040u;
        else throw new ArgumentException("button must be left, right or middle");
        mouse_event(flag, 0, 0, 0, UIntPtr.Zero);
    }

    public static int[] Click(int x, int y, string button, int clicks)
    {
        if (clicks < 1) clicks = 1;
        if (clicks > 4) clicks = 4;
        int[] p = MapPoint(x, y);
        SetCursorPos(p[0], p[1]);
        for (int i = 0; i < clicks; i++)
        {
            MouseButton(button, true);
            MouseButton(button, false);
            if (i + 1 < clicks) Thread.Sleep(8);
        }
        return p;
    }

    public static int[] Drag(int x1, int y1, int x2, int y2, string button)
    {
        int[] a = MapPoint(x1, y1);
        int[] b = MapPoint(x2, y2);
        SetCursorPos(a[0], a[1]);
        MouseButton(button, true);
        int steps = 4;
        double dx = (double)(b[0] - a[0]);
        double dy = (double)(b[1] - a[1]);
        for (int i = 1; i <= steps; i++)
        {
            double t = (double)i / (double)steps;
            int cx = a[0] + (int)Math.Round(dx * t);
            int cy = a[1] + (int)Math.Round(dy * t);
            SetCursorPos(cx, cy);
        }
        MouseButton(button, false);
        return new int[] { b[0], b[1] };
    }

    public static int[] Scroll(bool hasPoint, int x, int y, double dx, double dy)
    {
        if (dx > 50.0) dx = 50.0;
        if (dx < -50.0) dx = -50.0;
        if (dy > 50.0) dy = 50.0;
        if (dy < -50.0) dy = -50.0;
        int[] mapped = null;
        if (hasPoint)
        {
            mapped = MapPoint(x, y);
            SetCursorPos(mapped[0], mapped[1]);
        }
        int v = (int)Math.Round(-dy * 120.0);
        int h = (int)Math.Round(dx * 120.0);
        if (v != 0) mouse_event(0x0800u, 0, 0, v, UIntPtr.Zero);
        if (h != 0) mouse_event(0x01000u, 0, 0, h, UIntPtr.Zero);
        return mapped;
    }

    private static bool IsExtended(byte vk)
    {
        return vk == 0x21 || vk == 0x22 || vk == 0x23 || vk == 0x24 || vk == 0x25 || vk == 0x26 || vk == 0x27 || vk == 0x28
            || vk == 0x2D || vk == 0x2E || vk == 0x90 || vk == 0x5D || vk == 0xA3 || vk == 0xA5;
    }

    private static void KeyEvent(byte vk, bool up)
    {
        uint flags = up ? 0x0002u : 0x0000u;
        if (IsExtended(vk)) flags |= 0x0001u;
        keybd_event(vk, (byte)MapVirtualKey(vk, 0), flags, UIntPtr.Zero);
    }

    private static byte VkOf(string raw)
    {
        string k = (raw ?? "").Trim();
        if (k.Length == 0) throw new ArgumentException("key name is empty");
        if (k.Length == 1)
        {
            char c = char.ToUpperInvariant(k[0]);
            if (c >= 'A' && c <= 'Z') return (byte)c;
            if (c >= '0' && c <= '9') return (byte)c;
            switch (c)
            {
                case ',': return 0xBC;
                case '.': return 0xBE;
                case '/': return 0xBF;
                case ';': return 0xBA;
                case '\'': return 0xDE;
                case '[': return 0xDB;
                case ']': return 0xDD;
                case '\\': return 0xDC;
                case '-': return 0xBD;
                case '=': return 0xBB;
                case '`': return 0xC0;
            }
        }
        string s = k.ToLowerInvariant();
        if (s.Length >= 2 && s[0] == 'f')
        {
            int n;
            if (int.TryParse(s.Substring(1), out n) && n >= 1 && n <= 24) return (byte)(0x6F + n);
        }
        switch (s)
        {
            case "ctrl": case "control": case "ctl": return 0x11;
            case "alt": case "option": case "opt": return 0x12;
            case "shift": return 0x10;
            case "win": case "meta": case "cmd": case "super": case "windows": case "lwin": return 0x5B;
            case "enter": case "return": return 0x0D;
            case "tab": return 0x09;
            case "esc": case "escape": return 0x1B;
            case "space": case "spacebar": return 0x20;
            case "backspace": case "back": case "bksp": return 0x08;
            case "delete": case "del": return 0x2E;
            case "insert": case "ins": return 0x2D;
            case "home": return 0x24;
            case "end": return 0x23;
            case "pageup": case "pgup": case "prior": return 0x21;
            case "pagedown": case "pgdn": case "next": return 0x22;
            case "up": case "arrowup": return 0x26;
            case "down": case "arrowdown": return 0x28;
            case "left": case "arrowleft": return 0x25;
            case "right": case "arrowright": return 0x27;
            case "printscreen": case "prtsc": case "print": return 0x2C;
            case "pause": return 0x13;
            case "capslock": case "caps": return 0x14;
            case "contextmenu": case "apps": case "menu": return 0x5D;
            case "numlock": return 0x90;
            case "scrolllock": case "scroll": return 0x91;
            case "minus": return 0xBD;
            case "equal": case "equals": case "plus": return 0xBB;
            case "comma": return 0xBC;
            case "period": return 0xBE;
            case "slash": return 0xBF;
            case "backslash": return 0xDC;
            case "semicolon": return 0xBA;
            case "quote": return 0xDE;
            case "bracketleft": return 0xDB;
            case "bracketright": return 0xDD;
            case "backquote": case "grave": return 0xC0;
        }
        throw new ArgumentException("unsupported key: " + raw);
    }

    public static void PressKey(string combo, int repeat)
    {
        if (repeat < 1) repeat = 1;
        if (repeat > 30) repeat = 30;
        string[] parts = (combo ?? "").Split('+');
        System.Collections.Generic.List<byte> keys = new System.Collections.Generic.List<byte>();
        foreach (string part in parts)
        {
            if (part.Trim().Length == 0) throw new ArgumentException("empty key in combo: " + combo);
            keys.Add(VkOf(part));
        }
        for (int r = 0; r < repeat; r++)
        {
            for (int i = 0; i < keys.Count; i++) KeyEvent(keys[i], false);
            for (int i = keys.Count - 1; i >= 0; i--) KeyEvent(keys[i], true);
            if (r + 1 < repeat) Thread.Sleep(4);
        }
    }

    private const uint CF_UNICODETEXT = 13;

    private static bool TryOpenClipboard()
    {
        for (int i = 0; i < 8; i++)
        {
            if (OpenClipboard(IntPtr.Zero)) return true;
            Thread.Sleep(20);
        }
        return false;
    }

    private static string GetClipboardText()
    {
        if (!IsClipboardFormatAvailable(CF_UNICODETEXT)) return null;
        if (!TryOpenClipboard()) return null;
        try
        {
            IntPtr h = GetClipboardData(CF_UNICODETEXT);
            if (h == IntPtr.Zero) return null;
            IntPtr p = GlobalLock(h);
            if (p == IntPtr.Zero) return null;
            try { return Marshal.PtrToStringUni(p); }
            finally { GlobalUnlock(h); }
        }
        finally { CloseClipboard(); }
    }

    private static void SetClipboardText(string text)
    {
        byte[] bytes = Encoding.Unicode.GetBytes((text ?? "") + "\0");
        if (!TryOpenClipboard()) throw new InvalidOperationException("clipboard is busy");
        try
        {
            if (!EmptyClipboard()) throw new InvalidOperationException("cannot clear clipboard");
            IntPtr h = GlobalAlloc(0x0002u, (UIntPtr)bytes.Length);
            if (h == IntPtr.Zero) throw new OutOfMemoryException("cannot allocate clipboard data");
            IntPtr p = GlobalLock(h);
            if (p == IntPtr.Zero) { GlobalFree(h); throw new InvalidOperationException("cannot lock clipboard data"); }
            try { Marshal.Copy(bytes, 0, p, bytes.Length); }
            finally { GlobalUnlock(h); }
            if (SetClipboardData(CF_UNICODETEXT, h) == IntPtr.Zero) { GlobalFree(h); throw new InvalidOperationException("cannot set clipboard data"); }
        }
        finally { CloseClipboard(); }
    }

    public static int TypeText(string text)
    {
        if (text == null || text.Length == 0) throw new ArgumentException("text is empty");
        string previous = null;
        try { previous = GetClipboardText(); } catch { previous = null; }
        SetClipboardText(text);
        try
        {
            KeyEvent(0x11, false);
            KeyEvent(0x56, false);
            KeyEvent(0x56, true);
            KeyEvent(0x11, true);
            int wait = 5 + text.Length / 40;
            if (wait > 80) wait = 80;
            Thread.Sleep(wait);
        }
        finally
        {
            if (previous != null && previous != text)
            {
                try { SetClipboardText(previous); } catch { }
            }
        }
        return text.Length;
    }

    public static string ForegroundApp()
    {
        try
        {
            IntPtr h = GetForegroundWindow();
            if (h == IntPtr.Zero) return "";
            uint pid;
            GetWindowThreadProcessId(h, out pid);
            if (pid == 0) return "";
            int pidValue = (int)pid;
            if (pidValue == lastAppPid && lastAppName.Length > 0) return lastAppName;
            using (System.Diagnostics.Process p = System.Diagnostics.Process.GetProcessById(pidValue))
            {
                string name = p.ProcessName ?? "";
                lastAppPid = pidValue;
                lastAppName = name;
                return name;
            }
        }
        catch { lastAppPid = 0; lastAppName = ""; return ""; }
    }

    public static string ForegroundTitle()
    {
        try
        {
            IntPtr h = GetForegroundWindow();
            if (h == IntPtr.Zero) return "";
            int len = GetWindowTextLength(h);
            if (len <= 0) return "";
            StringBuilder sb = new StringBuilder(len + 2);
            GetWindowText(h, sb, sb.Capacity);
            return sb.ToString();
        }
        catch { return ""; }
    }
}
'@

function Write-Line([string]$text) {
  [Console]::Out.WriteLine($text)
  [Console]::Out.Flush()
}

function Write-Json($object) {
  $json = $object | ConvertTo-Json -Compress -Depth 8
  Write-Line ($mark + $json)
}

try {
  Add-Type -TypeDefinition $code -ReferencedAssemblies 'System.Drawing.dll', 'System.Windows.Forms.dll'
} catch {
  Write-Json ([ordered]@{ type = 'fatal'; error = ('worker init failed: ' + $_.Exception.Message) })
  exit 1
}

$apartment = [System.Threading.Thread]::CurrentThread.GetApartmentState().ToString()
Write-Json ([ordered]@{ type = 'ready'; pid = $PID; apartment = $apartment })

function Get-Arg($obj, [string]$name, $fallback = $null) {
  if ($null -eq $obj) { return $fallback }
  $p = $obj.PSObject.Properties[$name]
  if ($null -eq $p -or $null -eq $p.Value) { return $fallback }
  return $p.Value
}

function To-Int($value, [string]$name) {
  if ($null -eq $value) { throw ($name + ' is required') }
  try { return [int][Math]::Round([double]$value) } catch { throw ($name + ' must be a number') }
}

function To-Num($value, [double]$fallback = 0) {
  if ($null -eq $value) { return $fallback }
  try { return [double]$value } catch { throw 'expected a number' }
}

function To-Text($value) {
  if ($null -eq $value) { throw 'text is required' }
  return [string]$value
}

while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  $line = $line.Trim()
  if ($line.Length -eq 0) { continue }
  $req = $null
  $id = 0
  try {
    $req = $line | ConvertFrom-Json
    $id = Get-Arg $req 'id' 0
    $action = [string](Get-Arg $req 'action' '')
    $a = Get-Arg $req 'args' $null
    $result = $null
    switch ($action) {
      'screenshot' {
        $maxWidth = To-Int (Get-Arg $a 'maxWidth' 2560) 'maxWidth'
        $maxHeight = To-Int (Get-Arg $a 'maxHeight' 1600) 'maxHeight'
        $maxBytes = To-Int (Get-Arg $a 'maxBytes' 6291456) 'maxBytes'
        $fmt = [string](Get-Arg $a 'format' 'png')
        $quality = To-Int (Get-Arg $a 'quality' 82) 'quality'
        $reuse = $false
        try { $reuse = [bool](Get-Arg $a 'reuseLast' $false) } catch { $reuse = $false }
        $w = 0; $h = 0; $scale = 1.0; $ow = 0; $oh = 0; $ox = 0; $oy = 0
        $sig = ''
        $b64 = ''
        if ($reuse -and [SkylineNative]::HasRecentFrame()) {
          $b64 = [SkylineNative]::CaptureLast($maxBytes, [ref]$w, [ref]$h, [ref]$scale, [ref]$ow, [ref]$oh, [ref]$ox, [ref]$oy, [ref]$sig, $fmt, $quality)
        }
        if ([string]::IsNullOrEmpty($b64)) {
          $b64 = [SkylineNative]::Capture($maxWidth, $maxHeight, $maxBytes, [ref]$w, [ref]$h, [ref]$scale, [ref]$ow, [ref]$oh, [ref]$ox, [ref]$oy, [ref]$sig, $fmt, $quality)
        }
        $fg = [SkylineNative]::ForegroundTitle()
        $fgB64 = ''
        if ($fg.Length -gt 0) { $fgB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($fg)) }
        $app = [SkylineNative]::ForegroundApp()
        $appB64 = ''
        if ($app.Length -gt 0) { $appB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($app)) }
        $sc = $scale.ToString([Globalization.CultureInfo]::InvariantCulture)
        Write-Line ($mark + '{"type":"result","id":' + $id + ',"ok":true,"data":{"base64":"' + $b64 + '","width":' + $w + ',"height":' + $h + ',"scale":' + $sc + ',"originalWidth":' + $ow + ',"originalHeight":' + $oh + ',"screenX":' + $ox + ',"screenY":' + $oy + ',"foregroundB64":"' + $fgB64 + '","foregroundAppB64":"' + $appB64 + '","signature":[' + $sig + ']}}')
        continue
      }
      'signature' {
        $maxWidth = To-Int (Get-Arg $a 'maxWidth' 1280) 'maxWidth'
        $maxHeight = To-Int (Get-Arg $a 'maxHeight' 800) 'maxHeight'
        $w = 0; $h = 0; $scale = 1.0; $ow = 0; $oh = 0; $ox = 0; $oy = 0
        $sigText = [SkylineNative]::Signature($maxWidth, $maxHeight, [ref]$w, [ref]$h, [ref]$scale, [ref]$ow, [ref]$oh, [ref]$ox, [ref]$oy)
        $fg = [SkylineNative]::ForegroundTitle()
        $fgB64 = ''
        if ($fg.Length -gt 0) { $fgB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($fg)) }
        $app = [SkylineNative]::ForegroundApp()
        $appB64 = ''
        if ($app.Length -gt 0) { $appB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($app)) }
        $sc = $scale.ToString([Globalization.CultureInfo]::InvariantCulture)
        Write-Line ($mark + '{"type":"result","id":' + $id + ',"ok":true,"data":{"signature":[' + $sigText + '],"width":' + $w + ',"height":' + $h + ',"scale":' + $sc + ',"originalWidth":' + $ow + ',"originalHeight":' + $oh + ',"screenX":' + $ox + ',"screenY":' + $oy + ',"foregroundB64":"' + $fgB64 + '","foregroundAppB64":"' + $appB64 + '"}}')
        continue
      }
      'move' {
        $x = To-Int (Get-Arg $a 'x') 'x'
        $y = To-Int (Get-Arg $a 'y') 'y'
        $p = [SkylineNative]::MoveTo($x, $y)
        $result = [ordered]@{ screenX = $p[0]; screenY = $p[1]; imageX = $x; imageY = $y }
      }
      'click' {
        $x = To-Int (Get-Arg $a 'x') 'x'
        $y = To-Int (Get-Arg $a 'y') 'y'
        $button = [string](Get-Arg $a 'button' 'left')
        $clicks = To-Int (Get-Arg $a 'clicks' 1) 'clicks'
        $p = [SkylineNative]::Click($x, $y, $button, $clicks)
        $result = [ordered]@{ screenX = $p[0]; screenY = $p[1]; imageX = $x; imageY = $y; button = $button; clicks = $clicks }
      }
      'drag' {
        $x1 = To-Int (Get-Arg $a 'x1') 'x1'
        $y1 = To-Int (Get-Arg $a 'y1') 'y1'
        $x2 = To-Int (Get-Arg $a 'x2') 'x2'
        $y2 = To-Int (Get-Arg $a 'y2') 'y2'
        $button = [string](Get-Arg $a 'button' 'left')
        $p = [SkylineNative]::Drag($x1, $y1, $x2, $y2, $button)
        $result = [ordered]@{ screenX = $p[0]; screenY = $p[1]; imageX = $x2; imageY = $y2; button = $button }
      }
      'scroll' {
        $dx = To-Num (Get-Arg $a 'dx' 0)
        $dy = To-Num (Get-Arg $a 'dy' 0)
        $hasPoint = $false
        $x = 0; $y = 0
        if ($null -ne (Get-Arg $a 'x' $null) -and $null -ne (Get-Arg $a 'y' $null)) {
          $hasPoint = $true
          $x = To-Int (Get-Arg $a 'x') 'x'
          $y = To-Int (Get-Arg $a 'y') 'y'
        }
        $p = [SkylineNative]::Scroll($hasPoint, $x, $y, $dx, $dy)
        $result = [ordered]@{ dx = $dx; dy = $dy }
        if ($null -ne $p) { $result.screenX = $p[0]; $result.screenY = $p[1] }
      }
      'key' {
        $key = [string](Get-Arg $a 'key' '')
        if ($key.Trim().Length -eq 0) { throw 'key is required' }
        if ($key.Length -gt 80) { throw 'key is too long' }
        $repeat = To-Int (Get-Arg $a 'repeat' 1) 'repeat'
        [SkylineNative]::PressKey($key, $repeat)
        $result = [ordered]@{ key = $key; repeat = $repeat }
      }
      'type' {
        $textB64 = [string](Get-Arg $a 'textB64' '')
        if ($textB64.Length -eq 0) { throw 'text is required' }
        if ($textB64.Length -gt 1048576) { throw 'text is too large' }
        $text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($textB64))
        $count = [SkylineNative]::TypeText($text)
        $result = [ordered]@{ chars = $count }
      }
      'batch' {
        $steps = @(Get-Arg $a 'steps' @())
        if ($steps.Count -eq 0) { throw 'steps is required' }
        if ($steps.Count -gt 64) { throw 'too many steps' }
        $durations = @()
        $index = 0
        foreach ($step in $steps) {
          $index += 1
          $act = [string](Get-Arg $step 'action' '')
          $watch = [System.Diagnostics.Stopwatch]::StartNew()
          try {
            switch ($act) {
              'move' {
                $x = To-Int (Get-Arg $step 'x') 'x'
                $y = To-Int (Get-Arg $step 'y') 'y'
                [void][SkylineNative]::MoveTo($x, $y)
              }
              'click' {
                $x = To-Int (Get-Arg $step 'x') 'x'
                $y = To-Int (Get-Arg $step 'y') 'y'
                $button = [string](Get-Arg $step 'button' 'left')
                $clicks = To-Int (Get-Arg $step 'clicks' 1) 'clicks'
                [void][SkylineNative]::Click($x, $y, $button, $clicks)
              }
              'drag' {
                $x1 = To-Int (Get-Arg $step 'x1') 'x1'
                $y1 = To-Int (Get-Arg $step 'y1') 'y1'
                $x2 = To-Int (Get-Arg $step 'x2') 'x2'
                $y2 = To-Int (Get-Arg $step 'y2') 'y2'
                $button = [string](Get-Arg $step 'button' 'left')
                [void][SkylineNative]::Drag($x1, $y1, $x2, $y2, $button)
              }
              'scroll' {
                $dx = To-Num (Get-Arg $step 'dx' 0)
                $dy = To-Num (Get-Arg $step 'dy' 0)
                $hasPoint = $false
                $x = 0; $y = 0
                if ($null -ne (Get-Arg $step 'x' $null) -and $null -ne (Get-Arg $step 'y' $null)) {
                  $hasPoint = $true
                  $x = To-Int (Get-Arg $step 'x') 'x'
                  $y = To-Int (Get-Arg $step 'y') 'y'
                }
                [void][SkylineNative]::Scroll($hasPoint, $x, $y, $dx, $dy)
              }
              'key' {
                $key = [string](Get-Arg $step 'key' '')
                if ($key.Trim().Length -eq 0) { throw 'key is required' }
                if ($key.Length -gt 80) { throw 'key is too long' }
                $repeat = To-Int (Get-Arg $step 'repeat' 1) 'repeat'
                [SkylineNative]::PressKey($key, $repeat)
              }
              'type' {
                $textB64 = [string](Get-Arg $step 'textB64' '')
                if ($textB64.Length -eq 0) { throw 'text is required' }
                if ($textB64.Length -gt 1048576) { throw 'text is too large' }
                $text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($textB64))
                [void][SkylineNative]::TypeText($text)
              }
              'wait' {
                $ms = To-Int (Get-Arg $step 'ms' 0) 'ms'
                if ($ms -lt 0) { $ms = 0 }
                if ($ms -gt 10000) { $ms = 10000 }
                if ($ms -gt 0) { [System.Threading.Thread]::Sleep($ms) }
              }
              default { throw ('unsupported batch action: ' + $act) }
            }
          } catch {
            throw ('batch step ' + $index + ' (' + $act + '): ' + $_.Exception.Message)
          }
          $watch.Stop()
          $durations += [int][Math]::Round($watch.Elapsed.TotalMilliseconds)
        }
        $result = [ordered]@{ count = $steps.Count; durations = @($durations) }
      }
      'info' {
        $title = [SkylineNative]::ForegroundTitle()
        $displays = @()
        try {
          Add-Type -AssemblyName System.Windows.Forms -ErrorAction SilentlyContinue
          foreach ($scr in [System.Windows.Forms.Screen]::AllScreens) {
            $displays += [ordered]@{ device = [string]$scr.DeviceName; primary = [bool]$scr.Primary; x = [int]$scr.Bounds.X; y = [int]$scr.Bounds.Y; width = [int]$scr.Bounds.Width; height = [int]$scr.Bounds.Height }
          }
        } catch { }
        $vs = [SkylineNative]::ScreenRect()
        $result = [ordered]@{ foregroundB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($title)); pid = $PID; displays = $displays; screenX = $vs[0]; screenY = $vs[1]; screenWidth = $vs[2]; screenHeight = $vs[3] }
      }
      default {
        throw ('unsupported action: ' + $action)
      }
    }
    Write-Json ([ordered]@{ type = 'result'; id = $id; ok = $true; data = $result })
  } catch {
    $msg = $_.Exception.Message
    if ([string]::IsNullOrEmpty($msg)) { $msg = 'unknown worker error' }
    Write-Json ([ordered]@{ type = 'result'; id = $id; ok = $false; error = $msg })
  }
}
