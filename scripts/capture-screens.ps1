# Captures README screenshots from the real application.
#
# Deterministic by design: instead of clicking sidebar coordinates (which move
# with DPI scaling), the script sets `lastView` in the database and restarts the
# app for each screen. Pure ASCII.
param(
    [Parameter(Mandatory = $true)][string]$Exe,
    [string]$OutDir = "docs",
    [string]$Python = "",
    # Optional: "dark" or "light" forces the theme of every captured screen.
    [string]$Theme = ""
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$outDir = if ([System.IO.Path]::IsPathRooted($OutDir)) { $OutDir } else { Join-Path $projectRoot $OutDir }
$exeDir = Split-Path -Parent $Exe
$logPath = Join-Path $exeDir "clipfind-boot.log"
$python = $Python
if (-not $python) {
    $candidate = Get-Command python -ErrorAction SilentlyContinue
    if (-not $candidate) { $candidate = Get-Command py -ErrorAction SilentlyContinue }
    if ($candidate) { $python = $candidate.Source }
}
if (-not $python) { throw "python not found - pass -Python <path>" }
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$native = @'
using System;
using System.Runtime.InteropServices;
using System.Text;

public class Shot {
    public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr lParam);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder s, int n);
    [DllImport("user32.dll")] public static extern int GetClassName(IntPtr hWnd, StringBuilder s, int n);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int cx, int cy, uint flags);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int cmd);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
    [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hWnd, IntPtr hdc, uint flags);
    [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, IntPtr extra);
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();

    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left, Top, Right, Bottom; }

    public static IntPtr Find(uint pid, string titlePart) {
        IntPtr found = IntPtr.Zero;
        EnumWindows((h, l) => {
            uint owner;
            GetWindowThreadProcessId(h, out owner);
            if (owner != pid) return true;
            var cls = new StringBuilder(256);
            GetClassName(h, cls, 256);
            if (cls.ToString() != "Tauri Window") return true;
            var title = new StringBuilder(256);
            GetWindowText(h, title, 256);
            if (titlePart.Length > 0 && title.ToString().IndexOf(titlePart, StringComparison.OrdinalIgnoreCase) < 0) return true;
            found = h;
            return false;
        }, IntPtr.Zero);
        return found;
    }

    public static IntPtr FindLargest(uint pid) {
        IntPtr best = IntPtr.Zero;
        long bestArea = 0;
        EnumWindows((h, l) => {
            uint owner;
            GetWindowThreadProcessId(h, out owner);
            if (owner != pid) return true;
            var cls = new StringBuilder(256);
            GetClassName(h, cls, 256);
            if (cls.ToString() != "Tauri Window") return true;
            RECT rect;
            if (!GetWindowRect(h, out rect)) return true;
            long area = (long)(rect.Right - rect.Left) * (rect.Bottom - rect.Top);
            if (area > bestArea) { bestArea = area; best = h; }
            return true;
        }, IntPtr.Zero);
        return best;
    }

    public static void Hotkey() {
        const uint UP = 2;
        keybd_event(0x11, 0, 0, IntPtr.Zero);
        keybd_event(0x10, 0, 0, IntPtr.Zero);
        keybd_event(0x56, 0, 0, IntPtr.Zero);
        keybd_event(0x56, 0, UP, IntPtr.Zero);
        keybd_event(0x10, 0, UP, IntPtr.Zero);
        keybd_event(0x11, 0, UP, IntPtr.Zero);
    }
}
'@

Add-Type -TypeDefinition $native
Add-Type -AssemblyName System.Drawing
[void][Shot]::SetProcessDPIAware()

function Start-App {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $Exe
    $psi.UseShellExecute = $false
    [System.Diagnostics.Process]::Start($psi)
}

function Wait-Ready($proc, $seconds = 30) {
    for ($i = 0; $i -lt ($seconds * 2); $i++) {
        if ($proc.HasExited) { throw "app exited during startup" }
        if (Test-Path $logPath) {
            $content = Get-Content $logPath -Raw -ErrorAction SilentlyContinue
            if ($content -and $content.Contains("setup: tray ready")) { return $true }
        }
        Start-Sleep -Milliseconds 500
    }
    throw "app did not become ready"
}

function Get-DataDir {
    $content = Get-Content $logPath -Raw
    $match = [regex]::Match($content, "boot: data dir (?<dir>.+?) \| webview")
    if (-not $match.Success) { throw "data dir not found in boot log" }
    return $match.Groups["dir"].Value
}

function Save-Shot([IntPtr]$handle, [string]$name) {
    $rect = New-Object Shot+RECT
    [void][Shot]::GetWindowRect($handle, [ref]$rect)
    $width = $rect.Right - $rect.Left
    $height = $rect.Bottom - $rect.Top
    $bitmap = New-Object System.Drawing.Bitmap $width, $height
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $hdc = $graphics.GetHdc()
    [void][Shot]::PrintWindow($handle, $hdc, 2)
    $graphics.ReleaseHdc($hdc)
    $graphics.Dispose()
    $bitmap.Save((Join-Path $outDir $name), [System.Drawing.Imaging.ImageFormat]::Png)
    $bitmap.Dispose()
    Write-Host ("  saved {0} ({1}x{2})" -f $name, $width, $height)
    return ($width -ge 800)
}

# Makes sure the window really has the capture size before taking the picture.
function Prepare-Window([IntPtr]$handle) {
    for ($attempt = 0; $attempt -lt 12; $attempt++) {
        [void][Shot]::ShowWindow($handle, 9)
        [void][Shot]::SetWindowPos($handle, [IntPtr]::Zero, 10, 10, 1560, 950, 0x0040)
        [void][Shot]::SetForegroundWindow($handle)
        Start-Sleep -Milliseconds 700
        $rect = New-Object Shot+RECT
        [void][Shot]::GetWindowRect($handle, [ref]$rect)
        if (($rect.Right - $rect.Left) -ge 1200) { return $true }
    }
    return $false
}

function Set-LastView([string]$dataDir, [string]$view) {
    $db = Join-Path $dataDir "clipfind.db"
    $script = @'
import json, sqlite3, sys
path, view, theme = sys.argv[1], sys.argv[2], sys.argv[3]
con = sqlite3.connect(path)
rows = list(con.execute("SELECT value FROM settings WHERE key='app.settings'"))
data = json.loads(rows[0][0]) if rows else {}
data["lastView"] = view
if theme:
    data["theme"] = theme
con.execute("INSERT INTO settings(key,value) VALUES('app.settings',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", (json.dumps(data),))
con.commit()
con.close()
'@
    $temp = Join-Path $env:TEMP "cf-set-view-inline.py"
    Set-Content -Path $temp -Value $script -Encoding UTF8
    & $python $temp $db $view $Theme | Out-Null
}

# Windows PowerShell 5.1 read the UTF-8 demo files as ANSI before; be explicit.
$utf8 = New-Object System.Text.UTF8Encoding($false)
$text = [System.IO.File]::ReadAllText((Join-Path $projectRoot "docs\demo-content\text.txt"), $utf8)
$persian = [System.IO.File]::ReadAllText((Join-Path $projectRoot "docs\demo-content\persian.txt"), $utf8)
$code = [System.IO.File]::ReadAllText((Join-Path $projectRoot "docs\demo-content\code.js"), $utf8)

function Copy-Text([string]$value) {
    for ($attempt = 0; $attempt -lt 8; $attempt++) {
        try { Set-Clipboard -Value $value -ErrorAction Stop; return $true } catch { Start-Sleep -Milliseconds 400 }
    }
    return $false
}

function Copy-Files([string[]]$paths) {
    for ($attempt = 0; $attempt -lt 8; $attempt++) {
        try { Set-Clipboard -Path $paths -ErrorAction Stop; return $true } catch { Start-Sleep -Milliseconds 400 }
    }
    return $false
}

Get-Process clipfind -ErrorAction SilentlyContinue | Stop-Process -Force
Remove-Item -Recurse -Force (Join-Path $env:LOCALAPPDATA "CLIPFIND"), (Join-Path $exeDir "CLIPFIND-data") -ErrorAction SilentlyContinue
Remove-Item $logPath -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 700

Write-Host "== seeding clipboard content =="
$proc = Start-App
Wait-Ready $proc | Out-Null
Copy-Text $text.Trim() | Out-Null
Start-Sleep -Milliseconds 700
Copy-Text "https://github.com/tauri-apps/tauri" | Out-Null
Start-Sleep -Milliseconds 700
Copy-Text $persian.Trim() | Out-Null
Start-Sleep -Milliseconds 700
$zip = Join-Path $env:TEMP "Project_Documentation.zip"
if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path (Join-Path $projectRoot "docs\demo-content\*") -DestinationPath $zip
Copy-Files @($zip) | Out-Null
Start-Sleep -Milliseconds 800
foreach ($picture in @("demo-tiles.png", "demo-gradient.png", "demo-lake.png")) {
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -File (Join-Path $PSScriptRoot "set-clipboard-image.ps1") -Path (Join-Path $projectRoot "docs\$picture")
    Start-Sleep -Milliseconds 900
}
Copy-Text $code.Trim() | Out-Null
Start-Sleep -Seconds 2
Get-Process clipfind -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Milliseconds 700

$dataDir = Get-DataDir
Write-Host "data dir: $dataDir"

foreach ($page in @("history", "media", "privacy", "settings")) {
    Set-LastView $dataDir $page
    Remove-Item $logPath -ErrorAction SilentlyContinue
    $proc = Start-App
    Wait-Ready $proc | Out-Null
    $main = [Shot]::FindLargest([uint32]$proc.Id)
    if ($main -eq [IntPtr]::Zero) { throw "main window not found" }
    if (-not (Prepare-Window $main)) { throw "window did not reach capture size" }
    Start-Sleep -Seconds 2
    [void](Save-Shot $main ("screen-{0}.png" -f $page))
    Get-Process clipfind -ErrorAction SilentlyContinue | Stop-Process -Force
    Start-Sleep -Milliseconds 800
}

# quick panel on top of the history screen
Set-LastView $dataDir "history"
Remove-Item $logPath -ErrorAction SilentlyContinue
$proc = Start-App
Wait-Ready $proc | Out-Null
Start-Sleep -Seconds 2
[Shot]::Hotkey()
Start-Sleep -Seconds 3
$quick = [Shot]::Find([uint32]$proc.Id, "Quick")
if ($quick -ne [IntPtr]::Zero) {
    Save-Shot $quick "screen-quick.png"
}
else {
    Write-Host "  quick panel did not open"
}
Get-Process clipfind -ErrorAction SilentlyContinue | Stop-Process -Force
Set-LastView $dataDir "history"
Write-Host "screens done"
