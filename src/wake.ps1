# Skyline local wake worker (Windows PowerShell 5.1, ASCII only).
# - Global hotkey via RegisterHotKey (system-wide, no browser focus needed)
# - Purely local wake-phrase detection via Windows System.Speech (no network, no cloud, no tokens)
# Protocol: JSON lines prefixed with @@SKYLINE_WAKE@@ on stdout.
param(
  [string]$Hotkey = 'Ctrl+Alt+Space',
  [int]$Voice = 1,
  [int]$SelfTest = 0
)

$ErrorActionPreference = 'Stop'
try {
  [Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
  [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
  $OutputEncoding = New-Object System.Text.UTF8Encoding($false)
} catch {}

$mark = '@@SKYLINE_WAKE@@'

function Write-Line([string]$text) {
  [Console]::Out.WriteLine($text)
  [Console]::Out.Flush()
}
function Write-Event([string]$json) { Write-Line ($mark + $json) }

$code = @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Speech.Recognition;
using System.Text;
using System.Threading;

public static class SkylineWakeHost
{
    [DllImport("user32.dll", SetLastError = true)] static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr hWnd, int id);
    [DllImport("user32.dll")] static extern int GetMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);
    [DllImport("user32.dll")] static extern IntPtr DispatchMessage(ref MSG lpMsg);
    [DllImport("user32.dll")] static extern bool TranslateMessage(ref MSG lpMsg);

    [StructLayout(LayoutKind.Sequential)]
    struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam; public IntPtr lParam; public uint time; public int ptX; public int ptY; }

    static readonly Queue<string> queue = new Queue<string>();
    static readonly object gate = new object();
    static readonly List<SpeechRecognitionEngine> engines = new List<SpeechRecognitionEngine>();
    static volatile bool stopping = false;
    static bool hotkeyOk = false;
    static bool hotkeyRegistered = false;
    public static bool VoiceReady = false;
    public static string VoiceError = "";
    public static string HotkeyError = "";
    static volatile bool dictActive = false;
    static long dictUntilTicks = 0;
    static bool watchdogStarted = false;
    static readonly object dictGate = new object();

    static void Push(string json) { lock (gate) { queue.Enqueue(json); } }

    static void ActivateDictation()
    {
        dictUntilTicks = DateTime.UtcNow.Ticks + 14 * TimeSpan.TicksPerSecond;
        if (!dictActive)
        {
            dictActive = true;
            Push("{\"type\":\"dictation\",\"active\":true}");
        }
        lock (dictGate)
        {
            if (!watchdogStarted)
            {
                watchdogStarted = true;
                Thread w = new Thread(delegate()
                {
                    while (!stopping)
                    {
                        Thread.Sleep(140);
                        if (dictActive && DateTime.UtcNow.Ticks > dictUntilTicks)
                        {
                            dictActive = false;
                            Push("{\"type\":\"dictation\",\"active\":false}");
                        }
                    }
                });
                w.IsBackground = true;
                w.Start();
            }
        }
    }

    static string Norm(string s)
    {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < s.Length; i++)
        {
            char c = s[i];
            if (char.IsLetterOrDigit(c)) sb.Append(char.ToLowerInvariant(c));
        }
        return sb.ToString();
    }

    static bool LooksLikeWake(string norm)
    {
        if (norm.Length == 0) return false;
        if (norm.Contains("skyline")) return true;
        if (norm.Contains("sky") && norm.Length <= 20) return true;
        if (norm.Contains("\u65af\u51ef") || norm.Contains("\u601d\u51ef") || norm.Contains("\u65af\u76d6") || norm.Contains("\u601d\u76d6")) return true;
        return false;
    }
    static string B64(string text) { return Convert.ToBase64String(Encoding.UTF8.GetBytes(text ?? "")); }

    public static string Next(int waitMs)
    {
        int waited = 0;
        while (true)
        {
            lock (gate) { if (queue.Count > 0) return queue.Dequeue(); }
            if (waited >= waitMs) return null;
            Thread.Sleep(40);
            waited += 40;
        }
    }

    static uint VkOf(string key)
    {
        string k = key.Trim().ToUpperInvariant();
        if (k.Length == 1)
        {
            char c = k[0];
            if ((c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9')) return (uint)c;
        }
        if (k.Length >= 2 && k[0] == 'F')
        {
            int n;
            if (int.TryParse(k.Substring(1), out n) && n >= 1 && n <= 24) return (uint)(0x6F + n);
        }
        switch (k)
        {
            case "SPACE": return 0x20;
            case "ENTER": return 0x0D;
            case "TAB": return 0x09;
            case "ESC": case "ESCAPE": return 0x1B;
            case "BACKSPACE": return 0x08;
            case "DELETE": return 0x2E;
            case "INSERT": return 0x2D;
            case "HOME": return 0x24;
            case "END": return 0x23;
            case "PAGEUP": return 0x21;
            case "PAGEDOWN": return 0x22;
            case "UP": return 0x26;
            case "DOWN": return 0x28;
            case "LEFT": return 0x25;
            case "RIGHT": return 0x27;
            case "-": return 0xBD;
            case "=": return 0xBB;
            case "[": return 0xDB;
            case "]": return 0xDD;
            case "\\": return 0xDC;
            case ";": return 0xBA;
            case "'": return 0xDE;
            case ",": return 0xBC;
            case ".": return 0xBE;
            case "/": return 0xBF;
        }
        throw new ArgumentException("unsupported hotkey key: " + key);
    }

    public static void StartHotkey(string combo)
    {
        string c = combo ?? "";
        string[] parts = c.Split('+');
        uint mods = 0;
        uint vk = 0;
        foreach (string raw in parts)
        {
            string p = raw.Trim();
            if (p.Length == 0) continue;
            string u = p.ToUpperInvariant();
            if (u == "CTRL" || u == "CONTROL") mods |= 0x0002;
            else if (u == "ALT") mods |= 0x0001;
            else if (u == "SHIFT") mods |= 0x0004;
            else if (u == "WIN" || u == "META" || u == "SUPER") mods |= 0x0008;
            else vk = VkOf(p);
        }
        if (vk == 0) { HotkeyError = "invalid hotkey: " + c; return; }
        uint flags = mods | 0x4000;
        Thread t = new Thread(delegate()
        {
            try
            {
                if (!RegisterHotKey(IntPtr.Zero, 0x5A51, flags, vk))
                {
                    int err = Marshal.GetLastWin32Error();
                    HotkeyError = "RegisterHotKey failed (" + err + "); the combo may be reserved by another app: " + c;
                    return;
                }
                hotkeyRegistered = true;
                hotkeyOk = true;
                MSG msg;
                while (!stopping && GetMessage(out msg, IntPtr.Zero, 0, 0) > 0)
                {
                    if (msg.message == 0x0312)
                    {
                        ActivateDictation();
                        Push("{\"type\":\"wake\",\"source\":\"hotkey\",\"phraseB64\":\"" + B64(c) + "\"}");
                    }
                    TranslateMessage(ref msg);
                    DispatchMessage(ref msg);
                }
                if (hotkeyRegistered) { UnregisterHotKey(IntPtr.Zero, 0x5A51); hotkeyRegistered = false; }
            }
            catch (Exception e) { HotkeyError = e.Message; }
        });
        t.IsBackground = true;
        t.Start();
    }

    static void OnRecognized(object sender, SpeechRecognizedEventArgs e)
    {
        try
        {
            if (e.Result == null) return;
            string text = e.Result.Text ?? "";
            if (text.Length == 0) return;
            string norm = Norm(text);
            float conf = e.Result.Confidence;
            string gname = e.Result.Grammar != null && e.Result.Grammar.Name != null ? e.Result.Grammar.Name : "";
            bool fromWakeGrammar = gname.StartsWith("skyline-wake");
            if (LooksLikeWake(norm))
            {
                if (conf < 0.08f && !(fromWakeGrammar && conf >= 0.05f)) return;
                ActivateDictation();
                Push("{\"type\":\"wake\",\"source\":\"voice\",\"phraseB64\":\"" + B64(text) + "\"}");
                return;
            }
            if (dictActive && DateTime.UtcNow.Ticks <= dictUntilTicks)
            {
                if (conf < 0.12f) return;
                if (norm.Length == 0) return;
                dictUntilTicks = DateTime.UtcNow.Ticks + 6 * TimeSpan.TicksPerSecond;
                Push("{\"type\":\"speech\",\"textB64\":\"" + B64(text) + "\"}");
            }
        }
        catch { }
    }

    public static void StartVoice(string[] enPhrases, string[] zhPhrases)
    {
        try
        {
            RecognizerInfo chosenEn = null;
            RecognizerInfo chosenZh = null;
            foreach (RecognizerInfo info in SpeechRecognitionEngine.InstalledRecognizers())
            {
                string lang = info.Culture != null ? info.Culture.Name.ToLowerInvariant() : "";
                if (lang.StartsWith("zh") && chosenZh == null) chosenZh = info;
                else if (lang.StartsWith("en") && chosenEn == null) chosenEn = info;
            }
            bool any = false;
            string lastErr = "";
            RecognizerInfo[] infos = new RecognizerInfo[] { chosenEn, chosenZh };
            foreach (RecognizerInfo info in infos)
            {
                if (info == null) continue;
                try
                {
                    string lang = info.Culture != null ? info.Culture.Name.ToLowerInvariant() : "";
                    string[] phrases = lang.StartsWith("zh") ? zhPhrases : enPhrases;
                    SpeechRecognitionEngine engine = new SpeechRecognitionEngine(info);
                    GrammarBuilder gb = new GrammarBuilder();
                    gb.Culture = info.Culture;
                    Choices choices = new Choices();
                    for (int i = 0; i < phrases.Length; i++) if (phrases[i] != null && phrases[i].Length > 0) choices.Add(phrases[i]);
                    gb.Append(choices);
                    Grammar g = new Grammar(gb);
                    g.Name = "skyline-wake-" + lang;
                    engine.LoadGrammar(g);
                    try { engine.LoadGrammar(new DictationGrammar()); } catch { }
                    engine.SpeechRecognized += OnRecognized;
                    engine.SetInputToDefaultAudioDevice();
                    engine.RecognizeAsync(RecognizeMode.Multiple);
                    engines.Add(engine);
                    any = true;
                }
                catch (Exception ex) { lastErr = ex.Message; }
            }
            if (any) { VoiceReady = true; VoiceError = lastErr; }
            else { VoiceReady = false; VoiceError = lastErr.Length > 0 ? lastErr : "no compatible speech recognizer or microphone"; }
        }
        catch (Exception e) { VoiceReady = false; VoiceError = e.Message; }
    }

    public static void StopAll()
    {
        stopping = true;
        for (int i = 0; i < engines.Count; i++)
        {
            try { engines[i].RecognizeAsyncStop(); engines[i].Dispose(); } catch { }
        }
        engines.Clear();
    }

    public static string StatusJson()
    {
        StringBuilder sb = new StringBuilder();
        sb.Append("{\"type\":\"status\",\"hotkeyOk\":").Append(hotkeyOk ? "true" : "false");
        sb.Append(",\"voiceReady\":").Append(VoiceReady ? "true" : "false");
        sb.Append(",\"voiceErrorB64\":\"").Append(B64(VoiceError ?? "")).Append("\"");
        sb.Append(",\"hotkeyErrorB64\":\"").Append(B64(HotkeyError ?? "")).Append("\"");
        sb.Append(",\"installed\":[");
        try
        {
            bool first = true;
            foreach (RecognizerInfo info in SpeechRecognitionEngine.InstalledRecognizers())
            {
                if (!first) sb.Append(",");
                first = false;
                sb.Append("\"").Append(info.Culture != null ? info.Culture.Name : "?").Append("\"");
            }
        }
        catch { }
        sb.Append("]}");
        return sb.ToString();
    }
}
'@

try {
  Add-Type -AssemblyName System.Speech
  $spAsm = [System.Speech.Recognition.SpeechRecognitionEngine].Assembly.Location
  Add-Type -TypeDefinition $code -ReferencedAssemblies @('System.dll', 'System.Core.dll', $spAsm)
} catch {
  $errB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(('wake worker init failed: ' + $_.Exception.Message)))
  Write-Event ('{"type":"fatal","errorB64":"' + $errB64 + '"}')
  exit 1
}

$enPhrases = @('hey skyline', 'hey sky line', 'hi skyline', 'hello skyline', 'ok skyline', 'skyline', 'sky line')
$zhB64 = '5L2g5aW9IHNreWxpbmU=|5L2g5aW9c2t5bGluZQ==|5ZeoIHNreWxpbmU=|5Zeoc2t5bGluZQ==|5Zi/IHNreWxpbmU=|6buRIHNreWxpbmU=|aGV5IHNreWxpbmU=|aGF5IHNreWxpbmU=|c2t5bGluZQ==|5pav5Yev6JOd|5pav5Yev5YWw|5L2g5aW977yMc2t5bGluZQ=='
$zhPhrases = @()
foreach ($part in $zhB64.Split('|')) { $zhPhrases += [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($part)) }

try {
  [SkylineWakeHost]::StartHotkey($Hotkey)
  if ($Voice -ne 0) { [SkylineWakeHost]::StartVoice([string[]]$enPhrases, [string[]]$zhPhrases) }
} catch {
  $errB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(('wake worker start failed: ' + $_.Exception.Message)))
  Write-Event ('{"type":"fatal","errorB64":"' + $errB64 + '"}')
  exit 1
}

Write-Event ('{"type":"ready","hotkey":"' + $Hotkey.Replace('\', '\\').Replace('"', '\"') + '","voice":' + $(if ($Voice -ne 0) { 'true' } else { 'false' }) + '}')
Start-Sleep -Milliseconds 350
Write-Event ([SkylineWakeHost]::StatusJson())

if ($SelfTest -ne 0) {
  Start-Sleep -Milliseconds 900
  $phB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($Hotkey))
  Write-Event ('{"type":"wake","source":"hotkey","phraseB64":"' + $phB64 + '"}')
}

$ticks = 0
while ($true) {
  $ev = [SkylineWakeHost]::Next(250)
  if ($null -ne $ev) {
    Write-Event $ev
    continue
  }
  $ticks++
  if (($ticks % 10) -eq 0) { Write-Event ([SkylineWakeHost]::StatusJson()) }
}
