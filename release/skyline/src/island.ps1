# Skyline system-level dynamic island (WPF, ASCII only).
# Top-center translucent liquid-glass island. Real desktop backdrop is captured behind the window
# (self excluded from capture) and fed to the WPF pixel shader GlassyEffect ported from
# https://github.com/Ack-Hunter-Lee/wpf-liquid-glass (MIT): center see-through + curved bezel
# refraction + edge highlight/shadow. Transparency is configurable from the settings page.
# Commands over loopback TCP (one per line):
#   SHOW|source|phraseB64   UPDATE|listening|textB64   UPDATE|final|textB64   HIDE
#   MINI|state|textB64|titleB64|elapsedMs|detailB64|taskB64|metaB64|tasksB64
#   MINIHIDE   STYLE|glass|sound|transparency   APPROVAL|toolB64|descB64   APPROVALCLEAR
#   STEPS|stepB64|...   DEBUG|freeze|thaw   QUIT
param([int]$Port = 0)

$ErrorActionPreference = 'Stop'
$script:token = ''
try {
  $rawToken = [string]$env:SKYLINE_ISLAND_TOKEN
  if ($rawToken.Length -gt 0) { $script:token = ($rawToken -replace '[^A-Za-z0-9]', '') }
} catch { }
Add-Type -AssemblyName PresentationFramework
Add-Type -AssemblyName PresentationCore
Add-Type -AssemblyName WindowsBase
Add-Type -AssemblyName System.Drawing

Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
public static class SkyHotkey {
    [DllImport("user32.dll")] public static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);
    [DllImport("user32.dll")] public static extern bool UnregisterHotKey(IntPtr hWnd, int id);
}
public static class SkyChime {
    public static byte[] Wav() {
        int rate = 44100;
        int n = (int)(rate * 1.35);
        double[] dry = new double[n];
        double[] freqs = new double[] { 587.33, 1174.66, 1479.98, 1760.0, 2349.32 };
        double[] starts = new double[] { 0.0, 0.0, 0.055, 0.11, 0.165 };
        double[] gains = new double[] { 0.10, 0.17, 0.15, 0.14, 0.10 };
        for (int k = 0; k < freqs.Length; k++) {
            double f = freqs[k];
            int start = (int)(starts[k] * rate);
            for (int i = start; i < n; i++) {
                double t = (i - start) / (double)rate;
                double env = Math.Exp(-t * (k == 0 ? 3.6 : 5.2)) * (1.0 - Math.Exp(-t * 260.0));
                double s = Math.Sin(2.0 * Math.PI * f * t)
                    + 0.42 * Math.Sin(2.0 * Math.PI * f * 2.005 * t) * Math.Exp(-t * 11.0)
                    + 0.22 * Math.Sin(2.0 * Math.PI * f * 3.01 * t) * Math.Exp(-t * 18.0)
                    + 0.10 * Math.Sin(2.0 * Math.PI * f * 4.02 * t) * Math.Exp(-t * 26.0);
                dry[i] += s * env * gains[k];
            }
        }
        int delay = (int)(0.135 * rate);
        int delay2 = (int)(0.27 * rate);
        double[] data = new double[n];
        for (int i = 0; i < n; i++) {
            double v = dry[i];
            if (i >= delay) v += dry[i - delay] * 0.24;
            if (i >= delay2) v += dry[i - delay2] * 0.10;
            data[i] = v;
        }
        int fade = (int)(0.12 * rate);
        for (int i = 0; i < fade; i++) { int idx = n - 1 - i; if (idx >= 0) data[idx] *= i / (double)fade; }
        using (MemoryStream ms = new MemoryStream()) {
            using (BinaryWriter w = new BinaryWriter(ms, Encoding.ASCII, true)) {
                w.Write(Encoding.ASCII.GetBytes("RIFF")); w.Write(36 + n * 2);
                w.Write(Encoding.ASCII.GetBytes("WAVEfmt ")); w.Write(16);
                w.Write((short)1); w.Write((short)1); w.Write(rate); w.Write(rate * 2); w.Write((short)2); w.Write((short)16);
                w.Write(Encoding.ASCII.GetBytes("data")); w.Write(n * 2);
                for (int i = 0; i < n; i++) {
                    double v = Math.Max(-1.0, Math.Min(1.0, data[i]));
                    w.Write((short)(v * 30000.0));
                }
            }
            return ms.ToArray();
        }
    }
}
'@

$glassCs = @'
using System;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Effects;
using DBitmap = System.Drawing.Bitmap;
using DGraphics = System.Drawing.Graphics;
using DSize = System.Drawing.Size;
using DRect = System.Drawing.Rectangle;
using DImgFormat = System.Drawing.Imaging.PixelFormat;
using DInterp = System.Drawing.Drawing2D.InterpolationMode;
using DWrap = System.Drawing.Drawing2D.WrapMode;
using DImgAttrs = System.Drawing.Imaging.ImageAttributes;
using DCompMode = System.Drawing.Drawing2D.CompositingMode;
using DPixelOffset = System.Drawing.Drawing2D.PixelOffsetMode;
using DCopyOp = System.Drawing.CopyPixelOperation;
using DLockMode = System.Drawing.Imaging.ImageLockMode;
using DBitmapData = System.Drawing.Imaging.BitmapData;
using DGraphicsUnit = System.Drawing.GraphicsUnit;
using WBitmap = System.Windows.Media.Imaging.WriteableBitmap;
using WPixelFormats = System.Windows.Media.PixelFormats;
using WInt32Rect = System.Windows.Int32Rect;

namespace SkyGlass {
  public static class Native {
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    public static void EnableDpi() {
      try { if (!SetProcessDpiAwarenessContext(new IntPtr(-4))) SetProcessDPIAware(); }
      catch { try { SetProcessDPIAware(); } catch { } }
    }
  }

  // WPF ShaderEffect wrapper around GlassyEffect.ps (ps_3_0 bytecode, ported from wpf-liquid-glass).
  // Constants follow the HLSL register order c0..c9.
  public sealed class GlassEffect : ShaderEffect {
    public static readonly DependencyProperty InputProperty = RegisterPixelShaderSamplerProperty("Input", typeof(GlassEffect), 0);
    public static readonly DependencyProperty TextureSizeProperty = DependencyProperty.Register("TextureSize", typeof(Point), typeof(GlassEffect), new UIPropertyMetadata(new Point(1.0, 1.0), PixelShaderConstantCallback(0)));
    public static readonly DependencyProperty GlassCenterProperty = DependencyProperty.Register("GlassCenter", typeof(Point), typeof(GlassEffect), new UIPropertyMetadata(new Point(0.0, 0.0), PixelShaderConstantCallback(1)));
    public static readonly DependencyProperty GlassSizeProperty = DependencyProperty.Register("GlassSize", typeof(Point), typeof(GlassEffect), new UIPropertyMetadata(new Point(120.0, 80.0), PixelShaderConstantCallback(2)));
    public static readonly DependencyProperty EdgeHighlightProperty = DependencyProperty.Register("EdgeHighlight", typeof(float), typeof(GlassEffect), new UIPropertyMetadata(0.6f, PixelShaderConstantCallback(3)));
    public static readonly DependencyProperty EdgeDarknessProperty = DependencyProperty.Register("EdgeDarkness", typeof(float), typeof(GlassEffect), new UIPropertyMetadata(0.15f, PixelShaderConstantCallback(4)));
    public static readonly DependencyProperty CornerRadiusProperty = DependencyProperty.Register("CornerRadius", typeof(float), typeof(GlassEffect), new UIPropertyMetadata(0.0f, PixelShaderConstantCallback(5)));
    public static readonly DependencyProperty BezelWidthProperty = DependencyProperty.Register("BezelWidth", typeof(float), typeof(GlassEffect), new UIPropertyMetadata(12.0f, PixelShaderConstantCallback(6)));
    public static readonly DependencyProperty GlassThicknessProperty = DependencyProperty.Register("GlassThickness", typeof(float), typeof(GlassEffect), new UIPropertyMetadata(21.0f, PixelShaderConstantCallback(7)));
    public static readonly DependencyProperty RefractiveIndexProperty = DependencyProperty.Register("RefractiveIndex", typeof(float), typeof(GlassEffect), new UIPropertyMetadata(1.5f, PixelShaderConstantCallback(8)));
    public static readonly DependencyProperty FrostAlphaProperty = DependencyProperty.Register("FrostAlpha", typeof(float), typeof(GlassEffect), new UIPropertyMetadata(0.4f, PixelShaderConstantCallback(9)));

    public GlassEffect(string shaderPath) {
      byte[] bytes = File.ReadAllBytes(shaderPath);
      PixelShader shader = new PixelShader();
      shader.SetStreamSource(new MemoryStream(bytes));
      PixelShader = shader;
      UpdateShaderValue(InputProperty);
      UpdateShaderValue(TextureSizeProperty);
      UpdateShaderValue(GlassCenterProperty);
      UpdateShaderValue(GlassSizeProperty);
      UpdateShaderValue(EdgeHighlightProperty);
      UpdateShaderValue(EdgeDarknessProperty);
      UpdateShaderValue(CornerRadiusProperty);
      UpdateShaderValue(BezelWidthProperty);
      UpdateShaderValue(GlassThicknessProperty);
      UpdateShaderValue(RefractiveIndexProperty);
      UpdateShaderValue(FrostAlphaProperty);
    }
    public Brush Input { get { return (Brush)GetValue(InputProperty); } set { SetValue(InputProperty, value); } }
    public Point TextureSize { get { return (Point)GetValue(TextureSizeProperty); } set { SetValue(TextureSizeProperty, value); } }
    public Point GlassCenter { get { return (Point)GetValue(GlassCenterProperty); } set { SetValue(GlassCenterProperty, value); } }
    public Point GlassSize { get { return (Point)GetValue(GlassSizeProperty); } set { SetValue(GlassSizeProperty, value); } }
    public float EdgeHighlight { get { return (float)GetValue(EdgeHighlightProperty); } set { SetValue(EdgeHighlightProperty, value); } }
    public float EdgeDarkness { get { return (float)GetValue(EdgeDarknessProperty); } set { SetValue(EdgeDarknessProperty, value); } }
    public float CornerRadius { get { return (float)GetValue(CornerRadiusProperty); } set { SetValue(CornerRadiusProperty, value); } }
    public float BezelWidth { get { return (float)GetValue(BezelWidthProperty); } set { SetValue(BezelWidthProperty, value); } }
    public float GlassThickness { get { return (float)GetValue(GlassThicknessProperty); } set { SetValue(GlassThicknessProperty, value); } }
    public float RefractiveIndex { get { return (float)GetValue(RefractiveIndexProperty); } set { SetValue(RefractiveIndexProperty, value); } }
    public float FrostAlpha { get { return (float)GetValue(FrostAlphaProperty); } set { SetValue(FrostAlphaProperty, value); } }
  }

  // Background GDI screen capture (window rect behind the island) -> downscale/blur/upscale.
  // All BitBlt/blur/luminance work happens on a worker thread; the UI thread only calls Publish(),
  // which copies one ready frame into the WriteableBitmap (sub-millisecond), so glass refreshes
  // never stall the 30fps island animations. The island window is excluded from capture with
  // SetWindowDisplayAffinity(WDA_EXCLUDEFROMCAPTURE), so the frame never contains the island itself.
  // Transient all-black/partial-black frames (GDI/DWM races during page switches) are dropped.
  public sealed class GlassCapture {
    private readonly int _w;
    private readonly int _h;
    private readonly int _sw;
    private readonly int _sh;
    private readonly DBitmap _src;
    private readonly DBitmap _small;
    private readonly DBitmap _dst;
    private readonly WBitmap _bmp;
    private readonly byte[] _pixels;
    private readonly byte[] _ready;
    private readonly byte[] _ui;
    private readonly object _lock = new object();
    private readonly AutoResetEvent _wake = new AutoResetEvent(false);
    private Thread _thread;
    private volatile bool _stop;
    private volatile bool _paused = true;
    private int _originX;
    private int _originY;
    private readonly int _intervalMs;
    private bool _hasNew;
    private double _luma;
    private double _lastGoodLuma;
    private double _lastGoodDark;
    private bool _hasGood;
    private int _darkStreak;
    public string LogPath;

    public GlassCapture(int width, int height, int blurDiv, int originX, int originY, int intervalMs) {
      _w = Math.Max(8, width);
      _h = Math.Max(8, height);
      if (blurDiv < 1) blurDiv = 1;
      _sw = Math.Max(8, _w / blurDiv);
      _sh = Math.Max(8, _h / blurDiv);
      _originX = originX; _originY = originY;
      _intervalMs = Math.Max(40, intervalMs);
      _src = new DBitmap(_w, _h, DImgFormat.Format32bppArgb);
      _small = new DBitmap(_sw, _sh, DImgFormat.Format32bppArgb);
      _dst = new DBitmap(_w, _h, DImgFormat.Format32bppArgb);
      _bmp = new WBitmap(_w, _h, 96, 96, WPixelFormats.Bgra32, null);
      _pixels = new byte[_w * _h * 4];
      _ready = new byte[_w * _h * 4];
      _ui = new byte[_w * _h * 4];
    }
    public WBitmap Bitmap { get { return _bmp; } }
    public int Width { get { return _w; } }
    public int Height { get { return _h; } }

    public void Start() {
      try { CaptureOnce(); } catch { }
      _paused = true;
      _thread = new Thread(Loop);
      _thread.IsBackground = true;
      _thread.Name = "SkyGlassCapture";
      _thread.Start();
    }
    public void SetOrigin(int x, int y) { lock (_lock) { _originX = x; _originY = y; } }
    public void SetPaused(bool paused) {
      _paused = paused;
      if (!paused) _wake.Set();
    }
    public void RequestFrame() { _wake.Set(); }
    public void Stop() { _stop = true; _wake.Set(); }

    private void Loop() {
      while (!_stop) {
        if (_paused) { _wake.WaitOne(50); continue; }
        try { CaptureOnce(); } catch { }
        _wake.WaitOne(_intervalMs);
      }
    }

    private static void DrawScaled(DGraphics g, DBitmap src, int w, int h, DInterp mode) {
      g.InterpolationMode = mode;
      g.PixelOffsetMode = DPixelOffset.HighQuality;
      g.CompositingMode = DCompMode.SourceCopy;
      using (DImgAttrs attrs = new DImgAttrs()) {
        attrs.SetWrapMode(DWrap.TileFlipXY);
        g.DrawImage(src, new DRect(0, 0, w, h), 0, 0, src.Width, src.Height, DGraphicsUnit.Pixel, attrs);
      }
    }

    private void CaptureOnce() {
      int x, y;
      lock (_lock) { x = _originX; y = _originY; }
      using (DGraphics g = DGraphics.FromImage(_src)) {
        g.CompositingMode = DCompMode.SourceCopy;
        g.CopyFromScreen(x, y, 0, 0, new DSize(_w, _h), DCopyOp.SourceCopy);
      }
      using (DGraphics gs = DGraphics.FromImage(_small)) {
        DrawScaled(gs, _src, _sw, _sh, DInterp.HighQualityBilinear);
      }
      double luma = 0.5;
      DBitmapData bd = _small.LockBits(new DRect(0, 0, _sw, _sh), DLockMode.ReadOnly, DImgFormat.Format32bppArgb);
      try {
        byte[] row = new byte[_sw * 4];
        double sum = 0.0;
        int count = 0;
        for (int yy = 0; yy < _sh; yy++) {
          Marshal.Copy(new IntPtr(bd.Scan0.ToInt64() + (long)yy * bd.Stride), row, 0, _sw * 4);
          for (int xx = 0; xx < _sw; xx++) {
            int i = xx * 4;
            sum += (0.114 * row[i] + 0.587 * row[i + 1] + 0.299 * row[i + 2]) / 255.0;
            count++;
          }
        }
        luma = count > 0 ? sum / count : 0.5;
      } finally { _small.UnlockBits(bd); }
      using (DGraphics gb = DGraphics.FromImage(_dst)) {
        DrawScaled(gb, _small, _w, _h, DInterp.HighQualityBicubic);
      }
      DBitmapData outBd = _dst.LockBits(new DRect(0, 0, _w, _h), DLockMode.ReadOnly, DImgFormat.Format32bppArgb);
      int darkCount = 0;
      int samples = 0;
      try {
        int stride = _w * 4;
        for (int yy = 0; yy < _h; yy++) {
          Marshal.Copy(new IntPtr(outBd.Scan0.ToInt64() + (long)yy * outBd.Stride), _pixels, yy * stride, stride);
          if ((yy & 3) == 0) {
            for (int xx = 0; xx < _w; xx += 4) {
              int i = yy * stride + xx * 4;
              if ((int)_pixels[i] + (int)_pixels[i + 1] + (int)_pixels[i + 2] <= 9) darkCount++;
              samples++;
            }
          }
        }
      } finally { _dst.UnlockBits(outBd); }
      double dark = samples > 0 ? (double)darkCount / samples : 0.0;
      bool suspect = false;
      lock (_lock) {
        if (_hasGood && _lastGoodLuma > 0.05 && (luma < 0.012 || (dark > 0.55 && luma < 0.09 && _lastGoodDark < 0.35))) suspect = true;
        if (suspect) _darkStreak++; else _darkStreak = 0;
        if (_darkStreak >= 3) { suspect = false; _darkStreak = 0; }
      }
      if (LogPath != null && LogPath.Length > 0) {
        try {
          File.AppendAllText(LogPath, DateTime.Now.ToString("HH:mm:ss.fff", CultureInfo.InvariantCulture) + "," + luma.ToString("F4", CultureInfo.InvariantCulture) + "," + dark.ToString("F3", CultureInfo.InvariantCulture) + "," + (suspect ? "skip" : "ok") + "\n");
        } catch { }
      }
      if (suspect) return;
      lock (_lock) {
        Buffer.BlockCopy(_pixels, 0, _ready, 0, _ready.Length);
        _luma = luma; _lastGoodLuma = luma; _lastGoodDark = dark; _hasGood = true; _hasNew = true;
      }
    }

    // Called on the UI thread (30fps timer). Returns the frame luma when a new frame was published,
    // or -1 when there is nothing new yet.
    public double Publish() {
      lock (_lock) {
        if (!_hasNew) return -1.0;
        Buffer.BlockCopy(_ready, 0, _ui, 0, _ui.Length);
        _hasNew = false;
        double l = _luma;
        _bmp.WritePixels(new WInt32Rect(0, 0, _w, _h), _ui, _w * 4, 0);
        return l;
      }
    }

    [DllImport("user32.dll")]
    private static extern bool SetWindowDisplayAffinity(IntPtr hwnd, uint affinity);
    public static bool Exclude(IntPtr hwnd, bool on) {
      try { return SetWindowDisplayAffinity(hwnd, on ? 0x11u : 0u); } catch { return false; }
    }
  }
}
'@
Add-Type -TypeDefinition $glassCs -ReferencedAssemblies 'PresentationCore','PresentationFramework','WindowsBase','System.Xaml','System.Drawing'
[SkyGlass.Native]::EnableDpi()

function B64([string]$x) {
  if ([string]::IsNullOrEmpty($x)) { return '' }
  try { return [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($x)) } catch { return '' }
}
$T_APPROVE = B64 '6ZyA6KaB5o6I5p2D'
$T_KEYS = B64 '54K55Ye7IOKckyDotZ7lkIwgwrcg54K55Ye7IOKclSDmi5Lnu53vvIjnqbrmoLzlkIzmhI8gLyBHIOaLkue7ne+8iQ=='
$T_HERE = B64 '5oiR5Zyo'
$T_COMP = B64 '55S16ISR5pON5o6n'
$T_SET  = B64 '5omT5byA6K6+572E'
$T_LISTEN = B64 '5q2j5Zyo5ZCs4oCm'
$T_SENT = B64 '5bey5Y+R6YCB77ya'
$T_IDLE = 'Skyline'
$T_VSRC = B64 '6K+t6Z+z5ZSk6YaS'
$T_HSRC = B64 '5b+r5o236ZSu5ZSk6YaS'
$T_TSRC = B64 '5rWL6K+V5ZSk6YaS'
$T_DOT  = [string][char]0x00B7

$xaml = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        WindowStyle="None" AllowsTransparency="True" Background="{x:Null}" Topmost="True" ShowInTaskbar="False"
        ResizeMode="NoResize" Width="820" Height="380" WindowStartupLocation="Manual" UseLayoutRounding="True">
  <Window.Resources>
    <!-- Liquid glass material is rendered by GlassyEffect (refraction + rim light + shadow);
         the layers below only add an adaptive tint, a thin iridescent rim and the crisp content. -->
    <LinearGradientBrush x:Key="IridescentStroke" StartPoint="0,0" EndPoint="1,1">
      <GradientStop Color="#D9FFFFFF" Offset="0"/>
      <GradientStop Color="#4DFFD1E8" Offset="0.22"/>
      <GradientStop Color="#1AFFFFFF" Offset="0.48"/>
      <GradientStop Color="#598FE0FF" Offset="0.7"/>
      <GradientStop Color="#4DFFE7B0" Offset="0.86"/>
      <GradientStop Color="#C6FFFFFF" Offset="1"/>
    </LinearGradientBrush>
    <SolidColorBrush x:Key="DarkFill" Color="#F2000000"/>
    <SolidColorBrush x:Key="DarkStroke" Color="#33FFFFFF"/>
  </Window.Resources>
  <StackPanel Background="{x:Null}">
    <!-- main island row: reject circle + center pill + approve circle (approval only) -->
    <StackPanel x:Name="MainRow" Orientation="Horizontal" HorizontalAlignment="Center" VerticalAlignment="Top" Margin="0,8,0,0" Visibility="Collapsed">
      <Grid x:Name="LeftMain" Width="46" Height="46" Margin="0,0,10,0" Background="Transparent" Cursor="Hand" RenderTransformOrigin="0.5,0.5">
        <Border x:Name="LeftMainGlass" CornerRadius="23" IsHitTestVisible="False"/>
        <Border x:Name="LeftMainTint" CornerRadius="23" Background="#33FFF8EE" IsHitTestVisible="False"/>
        <Border x:Name="LeftMainRim" CornerRadius="22" Margin="1.2" BorderThickness="1" BorderBrush="{StaticResource IridescentStroke}" IsHitTestVisible="False"/>
        <TextBlock x:Name="RejectGlyph" Text="&#x2715;" FontFamily="Segoe UI Symbol" FontSize="16" FontWeight="SemiBold" Foreground="#E61A1815" VerticalAlignment="Center" HorizontalAlignment="Center"/>
      </Grid>
      <Grid x:Name="MainCard" Width="170" Height="46" Background="Transparent" ClipToBounds="True" Cursor="Hand" RenderTransformOrigin="0.5,0.5">
        <Grid.RenderTransform><ScaleTransform x:Name="MainScale" ScaleX="1" ScaleY="1"/></Grid.RenderTransform>
        <Border x:Name="MainGlass" CornerRadius="23" IsHitTestVisible="False"/>
        <Border x:Name="GlassTintLayer" CornerRadius="23" Background="#33FFF8EE" IsHitTestVisible="False"/>
        <Border x:Name="GlassInner" CornerRadius="22" Margin="1.2" BorderThickness="1" BorderBrush="{StaticResource IridescentStroke}" IsHitTestVisible="False"/>
        <Grid>
          <Grid.RowDefinitions><RowDefinition Height="46"/><RowDefinition Height="Auto"/></Grid.RowDefinitions>
          <StackPanel Grid.Row="0" Orientation="Horizontal" VerticalAlignment="Center" HorizontalAlignment="Center" Margin="16,0,16,0">
            <Canvas Width="18" Height="16" Margin="0,0,8,0" VerticalAlignment="Center">
              <Border x:Name="PageIconOuter" Canvas.Left="1" Canvas.Top="1" Width="16" Height="13" CornerRadius="3.5" BorderBrush="#E61A1815" BorderThickness="1.55"/>
              <Border x:Name="PageIconLine" Canvas.Left="4.4" Canvas.Top="9.4" Width="5.2" Height="1.35" CornerRadius="0.65" Background="#E61A1815"/>
            </Canvas>
            <TextBlock x:Name="CompactText" Text="Skyline" FontFamily="Microsoft YaHei UI" FontSize="14" FontWeight="SemiBold" Foreground="#E61A1815" VerticalAlignment="Center" MaxWidth="320" TextTrimming="CharacterEllipsis" TextWrapping="NoWrap"/>
            <TextBlock x:Name="SyncGlyph" Text="&#x21BB;" FontFamily="Segoe UI Symbol" FontSize="17" FontWeight="SemiBold" Foreground="#E61A1815" Margin="9,0,0,0" VerticalAlignment="Center"/>
          </StackPanel>
          <StackPanel x:Name="DetailPanel" Grid.Row="1" Margin="18,0,18,13" Visibility="Collapsed">
            <StackPanel.RenderTransform><TranslateTransform x:Name="DetailShift" Y="6"/></StackPanel.RenderTransform>
            <TextBlock x:Name="SubText" Text="Skyline" FontFamily="Microsoft YaHei UI" FontSize="10.5" Foreground="#B33A352E" HorizontalAlignment="Center"/>
            <TextBlock x:Name="VoiceText" Text="" FontFamily="Microsoft YaHei UI" FontSize="13.5" FontWeight="SemiBold" Foreground="#F21A1815" HorizontalAlignment="Center" TextAlignment="Center" TextWrapping="Wrap" MaxWidth="500" Margin="0,5,0,0"/>
            <TextBlock x:Name="StepsText" Text="" FontFamily="Microsoft YaHei UI" FontSize="11" Foreground="#B33A352E" HorizontalAlignment="Center" TextAlignment="Center" TextWrapping="Wrap" MaxWidth="500" Margin="0,6,0,0"/>
          </StackPanel>
        </Grid>
      </Grid>
      <Grid x:Name="RightMain" Width="46" Height="46" Margin="10,0,0,0" Background="Transparent" Cursor="Hand" RenderTransformOrigin="0.5,0.5">
        <Border x:Name="RightMainGlass" CornerRadius="23" IsHitTestVisible="False"/>
        <Border x:Name="RightMainTint" CornerRadius="23" Background="#33FFF8EE" IsHitTestVisible="False"/>
        <Border x:Name="RightMainRim" CornerRadius="22" Margin="1.2" BorderThickness="1" BorderBrush="{StaticResource IridescentStroke}" IsHitTestVisible="False"/>
        <TextBlock x:Name="ApproveGlyph" Text="&#x2713;" FontFamily="Segoe UI Symbol" FontSize="18" FontWeight="SemiBold" Foreground="#E61A1815" VerticalAlignment="Center" HorizontalAlignment="Center" Margin="0,-1,0,0"/>
      </Grid>
    </StackPanel>
    <!-- live task-list island row -->
    <StackPanel x:Name="MiniRow" Orientation="Horizontal" HorizontalAlignment="Center" VerticalAlignment="Top" Margin="0,7,0,10" Visibility="Collapsed">
      <Grid x:Name="LeftMini" Width="46" Height="46" Margin="0,0,10,0" Background="Transparent" Cursor="Hand" RenderTransformOrigin="0.5,0.5">
        <Border x:Name="LeftMiniGlass" CornerRadius="23" IsHitTestVisible="False"/>
        <Border x:Name="LeftMiniTint" CornerRadius="23" Background="#33FFF8EE" IsHitTestVisible="False"/>
        <Border x:Name="LeftMiniRim" CornerRadius="22" Margin="1.2" BorderThickness="1" BorderBrush="{StaticResource IridescentStroke}" IsHitTestVisible="False"/>
        <Border x:Name="StopIcon" Width="11" Height="11" CornerRadius="2.5" Background="#E61A1815" VerticalAlignment="Center" HorizontalAlignment="Center"/>
      </Grid>
      <Grid x:Name="MiniCard" Width="300" Background="Transparent" ClipToBounds="True" RenderTransformOrigin="0.5,0.5">
        <Grid.RenderTransform><ScaleTransform x:Name="MiniScale" ScaleX="1" ScaleY="1"/></Grid.RenderTransform>
        <Border x:Name="MiniGlass" CornerRadius="24" IsHitTestVisible="False"/>
        <Border x:Name="MiniTint" CornerRadius="24" Background="#33FFF8EE" IsHitTestVisible="False"/>
        <Border x:Name="MiniInner" CornerRadius="23" Margin="1.2" BorderThickness="1" BorderBrush="{StaticResource IridescentStroke}" IsHitTestVisible="False"/>
        <StackPanel VerticalAlignment="Center" Margin="16,9,16,10">
          <Grid>
            <Grid.ColumnDefinitions><ColumnDefinition Width="Auto"/><ColumnDefinition Width="*"/><ColumnDefinition Width="Auto"/></Grid.ColumnDefinitions>
            <StackPanel Grid.Column="0" Orientation="Horizontal" VerticalAlignment="Center">
              <Ellipse x:Name="MiniDot" Width="7" Height="7" Fill="#1A1815" Margin="0,0,7,0" VerticalAlignment="Center"/>
              <TextBlock x:Name="MiniState" FontFamily="Microsoft YaHei UI" FontSize="13" FontWeight="SemiBold" Foreground="#F21A1815" VerticalAlignment="Center" TextTrimming="CharacterEllipsis" MaxWidth="520"/>
            </StackPanel>
            <TextBlock x:Name="MiniTime" Grid.Column="2" FontFamily="Consolas" FontSize="13" FontWeight="Bold" Foreground="#D91A1815" Margin="12,0,0,0" VerticalAlignment="Center"/>
          </Grid>
          <StackPanel x:Name="MiniTasks" Margin="5,6,0,1" Visibility="Collapsed"/>
          <TextBlock x:Name="MiniDetail" FontFamily="Microsoft YaHei UI" FontSize="12.5" Foreground="#CC1A1815" Margin="14,4,0,0" MaxWidth="560" HorizontalAlignment="Left" TextTrimming="CharacterEllipsis" TextWrapping="NoWrap" Visibility="Collapsed"/>
          <Grid x:Name="MiniFoot" Margin="5,5,0,0" Visibility="Collapsed">
            <Grid.ColumnDefinitions><ColumnDefinition Width="Auto"/><ColumnDefinition Width="*"/><ColumnDefinition Width="Auto"/></Grid.ColumnDefinitions>
            <TextBlock x:Name="MiniTitle" Grid.Column="0" FontFamily="Microsoft YaHei UI" FontSize="10.5" Foreground="#993A352E" MaxWidth="170" TextTrimming="CharacterEllipsis" TextWrapping="NoWrap" VerticalAlignment="Center"/>
            <TextBlock x:Name="MiniTask" Grid.Column="1" FontFamily="Microsoft YaHei UI" FontSize="10.5" Foreground="#B33A352E" Margin="8,0,6,0" TextTrimming="CharacterEllipsis" TextWrapping="NoWrap" VerticalAlignment="Center"/>
            <TextBlock x:Name="MiniMeta" Grid.Column="2" FontFamily="Microsoft YaHei UI" FontSize="10.5" Foreground="#8C605A50" TextTrimming="CharacterEllipsis" TextWrapping="NoWrap" VerticalAlignment="Center"/>
          </Grid>
        </StackPanel>
      </Grid>
      <Grid x:Name="RightMini" Width="46" Height="46" Margin="10,0,0,0" Background="Transparent" Cursor="Hand" RenderTransformOrigin="0.5,0.5">
        <Border x:Name="RightMiniGlass" CornerRadius="23" IsHitTestVisible="False"/>
        <Border x:Name="RightMiniTint" CornerRadius="23" Background="#33FFF8EE" IsHitTestVisible="False"/>
        <Border x:Name="RightMiniRim" CornerRadius="22" Margin="1.2" BorderThickness="1" BorderBrush="{StaticResource IridescentStroke}" IsHitTestVisible="False"/>
        <Grid Width="20" Height="18">
          <Border x:Name="MiniLeftIconBox" Width="17" Height="12" CornerRadius="3" BorderBrush="#E61A1815" BorderThickness="1.6" VerticalAlignment="Top" HorizontalAlignment="Center" Margin="0,1,0,0"/>
          <Border x:Name="MiniLeftIconStand" Width="9" Height="1.6" CornerRadius="0.8" Background="#E61A1815" VerticalAlignment="Bottom" HorizontalAlignment="Center" Margin="0,0,0,1"/>
        </Grid>
      </Grid>
    </StackPanel>
  </StackPanel>
</Window>
'@

$reader = New-Object System.Xml.XmlNodeReader ([xml]$xaml)
$win = [System.Windows.Markup.XamlReader]::Load($reader)
$win.Left = [Math]::Round(([System.Windows.SystemParameters]::PrimaryScreenWidth - $win.Width) / 2)
$win.Top = 8

$mainRow = $win.FindName('MainRow'); $miniRow = $win.FindName('MiniRow')
$main = $win.FindName('MainCard'); $mini = $win.FindName('MiniCard')
$leftMain = $win.FindName('LeftMain'); $rightMain = $win.FindName('RightMain'); $leftMini = $win.FindName('LeftMini'); $rightMini = $win.FindName('RightMini')
$mainGlass = $win.FindName('MainGlass'); $miniGlass = $win.FindName('MiniGlass')
$leftMainGlass = $win.FindName('LeftMainGlass'); $rightMainGlass = $win.FindName('RightMainGlass'); $leftMiniGlass = $win.FindName('LeftMiniGlass'); $rightMiniGlass = $win.FindName('RightMiniGlass')
$tintMain = $win.FindName('GlassTintLayer'); $tintMini = $win.FindName('MiniTint')
$leftMainTint = $win.FindName('LeftMainTint'); $rightMainTint = $win.FindName('RightMainTint'); $leftMiniTint = $win.FindName('LeftMiniTint'); $rightMiniTint = $win.FindName('RightMiniTint')
$glassInner = $win.FindName('GlassInner'); $miniInner = $win.FindName('MiniInner')
$leftMainRim = $win.FindName('LeftMainRim'); $rightMainRim = $win.FindName('RightMainRim'); $leftMiniRim = $win.FindName('LeftMiniRim'); $rightMiniRim = $win.FindName('RightMiniRim')
$compact = $win.FindName('CompactText'); $syncGlyph = $win.FindName('SyncGlyph')
$pageIconOuter = $win.FindName('PageIconOuter'); $pageIconLine = $win.FindName('PageIconLine')
$rejectGlyph = $win.FindName('RejectGlyph'); $approveGlyph = $win.FindName('ApproveGlyph')
$detail = $win.FindName('DetailPanel'); $subText = $win.FindName('SubText'); $voiceText = $win.FindName('VoiceText'); $stepsText = $win.FindName('StepsText')
$script:steps = @()
$miniDot = $win.FindName('MiniDot'); $miniState = $win.FindName('MiniState'); $miniTitle = $win.FindName('MiniTitle'); $miniTime = $win.FindName('MiniTime')
$miniDetail = $win.FindName('MiniDetail'); $miniTasks = $win.FindName('MiniTasks'); $miniFoot = $win.FindName('MiniFoot'); $miniTask = $win.FindName('MiniTask'); $miniMeta = $win.FindName('MiniMeta')
$stopIcon = $win.FindName('StopIcon'); $miniLeftIconBox = $win.FindName('MiniLeftIconBox'); $miniLeftIconStand = $win.FindName('MiniLeftIconStand')
$mainScale = $win.FindName('MainScale'); $miniScale = $win.FindName('MiniScale'); $detailShift = $win.FindName('DetailShift')
$brushDarkFill = $win.FindResource('DarkFill'); $brushDarkStroke = $win.FindResource('DarkStroke')
$brushIridescent = $win.FindResource('IridescentStroke')
$brushFallbackFill = New-Object System.Windows.Media.SolidColorBrush ([System.Windows.Media.Color]::FromArgb(214, 250, 246, 238))

$script:glassMap = @{ main = $mainGlass; mini = $miniGlass; lm = $leftMainGlass; rm = $rightMainGlass; lmi = $leftMiniGlass; rmi = $rightMiniGlass }
$script:glassKeys = @('main', 'mini', 'lm', 'rm', 'lmi', 'rmi')
$script:tintLayers = @($tintMain, $tintMini, $leftMainTint, $rightMainTint, $leftMiniTint, $rightMiniTint)
$script:rimLayers = @($glassInner, $miniInner, $leftMainRim, $rightMainRim, $leftMiniRim, $rightMiniRim)
$script:sideLMain = @{ host = $leftMain; glass = $leftMainGlass; tint = $leftMainTint; rim = $leftMainRim }
$script:sideRMain = @{ host = $rightMain; glass = $rightMainGlass; tint = $rightMainTint; rim = $rightMainRim }
$script:sideLMini = @{ host = $leftMini; glass = $leftMiniGlass; tint = $leftMiniTint; rim = $leftMiniRim }
$script:sideRMini = @{ host = $rightMini; glass = $rightMiniGlass; tint = $rightMiniTint; rim = $rightMiniRim }

$script:glassOn = $true; $script:soundOn = $true; $script:transparency = 60
$script:frostAlpha = 0.40
$script:darkBackdrop = $false; $script:lumaValid = $false; $script:lumaVotes = 0
$script:capture = $null; $script:brushes = @{}; $script:fx = @{}; $script:rectState = @{}; $script:fxState = @{}
$script:capX = 0; $script:capY = 0; $script:capW = 0; $script:capH = 0; $script:capSx = 1.0; $script:capSy = 1.0
$script:frozen = $false; $script:capturePaused = $true
$script:glassLog = $env:SKYLINE_GLASS_LOG
$script:lastMiniState = ''; $script:lastMiniDetail = ''; $script:miniTaskItems = @(); $script:miniTaskTexts = @()
$script:inkPrimary = $null; $script:inkDone = '#993A352E'; $script:inkActive = '#F21A1815'; $script:inkQueued = '#99605A50'; $script:inkDoneGlyph = '#733F8F62'; $script:inkError = '#D9483F'
$script:curMiniW = 300.0; $script:targetMiniW = 300.0; $script:velMiniW = 0.0; $script:curRad = 23.0
$script:chimeStream = $null; $script:chime = $null; $script:hwnd = [IntPtr]::Zero
try {
  $script:chimeStream = New-Object System.IO.MemoryStream (,[SkyChime]::Wav())
  $script:chime = New-Object System.Media.SoundPlayer ($script:chimeStream)
  try { $script:chime.Load() } catch { }
} catch { }
function Play-Chime {
  if (-not $script:soundOn -or $null -eq $script:chime) { return }
  try { $script:chime.Stop(); $script:chime.Play() } catch { }
}
function ColorBrush([string]$hex) {
  return New-Object System.Windows.Media.SolidColorBrush ([System.Windows.Media.ColorConverter]::ConvertFromString($hex))
}
function State-Color([string]$state) {
  if ($script:darkBackdrop -and $script:glassOn) {
    $colors = @{ thinking = '#7FB8FF'; streaming = '#7FB8FF'; tools = '#B8A0FF'; waiting = '#FFC46B'; compacting = '#7FD8F0'; retrying = '#FFC46B'; completed = '#6FE0A0'; error = '#FF8A80'; paused = '#BBBBBB' }
    $fallback = '#BBBBBB'
  } else {
    $colors = @{ thinking = '#4A90D9'; streaming = '#4A90D9'; tools = '#8E6BD8'; waiting = '#D98A1F'; compacting = '#3FA7C9'; retrying = '#D98A1F'; completed = '#2E9E5B'; error = '#D9483F'; paused = '#777777' }
    $fallback = '#777777'
  }
  $col = $colors[$state]; if ($null -eq $col) { $col = $fallback }
  return $col
}
function Render-MiniTasks {
  if ($null -eq $miniTasks) { return }
  $miniTasks.Children.Clear()
  $tasks = @($script:miniTaskItems)
  if ($tasks.Count -gt 0) {
    $activeCol = State-Color $script:lastMiniState
    $cDone = $script:inkDone; $cActive = $script:inkActive; $cQueued = $script:inkQueued; $cGlyphDone = $script:inkDoneGlyph; $cErr = $script:inkError
    foreach ($t in $tasks) {
      $st = [string]$t.state
      $tt = [string]$t.text
      $row = New-Object System.Windows.Controls.StackPanel
      $row.Orientation = [System.Windows.Controls.Orientation]::Horizontal
      $row.Margin = New-Object System.Windows.Thickness -ArgumentList 0, 1, 0, 1
      $glyph = New-Object System.Windows.Controls.TextBlock
      $glyph.FontFamily = New-Object System.Windows.Media.FontFamily 'Segoe UI Symbol'
      $glyph.Width = 17; $glyph.VerticalAlignment = 'Center'
      if ($st -eq 'done') { $glyph.Text = [char]0x2713; $glyph.FontSize = 11; $glyph.Foreground = ColorBrush $cGlyphDone }
      elseif ($st -eq 'error') { $glyph.Text = [char]0x2715; $glyph.FontSize = 10.5; $glyph.Foreground = ColorBrush $cErr }
      elseif ($st -eq 'active') { $glyph.Text = [char]0x25CF; $glyph.FontSize = 8; $glyph.Foreground = ColorBrush $activeCol }
      else { $glyph.Text = [char]0x25CB; $glyph.FontSize = 9; $glyph.Foreground = ColorBrush $cQueued }
      $txt = New-Object System.Windows.Controls.TextBlock
      $txt.Text = $tt; $txt.FontFamily = New-Object System.Windows.Media.FontFamily 'Microsoft YaHei UI'
      $txt.FontSize = 12; $txt.TextTrimming = [System.Windows.TextTrimming]::CharacterEllipsis; $txt.TextWrapping = [System.Windows.TextWrapping]::NoWrap
      if ($st -eq 'done') { $txt.Foreground = ColorBrush $cDone; $txt.FontWeight = [System.Windows.FontWeights]::Normal }
      elseif ($st -eq 'active') { $txt.Foreground = ColorBrush $cActive; $txt.FontWeight = [System.Windows.FontWeights]::SemiBold }
      elseif ($st -eq 'error') { $txt.Foreground = ColorBrush $cErr; $txt.FontWeight = [System.Windows.FontWeights]::SemiBold }
      else { $txt.Foreground = ColorBrush $cQueued; $txt.FontWeight = [System.Windows.FontWeights]::Normal }
      [void]$row.Children.Add($glyph); [void]$row.Children.Add($txt)
      [void]$miniTasks.Children.Add($row)
    }
    $miniTasks.Visibility = 'Visible'; $miniDetail.Visibility = 'Collapsed'
  } else {
    $miniTasks.Visibility = 'Collapsed'
    if ($script:lastMiniDetail.Length -gt 0) { $miniDetail.Text = $script:lastMiniDetail; $miniDetail.Visibility = 'Visible' } else { $miniDetail.Text = ''; $miniDetail.Visibility = 'Collapsed' }
  }
}
function Set-Ink([bool]$light) {
  if ($light) {
    $primary = ColorBrush '#E61A1815'; $secondary = ColorBrush '#B33A352E'; $tertiary = ColorBrush '#99605A50'; $icon = ColorBrush '#E61A1815'
    $script:inkDone = '#993A352E'; $script:inkActive = '#F21A1815'; $script:inkQueued = '#99605A50'; $script:inkDoneGlyph = '#733F8F62'; $script:inkError = '#D9483F'
  } else {
    $primary = ColorBrush '#F7FFFFFF'; $secondary = ColorBrush '#EBFFFFFF'; $tertiary = ColorBrush '#C4FFFFFF'; $icon = ColorBrush '#F7FFFFFF'
    $script:inkDone = '#B8FFFFFF'; $script:inkActive = '#FFFFFFFF'; $script:inkQueued = '#99FFFFFF'; $script:inkDoneGlyph = '#99A7E8B0'; $script:inkError = '#FFFF8A80'
  }
  $script:inkPrimary = $primary
  foreach ($el in @($compact, $syncGlyph, $voiceText, $miniState, $miniTime, $rejectGlyph, $approveGlyph)) { $el.Foreground = $primary }
  foreach ($el in @($subText, $stepsText, $miniDetail, $miniTask)) { $el.Foreground = $secondary }
  foreach ($el in @($miniTitle, $miniMeta)) { $el.Foreground = $tertiary }
  foreach ($el in @($pageIconOuter, $miniLeftIconBox)) { $el.BorderBrush = $icon }
  foreach ($el in @($pageIconLine, $miniLeftIconStand, $stopIcon)) { $el.Background = $icon }
  try { if ($null -ne $miniDot -and $script:lastMiniState.Length -gt 0) { $miniDot.Fill = ColorBrush (State-Color $script:lastMiniState) } } catch { }
  Render-MiniTasks
}
function Apply-Tint {
  if (-not $script:glassOn) { return }
  $t = [Math]::Max(0.0, [Math]::Min(100.0, [double]$script:transparency))
  $k = 1.0 - ($t / 100.0)
  if ($script:darkBackdrop) {
    $a = [Math]::Min(0.62, 0.16 + 0.14 * $k)
    $c = [System.Windows.Media.Color]::FromArgb([byte][Math]::Round($a * 255.0), 255, 248, 238)
  } else {
    $a = [Math]::Min(0.45, 0.06 + 0.14 * $k)
    $c = [System.Windows.Media.Color]::FromArgb([byte][Math]::Round($a * 255.0), 255, 250, 243)
  }
  $b = New-Object System.Windows.Media.SolidColorBrush $c
  foreach ($el in $script:tintLayers) { $el.Background = $b }
}
function Init-Capture {
  if ($null -ne $script:capture) { return }
  if ($script:hwnd -eq [IntPtr]::Zero) { return }
  try {
    $hsrc = [System.Windows.Interop.HwndSource]::FromHwnd($script:hwnd)
    if ($null -eq $hsrc -or $null -eq $hsrc.CompositionTarget) { return }
    $mat = $hsrc.CompositionTarget.TransformToDevice
    $sx = [double]$mat.M11; $sy = [double]$mat.M22
    if ($sx -le 0.1 -or $sy -le 0.1) { return }
    $shaderPath = Join-Path $PSScriptRoot 'GlassyEffect.ps'
    if (-not (Test-Path -LiteralPath $shaderPath)) { return }
    $script:capSx = $sx; $script:capSy = $sy
    $script:capX = [int][Math]::Round($win.Left * $sx)
    $script:capY = [int][Math]::Round($win.Top * $sy)
    $script:capW = [Math]::Max(64, [int][Math]::Round(820.0 * $sx))
    $script:capH = [Math]::Max(64, [int][Math]::Round(380.0 * $sy))
    $script:capture = New-Object SkyGlass.GlassCapture -ArgumentList @($script:capW, $script:capH, 10, $script:capX, $script:capY, 65)
    if ($script:glassLog) { try { $script:capture.LogPath = $script:glassLog } catch { } }
    $script:capture.Start()
    [void]$script:capture.Publish()
    $script:capturePaused = $true
    foreach ($k in $script:glassKeys) {
      $el = $script:glassMap[$k]
      $b = New-Object System.Windows.Media.ImageBrush ($script:capture.Bitmap)
      $b.Stretch = [System.Windows.Media.Stretch]::Fill
      $b.ViewboxUnits = [System.Windows.Media.BrushMappingMode]::Absolute
      $b.Viewbox = New-Object System.Windows.Rect -ArgumentList 0, 0, 1, 1
      $script:brushes[$k] = $b
      $f = New-Object SkyGlass.GlassEffect -ArgumentList $shaderPath
      $script:fx[$k] = $f
    }
    $script:rectState = @{}; $script:fxState = @{}
  } catch {
    $script:capture = $null; $script:brushes = @{}; $script:fx = @{}
  }
}
function Kick-Capture {
  if ($null -eq $script:capture -or $script:frozen -or -not $script:glassOn) { return }
  try {
    if ($script:capturePaused) { $script:capture.SetPaused($false); $script:capturePaused = $false }
    $script:capture.RequestFrame()
  } catch { }
}
function Pause-Capture {
  if ($null -eq $script:capture) { return }
  try { if (-not $script:capturePaused) { $script:capture.SetPaused($true); $script:capturePaused = $true } } catch { }
}
function Update-Capture {
  if ($null -eq $script:capture -or $script:frozen -or -not $script:glassOn) { return }
  $luma = -1.0
  try { $luma = [double]$script:capture.Publish() } catch { return }
  if ($luma -lt 0.0) { return }
  if (-not $script:lumaValid) {
    $script:lumaValid = $true
    $script:darkBackdrop = ($luma -lt 0.42)
    $script:lumaVotes = 0
    Set-Ink (-not $script:darkBackdrop); Apply-Tint
    return
  }
  $want = $script:darkBackdrop
  if ($luma -lt 0.34) { $want = $true } elseif ($luma -gt 0.50) { $want = $false }
  if ($want -ne $script:darkBackdrop) {
    $script:lumaVotes = $script:lumaVotes + 1
    if ($script:lumaVotes -ge 2) {
      $script:darkBackdrop = $want; $script:lumaVotes = 0
      Set-Ink (-not $script:darkBackdrop); Apply-Tint
    }
  } else { $script:lumaVotes = 0 }
}
function Update-GlassFx([string]$key, [double]$w, [double]$h, [double]$rad) {
  $f = $script:fx[$key]; if ($null -eq $f) { return }
  $st = "$([Math]::Round($w,1)),$([Math]::Round($h,1)),$([Math]::Round($rad,1)),$([Math]::Round($script:frostAlpha,3))"
  if ($script:fxState[$key] -eq $st) { return }
  $script:fxState[$key] = $st
  $bezel = [Math]::Max(6.0, [Math]::Min(12.0, [Math]::Min($w, $h) * 0.27))
  $f.TextureSize = New-Object System.Windows.Point -ArgumentList $w, $h
  $f.GlassCenter = New-Object System.Windows.Point -ArgumentList ($w / 2.0), ($h / 2.0)
  $f.GlassSize = New-Object System.Windows.Point -ArgumentList $w, $h
  $f.CornerRadius = [float]$rad
  $f.BezelWidth = [float]$bezel
  $f.GlassThickness = [float]($bezel * 1.75)
  $f.RefractiveIndex = [float]1.5
  $f.FrostAlpha = [float]$script:frostAlpha
  $f.EdgeHighlight = [float]0.6
  $f.EdgeDarkness = [float]0.15
}
function Update-GlassRect([string]$key, $el) {
  $b = $script:brushes[$key]; if ($null -eq $b) { return }
  $w = [double]$el.ActualWidth; $h = [double]$el.ActualHeight
  if ($w -lt 1.0 -or $h -lt 1.0) { return }
  try { $p = $el.TransformToAncestor($win).Transform((New-Object System.Windows.Point -ArgumentList 0, 0)) } catch { return }
  $sx = $script:capSx; $sy = $script:capSy
  $rx = [Math]::Round($p.X * $sx, 1); $ry = [Math]::Round($p.Y * $sy, 1); $rw = [Math]::Round($w * $sx, 1); $rh = [Math]::Round($h * $sy, 1)
  $rk = "$rx,$ry,$rw,$rh"
  if ($script:rectState[$key] -eq $rk) { return }
  $script:rectState[$key] = $rk
  $b.Viewbox = New-Object System.Windows.Rect -ArgumentList $rx, $ry, $rw, $rh
}
function Update-GlassAll {
  if (-not $script:glassOn -or $null -eq $script:capture) { return }
  if ($mainRow.Visibility -eq 'Visible') {
    $w = [double]$main.ActualWidth; $h = [double]$main.ActualHeight
    if ($w -gt 1.0 -and $h -gt 1.0) {
      $rad = [Math]::Max(21.0, [Math]::Min(28.0, $h / 2.0))
      Update-GlassRect 'main' $mainGlass
      Update-GlassFx 'main' $w $h $rad
      if ($leftMain.Visibility -eq 'Visible') { Update-GlassRect 'lm' $leftMainGlass; $sw = [double]$leftMain.ActualWidth; if ($sw -gt 1.0) { Update-GlassFx 'lm' $sw ([double]$leftMain.ActualHeight) ($sw / 2.0) } }
      if ($rightMain.Visibility -eq 'Visible') { Update-GlassRect 'rm' $rightMainGlass; $sw = [double]$rightMain.ActualWidth; if ($sw -gt 1.0) { Update-GlassFx 'rm' $sw ([double]$rightMain.ActualHeight) ($sw / 2.0) } }
    }
  }
  if ($miniRow.Visibility -eq 'Visible') {
    $w = [double]$mini.ActualWidth; $h = [double]$mini.ActualHeight
    if ($w -gt 1.0 -and $h -gt 1.0) {
      Update-GlassRect 'mini' $miniGlass
      Update-GlassFx 'mini' $w $h 24.0
      if ($leftMini.Visibility -eq 'Visible') { Update-GlassRect 'lmi' $leftMiniGlass; $sw = [double]$leftMini.ActualWidth; if ($sw -gt 1.0) { Update-GlassFx 'lmi' $sw ([double]$leftMini.ActualHeight) ($sw / 2.0) } }
      if ($rightMini.Visibility -eq 'Visible') { Update-GlassRect 'rmi' $rightMiniGlass; $sw = [double]$rightMini.ActualWidth; if ($sw -gt 1.0) { Update-GlassFx 'rmi' $sw ([double]$rightMini.ActualHeight) ($sw / 2.0) } }
    }
  }
}
function Apply-IslandStyle {
  if ($script:glassOn) {
    foreach ($k in $script:glassKeys) {
      $el = $script:glassMap[$k]
      if ($null -ne $script:capture -and $script:fx.ContainsKey($k)) { $el.Effect = $script:fx[$k]; $el.Background = $script:brushes[$k] }
      else { $el.Effect = $null; $el.Background = $brushFallbackFill }
    }
    foreach ($el in $script:tintLayers) { $el.Visibility = 'Visible' }
    foreach ($el in $script:rimLayers) { $el.Visibility = 'Visible'; $el.BorderBrush = $brushIridescent }
    Apply-Tint
    Set-Ink (-not $script:darkBackdrop)
  } else {
    foreach ($k in $script:glassKeys) { $el = $script:glassMap[$k]; $el.Effect = $null; $el.Background = $brushDarkFill }
    foreach ($el in $script:tintLayers) { $el.Visibility = 'Collapsed' }
    foreach ($el in $script:rimLayers) { $el.Visibility = 'Collapsed' }
    Set-Ink $false
  }
  $script:rectState = @{}; $script:fxState = @{}
}
function Fade-In($element, [double]$from = 0.0, [int]$ms = 170) {
  try {
    $element.Opacity = $from
    $anim = New-Object System.Windows.Media.Animation.DoubleAnimation ([double]$from), 1.0, ([TimeSpan]::FromMilliseconds($ms))
    $ease = New-Object System.Windows.Media.Animation.CubicEase
    $ease.EasingMode = [System.Windows.Media.Animation.EasingMode]::EaseOut
    $anim.EasingFunction = $ease
    $element.BeginAnimation([System.Windows.UIElement]::OpacityProperty, $anim)
  } catch { }
}
function Pop-In($element, $scale) {
  try {
    Fade-In $element 0.0 180
    if ($null -ne $scale) {
      $ease = New-Object System.Windows.Media.Animation.CubicEase
      $ease.EasingMode = [System.Windows.Media.Animation.EasingMode]::EaseOut
      $ax = New-Object System.Windows.Media.Animation.DoubleAnimation 0.94, 1.0, ([TimeSpan]::FromMilliseconds(260))
      $ay = New-Object System.Windows.Media.Animation.DoubleAnimation 0.94, 1.0, ([TimeSpan]::FromMilliseconds(260))
      $ax.EasingFunction = $ease; $ay.EasingFunction = $ease
      $scale.BeginAnimation([System.Windows.Media.ScaleTransform]::ScaleXProperty, $ax)
      $scale.BeginAnimation([System.Windows.Media.ScaleTransform]::ScaleYProperty, $ay)
    }
  } catch { }
}
function Text-Px([string]$s, [double]$size) {
  if ([string]::IsNullOrEmpty($s)) { return 0.0 }
  $w = 0.0
  foreach ($ch in $s.ToCharArray()) {
    $code = [int]$ch
    if ($code -eq 10 -or $code -eq 13) { continue }
    if ($code -ge 0x2E80) { $w += $size * 1.02 }
    elseif ($code -eq 32) { $w += $size * 0.34 }
    elseif ($code -lt 128) {
      $c = [string]$ch
      if ("ilI.,:;|!'".IndexOf($c) -ge 0) { $w += $size * 0.31 }
      elseif ("mwMW@".IndexOf($c) -ge 0) { $w += $size * 0.86 }
      elseif ($code -ge 65 -and $code -le 90) { $w += $size * 0.68 }
      else { $w += $size * 0.58 }
    } else { $w += $size * 0.64 }
  }
  return $w
}
function Compact-Width([string]$s) {
  $w = 32.0 + 26.0 + 26.0 + (Text-Px $s 14.0) + 14.0
  if ($w -lt 154.0) { $w = 154.0 }
  if ($w -gt 360.0) { $w = 360.0 }
  return [double][Math]::Round($w)
}
function Expanded-Target([string]$sub, [string]$voice, [string]$steps) {
  $maxW = 500.0; $minW = 210.0; $pad = 36.0; $maxContent = 446.0
  $wSub = Text-Px $sub 10.5
  $wVoice = Text-Px $voice 13.5
  $wSteps = Text-Px $steps 11.0
  $rowContent = 26.0 + 26.0 + (Text-Px $compact.Text 14.0) + 14.0
  $content = [Math]::Max($rowContent, [Math]::Max($wSub, [Math]::Max($wVoice, $wSteps)))
  if ($content -lt 170.0) { $content = 170.0 }
  if ($content -gt $maxContent) { $content = $maxContent }
  $w = [Math]::Round($content + $pad)
  if ($w -lt $minW) { $w = $minW }
  if ($w -gt $maxW) { $w = $maxW }
  $voiceLines = 0
  if ($voice.Length -gt 0) { $voiceLines = [Math]::Max(1, [int][Math]::Ceiling($wVoice / $content)) }
  $stepsLines = 0
  if ($steps.Length -gt 0) { $stepsLines = [Math]::Max(1, [int][Math]::Ceiling($wSteps / $content)) }
  $h = 46.0 + 15.0 + 5.0 + ($voiceLines * 21.0) + $(if ($steps.Length -gt 0) { 6.0 + ($stepsLines * 17.0) } else { 0.0 }) + 13.0
  if ($h -lt 110.0) { $h = 110.0 }
  if ($h -gt 224.0) { $h = 224.0 }
  return @{ W = [double]$w; H = [double][Math]::Round($h) }
}
function Update-ExpandedTarget {
  $sz = Expanded-Target $subText.Text $voiceText.Text $stepsText.Text
  $script:targetW = $sz.W; $script:targetH = $sz.H; $script:mainOpacity = 1.0
}
function Mini-Width([string]$text, [string]$timeStr, [string]$detail, [string]$title, [string]$task, [string]$meta, $taskTexts) {
  $row1 = 14.0 + (Text-Px $text 13.0) + 12.0 + (Text-Px $timeStr 13.0)
  $row2 = 13.0 + (Text-Px $detail 12.5)
  $row3 = 13.0 + (Text-Px $title 10.5) + $(if ($task.Length -gt 0) { 8.0 + (Text-Px $task 10.5) } else { 0.0 }) + $(if ($meta.Length -gt 0) { 6.0 + (Text-Px $meta 10.5) } else { 0.0 })
  $rowTasks = 0.0
  if ($null -ne $taskTexts -and $taskTexts.Count -gt 0) {
    foreach ($tt in $taskTexts) { $cw = 23.0 + (Text-Px $tt 12.0); if ($cw -gt $rowTasks) { $rowTasks = $cw } }
  }
  $content = [Math]::Max($row1, [Math]::Max($row2, [Math]::Max($row3, $rowTasks)))
  $w = [Math]::Round($content + 32.0 + 22.0)
  if ($w -lt 226.0) { $w = 226.0 }
  if ($w -gt 600.0) { $w = 600.0 }
  return [double]$w
}
function Set-SideTarget([string]$which, [bool]$show) {
  if ($which -eq 'main') { $script:sideMainTarget = if ($show) { 46.0 } else { 0.0 } }
  else { $script:sideMiniTarget = if ($show) { 46.0 } else { 0.0 } }
}
function Update-SidePair($left, $right, [double]$cur, [double]$target) {
  $lh = $left.host; $rh = $right.host
  if ($target -le 0.05 -and $cur -lt 0.9) { $lh.Visibility = 'Collapsed'; $rh.Visibility = 'Collapsed'; return }
  if ($lh.Visibility -ne 'Visible') { $lh.Visibility = 'Visible'; $rh.Visibility = 'Visible' }
  $ratio = [Math]::Max(0.0, [Math]::Min(1.0, $cur / 46.0))
  $sz = [Math]::Max(0.8, $cur)
  $rad = [Math]::Max(0.4, $sz / 2.0)
  $cr = New-Object System.Windows.CornerRadius -ArgumentList $rad
  $cr2 = New-Object System.Windows.CornerRadius -ArgumentList ([Math]::Max(0.4, $rad - 1.2))
  foreach ($p in @($left, $right)) {
    $h = $p.host
    $h.Width = $sz; $h.Height = $sz; $h.Opacity = $ratio
    $p.glass.CornerRadius = $cr; $p.tint.CornerRadius = $cr; $p.rim.CornerRadius = $cr2
  }
  $gap = 10.0 * $ratio
  $topGap = [Math]::Max(0.0, (46.0 - $sz) / 2.0)
  $lh.Margin = New-Object System.Windows.Thickness -ArgumentList 0, $topGap, $gap, 0
  $rh.Margin = New-Object System.Windows.Thickness -ArgumentList $gap, $topGap, 0, 0
}

$script:client = $null; $script:stream = $null; $script:rx = ''
if ($Port -gt 0) {
  for ($i = 0; $i -lt 60; $i++) {
    try { $c = New-Object System.Net.Sockets.TcpClient; $c.Connect('127.0.0.1', $Port); $script:client = $c; $script:stream = $c.GetStream(); break } catch { Start-Sleep -Milliseconds 120 }
  }
}
function Send-Line([string]$text) {
  if ($null -eq $script:stream) { return }
  try { $b = [Text.Encoding]::UTF8.GetBytes($text + "`n"); $script:stream.Write($b, 0, $b.Length); $script:stream.Flush() } catch { }
}
if ($script:token.Length -gt 0) { Send-Line ('{"type":"auth","token":"' + $script:token + '"}') }
function Show-Main([string]$src, [string]$phrase, [bool]$playChime = $false) {
  if ($src -ne 'voice' -and $src -ne 'test') { $src = 'hotkey' }
  $script:source = $src
  $lbl = if ($src -eq 'voice') { $T_VSRC } elseif ($src -eq 'test') { $T_TSRC } else { $T_HSRC }
  $script:sub = $lbl
  if ($phrase.Length -gt 0 -and $phrase -ne 'test') { $script:sub += ' ' + $T_DOT + ' ' + [char]0x201C + $phrase + [char]0x201D }
  $script:voiceActive = $false; $script:lastText = ''
  $compact.Text = $T_HERE; $detail.Visibility = 'Collapsed'
  $script:steps = @(); $stepsText.Text = ''; $voiceText.Text = ''
  $mainRow.Visibility = 'Visible'; $main.Visibility = 'Visible'
  Kick-Capture
  $compactW = Compact-Width $compact.Text
  $script:targetW = $compactW; $script:targetH = 46.0
  $script:curW = [Math]::Max(120.0, $compactW - 20.0); $script:velW = 0.0
  $script:curH = 40.0; $script:velH = 0.0
  $script:curScale = 0.90; $script:velScale = 0.0; $script:mainOpacity = 0.0
  $script:detailY = 5.0; $script:detailTargetY = 0.0
  $main.Width = $script:curW; $main.Height = $script:curH; $main.Opacity = 0.0
  $mainScale.ScaleX = 0.90; $mainScale.ScaleY = 0.90; $detailShift.Y = 5.0
  $script:sideMain = 0.0; $script:sideMainTarget = 0.0; $script:sideMainVel = 0.0
  $leftMain.Visibility = 'Collapsed'; $rightMain.Visibility = 'Collapsed'
  $script:rectState = @{}; $script:fxState = @{}
  $script:hideAt = $script:ticks + [int](5200 / 70)
  $win.Topmost = $false; $win.Topmost = $true
  if ($playChime) { Play-Chime }
}
function Hide-Main {
  $mainRow.Visibility = 'Collapsed'; $main.Visibility = 'Collapsed'; $detail.Visibility = 'Collapsed'; $script:voiceActive = $false
  $script:detailTargetY = 0.0
  Set-SideTarget 'main' $false
}
function Clear-Approval {
  $script:approvalActive = $false
  try { if ($script:hwnd -ne [IntPtr]::Zero) { [void][SkyHotkey]::UnregisterHotKey($script:hwnd, 1); [void][SkyHotkey]::UnregisterHotKey($script:hwnd, 2) } } catch { }
}
function Show-Approval([string]$tool, [string]$desc) {
  $script:approvalActive = $true; $script:voiceActive = $false
  $compact.Text = $T_APPROVE
  if ($mainRow.Visibility -ne 'Visible') {
    $compactW = Compact-Width $compact.Text
    $script:curW = $compactW; $script:curH = 40.0; $script:curScale = 0.90; $script:mainOpacity = 0.0
    $script:velW = 0.0; $script:velH = 0.0; $script:velScale = 0.0
    $main.Width = $script:curW; $main.Height = 40.0; $main.Opacity = 0.0
    $mainScale.ScaleX = 0.90; $mainScale.ScaleY = 0.90
    $mainRow.Visibility = 'Visible'; $main.Visibility = 'Visible'
    Kick-Capture
  }
  $detail.Visibility = 'Visible'
  $script:detailY = 6.0; $detailTargetY = 0.0; $detailShift.Y = 6.0
  $subText.Text = $T_APPROVE + ' ' + $T_DOT + ' ' + $tool
  $voiceText.Text = $desc
  $stepsText.Text = $T_KEYS
  Update-ExpandedTarget
  Set-SideTarget 'main' $true
  $script:hideAt = $script:ticks + 1000000
  Fade-In $detail 0.0 150; Fade-In $voiceText 0.78 150
  $win.Topmost = $false; $win.Topmost = $true
  try {
    if ($script:hwnd -ne [IntPtr]::Zero) {
      [void][SkyHotkey]::RegisterHotKey($script:hwnd, 1, 0, 0x20)
      [void][SkyHotkey]::RegisterHotKey($script:hwnd, 2, 0, 0x47)
    }
  } catch { }
}
function Update-Voice([string]$mode, [string]$text) {
  if ($text.Length -gt 0) { $script:lastText = $text }
  $t = $script:lastText
  if ($mainRow.Visibility -ne 'Visible') { Show-Main 'voice' '' $false }
  $subText.Text = $script:sub + ' ' + $T_DOT + ' ' + $T_HERE
  $wasVisible = ($detail.Visibility -eq 'Visible')
  $detail.Visibility = 'Visible'
  if (-not $wasVisible) {
    $script:detailY = 6.0; $detailShift.Y = 6.0; $script:detailTargetY = 0.0
    Fade-In $detail 0.0 150
  } else { $script:detailTargetY = 0.0 }
  if ($mode -eq 'final') {
    $script:voiceActive = $false
    $compact.Text = $T_HERE
    $voiceText.Text = $T_SENT + $t
    $script:hideAt = $script:ticks + [int](5200 / 70)
  } else {
    $script:voiceActive = $true
    $compact.Text = $T_LISTEN
    if ($t.Length -gt 0) { $voiceText.Text = $t } else { $voiceText.Text = $T_LISTEN + [string][char]0x2026 }
    $script:hideAt = $script:ticks + [int](16000 / 70)
  }
  Update-ExpandedTarget
  Set-SideTarget 'main' $false
  Fade-In $voiceText 0.80 140
}
function Update-Steps([string[]]$items) {
  $script:steps = @($items | Where-Object { $_ -ne $null -and $_ -ne '' })
  $stepsText.Text = ($script:steps -join '  ' + [string][char]0x2192 + '  ')
  if ($detail.Visibility -eq 'Visible' -and $mainRow.Visibility -eq 'Visible') { Update-ExpandedTarget }
}
function Update-Mini([string]$state, [string]$text, [string]$title, [string]$elapsedMs, [string]$detailText, [string]$taskText, [string]$metaText, [string]$tasksJson) {
  $wasVisible = ($miniRow.Visibility -eq 'Visible')
  $stateChanged = ($script:lastMiniState -ne $state)
  $script:lastMiniState = $state
  $miniDot.Fill = ColorBrush (State-Color $state)
  $miniState.Text = $text; $miniState.Foreground = $script:inkPrimary
  $tasks = @()
  if (-not [string]::IsNullOrEmpty($tasksJson)) { try { $parsed = $tasksJson | ConvertFrom-Json; if ($null -ne $parsed) { $tasks = @($parsed) } } catch { $tasks = @() } }
  $taskTexts = @()
  $items = @()
  foreach ($t in $tasks) {
    $tt = [string]$t.text
    if ($tt.Length -gt 56) { $tt = $tt.Substring(0, 56) + [string][char]0x2026 }
    $taskTexts += $tt
    $items += @{ state = [string]$t.state; text = $tt }
  }
  $script:miniTaskItems = $items; $script:miniTaskTexts = $taskTexts; $script:lastMiniDetail = $detailText
  Render-MiniTasks
  $miniTitle.Text = $title; $miniTask.Text = $taskText; $miniMeta.Text = $metaText
  if ($title.Length -gt 0 -or $taskText.Length -gt 0 -or $metaText.Length -gt 0) { $miniFoot.Visibility = 'Visible' } else { $miniFoot.Visibility = 'Collapsed' }
  $ms = 0L
  $timeStr = ''
  if ([long]::TryParse($elapsedMs, [ref]$ms) -and $ms -ge 0) {
    $s = [int]($ms / 1000); $mm = [int]($s / 60); $ss = $s % 60
    if ($mm -ge 60) { $timeStr = ('{0}:{1:D2}:{2:D2}' -f [int]($mm / 60), ($mm % 60), $ss) } else { $timeStr = ('{0}:{1:D2}' -f $mm, $ss) }
  }
  $miniTime.Text = $timeStr
  $newW = Mini-Width $text $timeStr $detailText $title $taskText $metaText $taskTexts
  $script:targetMiniW = $newW
  $activeStates = @('thinking', 'streaming', 'tools', 'waiting', 'compacting', 'retrying')
  Set-SideTarget 'mini' ($activeStates -contains $state)
  if (-not $wasVisible) {
    $script:curMiniW = [Math]::Max(170.0, $newW - 38.0); $script:velMiniW = 0.0
    $mini.Width = $script:curMiniW
    $miniScale.ScaleX = 0.94; $miniScale.ScaleY = 0.94
    $miniRow.Visibility = 'Visible'; $mini.Visibility = 'Visible'
    $script:sideMini = 0.0; $script:sideMiniTarget = if ($activeStates -contains $state) { 46.0 } else { 0.0 }; $script:sideMiniVel = 0.0
    if ($activeStates -contains $state) { $leftMini.Visibility = 'Visible'; $rightMini.Visibility = 'Visible' } else { $leftMini.Visibility = 'Collapsed'; $rightMini.Visibility = 'Collapsed' }
    $script:rectState = @{}; $script:fxState = @{}
    Kick-Capture
    Pop-In $mini $miniScale
  } elseif ($stateChanged) {
    if ($miniDetail.Visibility -eq 'Visible') { Fade-In $miniDetail 0.72 220 }
    Fade-In $miniState 0.78 220
    try {
      $pulse = New-Object System.Windows.Media.Animation.DoubleAnimation 0.45, 1.0, ([TimeSpan]::FromMilliseconds(320))
      $pulse.EasingFunction = New-Object System.Windows.Media.Animation.CubicEase
      $miniDot.BeginAnimation([System.Windows.UIElement]::OpacityProperty, $pulse)
    } catch { }
  }
}
function Invoke-Cmd([string]$line) {
  if ([string]::IsNullOrEmpty($line)) { return }
  $p = $line.Split('|')
  $cmd = $p[0].ToUpperInvariant()
  if ($cmd -eq 'QUIT') { $script:timer.Stop(); $win.Close(); return }
  if ($cmd -eq 'HIDE') { Hide-Main; return }
  if ($cmd -eq 'SHOW') {
    $src = if ($p.Length -gt 1) { $p[1] } else { 'hotkey' }
    $ph = if ($p.Length -gt 2) { B64 $p[2] } else { '' }
    Show-Main $src $ph $true; return
  }
  if ($cmd -eq 'STYLE') {
    $g = if ($p.Length -gt 1) { $p[1] } else { '1' }
    $s = if ($p.Length -gt 2) { $p[2] } else { '1' }
    $script:glassOn = ($g -ne '0'); $script:soundOn = ($s -ne '0')
    if ($p.Length -gt 3) {
      $tp = 60
      if ([int]::TryParse($p[3], [ref]$tp)) { $script:transparency = [Math]::Max(0, [Math]::Min(100, $tp)) }
    }
    $script:frostAlpha = [Math]::Max(0.0, [Math]::Min(1.0, 1.0 - ($script:transparency / 100.0)))
    Apply-IslandStyle
    if ($script:glassOn) { Kick-Capture } else { Pause-Capture }
    return
  }
  if ($cmd -eq 'DEBUG') {
    $what = if ($p.Length -gt 1) { $p[1].ToLowerInvariant() } else { '' }
    if ($what -eq 'freeze') {
      $script:frozen = $true
      Pause-Capture
      try { if ($script:hwnd -ne [IntPtr]::Zero) { [void][SkyGlass.GlassCapture]::Exclude($script:hwnd, $false) } } catch { }
    } elseif ($what -eq 'thaw') {
      $script:frozen = $false
      try { if ($script:hwnd -ne [IntPtr]::Zero) { [void][SkyGlass.GlassCapture]::Exclude($script:hwnd, $true) } } catch { }
      Kick-Capture
    }
    return
  }
  if ($cmd -eq 'UPDATE') {
    $mode = if ($p.Length -gt 1) { $p[1] } else { 'listening' }
    $text = if ($p.Length -gt 2) { B64 $p[2] } else { '' }
    Update-Voice $mode $text; return
  }
  if ($cmd -eq 'MINI') {
    $state = if ($p.Length -gt 1) { $p[1] } else { '' }
    $txt = if ($p.Length -gt 2) { B64 $p[2] } else { '' }
    $title = if ($p.Length -gt 3) { B64 $p[3] } else { '' }
    $el = if ($p.Length -gt 4) { $p[4] } else { '0' }
    $dt = if ($p.Length -gt 5) { B64 $p[5] } else { '' }
    $tk = if ($p.Length -gt 6) { B64 $p[6] } else { '' }
    $mt = if ($p.Length -gt 7) { B64 $p[7] } else { '' }
    $tj = if ($p.Length -gt 8) { B64 $p[8] } else { '' }
    Update-Mini $state $txt $title $el $dt $tk $mt $tj; return
  }
  if ($cmd -eq 'MINIHIDE') {
    $miniRow.Visibility = 'Collapsed'; $mini.Visibility = 'Collapsed'; Set-SideTarget 'mini' $false; return
  }
  if ($cmd -eq 'APPROVAL') {
    $tool = if ($p.Length -gt 1) { B64 $p[1] } else { '' }
    $desc = if ($p.Length -gt 2) { B64 $p[2] } else { '' }
    Show-Approval $tool $desc; return
  }
  if ($cmd -eq 'APPROVALCLEAR') { Clear-Approval; Hide-Main; return }
  if ($cmd -eq 'STEPS') {
    $list = @()
    if ($p.Length -gt 1) { for ($i = 1; $i -lt $p.Length; $i++) { if ($p[$i].Length -gt 0) { $list += (B64 $p[$i]) } } }
    Update-Steps $list; return
  }
}

$script:ticks = 0; $script:hideAt = 0; $script:voiceActive = $false; $script:lastText = ''; $script:sub = ''
$script:curW = 170.0; $script:targetW = 170.0; $script:velW = 0.0
$script:curH = 46.0; $script:targetH = 46.0; $script:velH = 0.0
$script:curScale = 1.0; $script:velScale = 0.0; $script:mainOpacity = 1.0
$script:detailY = 0.0; $script:detailTargetY = 0.0
$script:sideMain = 0.0; $script:sideMainTarget = 0.0; $script:sideMainVel = 0.0
$script:sideMini = 0.0; $script:sideMiniTarget = 0.0; $script:sideMiniVel = 0.0
$script:approvalActive = $false

$main.Add_MouseLeftButtonUp({
  if ($script:approvalActive) { Clear-Approval; Send-Line '{"type":"approval","decision":"allow"}'; return }
  Hide-Main
})
$leftMain.Add_MouseLeftButtonUp({ param($s, $e) $e.Handled = $true; Send-Line '{"type":"approval","decision":"reject"}' })
$rightMain.Add_MouseLeftButtonUp({ param($s, $e) $e.Handled = $true; Send-Line '{"type":"approval","decision":"allow"}' })
$leftMini.Add_MouseLeftButtonUp({ param($s, $e) $e.Handled = $true; Send-Line '{"type":"click","action":"stop"}' })
$rightMini.Add_MouseLeftButtonUp({ param($s, $e) $e.Handled = $true; Send-Line '{"type":"click","action":"computer"}' })

$script:timer = New-Object System.Windows.Threading.DispatcherTimer
$script:timer.Interval = [TimeSpan]::FromMilliseconds(33)
$script:timer.Add_Tick({
  if ($null -ne $script:stream) {
    try {
      while ($script:stream.DataAvailable) {
        $tmp = New-Object byte[] 8192
        $n = $script:stream.Read($tmp, 0, $tmp.Length)
        if ($n -le 0) { break }
        $script:rx += [Text.Encoding]::UTF8.GetString($tmp, 0, $n)
      }
    } catch { }
    if ($script:rx.Length -gt 65536) { $script:rx = '' }
    while (($idx = $script:rx.IndexOf("`n")) -ge 0) {
      $line = $script:rx.Substring(0, $idx).Trim()
      $script:rx = $script:rx.Substring($idx + 1)
      try { Invoke-Cmd $line } catch { }
    }
  }
  $script:ticks = $script:ticks + 1
  $dt = 0.016; $omega = 18.5; $zeta = 0.72
  if ($mainRow.Visibility -eq 'Visible') {
    $aw = -($omega * $omega) * ($script:curW - $script:targetW) - 2.0 * $zeta * $omega * $script:velW
    $script:velW += $aw * $dt; $script:curW += $script:velW * $dt
    $ah = -($omega * $omega) * ($script:curH - $script:targetH) - 2.0 * $zeta * $omega * $script:velH
    $script:velH += $ah * $dt; $script:curH += $script:velH * $dt
    $as = -($omega * $omega) * ($script:curScale - 1.0) - 2.0 * 0.78 * $omega * $script:velScale
    $script:velScale += $as * $dt; $script:curScale += $script:velScale * $dt
    $script:mainOpacity += (1.0 - $script:mainOpacity) * 0.30
    if ([Math]::Abs($script:targetW - $script:curW) -lt 0.1 -and [Math]::Abs($script:velW) -lt 0.1) { $script:curW = $script:targetW; $script:velW = 0.0 }
    if ([Math]::Abs($script:targetH - $script:curH) -lt 0.1 -and [Math]::Abs($script:velH) -lt 0.1) { $script:curH = $script:targetH; $script:velH = 0.0 }
    if ([Math]::Abs(1.0 - $script:curScale) -lt 0.001 -and [Math]::Abs($script:velScale) -lt 0.002) { $script:curScale = 1.0; $script:velScale = 0.0 }
    if ([Math]::Abs(1.0 - $script:mainOpacity) -lt 0.004) { $script:mainOpacity = 1.0 }
    $script:detailY += ($script:detailTargetY - $script:detailY) * 0.28
    if ([Math]::Abs($script:detailTargetY - $script:detailY) -lt 0.05) { $script:detailY = $script:detailTargetY }
    $main.Width = $script:curW; $main.Height = $script:curH; $main.Opacity = $script:mainOpacity
    $mainScale.ScaleX = $script:curScale; $mainScale.ScaleY = $script:curScale
    $detailShift.Y = $script:detailY
    $rad = [Math]::Max(21.0, [Math]::Min(28.0, $script:curH / 2.0))
    if ([Math]::Abs($script:curRad - $rad) -gt 0.15) {
      $script:curRad = $rad
      $cr = New-Object System.Windows.CornerRadius -ArgumentList $rad
      $cr2 = New-Object System.Windows.CornerRadius -ArgumentList ([Math]::Max(8.0, $rad - 1.2))
      $mainGlass.CornerRadius = $cr; $tintMain.CornerRadius = $cr; $glassInner.CornerRadius = $cr2
    }
    if ($script:approvalActive) { $script:hideAt = $script:ticks + 1000000 }
    elseif ($script:voiceActive) { $script:hideAt = $script:ticks + [int](9000 / 70) }
    if ($script:ticks -gt $script:hideAt) { Hide-Main }
  }
  if ($script:sideMainTarget -gt 0.05 -or $script:sideMain -gt 0.05) {
    $a = -400.0 * ($script:sideMain - $script:sideMainTarget) - 2.0 * 0.80 * 20.0 * $script:sideMainVel
    $script:sideMainVel += $a * 0.016; $script:sideMain += $script:sideMainVel * 0.016
    if ([Math]::Abs($script:sideMainTarget - $script:sideMain) -lt 0.1 -and [Math]::Abs($script:sideMainVel) -lt 0.1) { $script:sideMain = $script:sideMainTarget; $script:sideMainVel = 0.0 }
    if ($script:sideMain -lt 0.0) { $script:sideMain = 0.0 }
    Update-SidePair $script:sideLMain $script:sideRMain $script:sideMain $script:sideMainTarget
  }
  if ($script:sideMiniTarget -gt 0.05 -or $script:sideMini -gt 0.05) {
    $a = -400.0 * ($script:sideMini - $script:sideMiniTarget) - 2.0 * 0.80 * 20.0 * $script:sideMiniVel
    $script:sideMiniVel += $a * 0.016; $script:sideMini += $script:sideMiniVel * 0.016
    if ([Math]::Abs($script:sideMiniTarget - $script:sideMini) -lt 0.1 -and [Math]::Abs($script:sideMiniVel) -lt 0.1) { $script:sideMini = $script:sideMiniTarget; $script:sideMiniVel = 0.0 }
    if ($script:sideMini -lt 0.0) { $script:sideMini = 0.0 }
    Update-SidePair $script:sideLMini $script:sideRMini $script:sideMini $script:sideMiniTarget
  }
  if ($miniRow.Visibility -eq 'Visible') {
    $mw2 = -($omega * $omega) * ($script:curMiniW - $script:targetMiniW) - 2.0 * $zeta * $omega * $script:velMiniW
    $script:velMiniW += $mw2 * $dt; $script:curMiniW += $script:velMiniW * $dt
    if ([Math]::Abs($script:targetMiniW - $script:curMiniW) -lt 0.15 -and [Math]::Abs($script:velMiniW) -lt 0.15) { $script:curMiniW = $script:targetMiniW; $script:velMiniW = 0.0 }
    if ($script:curMiniW -lt 120.0) { $script:curMiniW = 120.0 }
    $mini.Width = $script:curMiniW
  }
  $anyVisible = ($mainRow.Visibility -eq 'Visible' -or $miniRow.Visibility -eq 'Visible')
  if ($null -ne $script:capture) {
    if (-not $script:glassOn -or -not $anyVisible -or $script:frozen) { Pause-Capture }
    elseif ($script:capturePaused) { Kick-Capture }
  }
  if ($script:glassOn -and $anyVisible -and $null -ne $script:capture) {
    Update-Capture
    Update-GlassAll
  }
})

$win.Add_Loaded({
  try {
    $script:hwnd = (New-Object System.Windows.Interop.WindowInteropHelper($win)).Handle
    try { [void][SkyGlass.GlassCapture]::Exclude($script:hwnd, $true) } catch { }
    Init-Capture
    Apply-IslandStyle
    $src = [System.Windows.Interop.HwndSource]::FromHwnd($script:hwnd)
    $script:hook = [System.Windows.Interop.HwndSourceHook]{
      param([IntPtr]$h, [int]$msg, [IntPtr]$wParam, [IntPtr]$lParam, [ref]$handled)
      if ($msg -eq 0x0312 -and $script:approvalActive) {
        $id = $wParam.ToInt32()
        if ($id -eq 1) { Clear-Approval; Send-Line '{"type":"approval","decision":"allow"}'; $handled.Value = $true }
        elseif ($id -eq 2) { Clear-Approval; Send-Line '{"type":"approval","decision":"reject"}'; $handled.Value = $true }
      }
      return [IntPtr]::Zero
    }
    [void]$src.AddHook($script:hook)
  } catch { }
  Send-Line '{"type":"ready"}'
  $script:timer.Start()
})
[void]$win.ShowDialog()
