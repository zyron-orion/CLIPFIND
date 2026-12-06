# Captures product screenshots of a built CLIPFIND binary.
# Usage: powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/capture-ui.ps1 -Exe <exe> -OutDir docs
param(
    [Parameter(Mandatory = $true)][string]$Exe,
    [string]$OutDir = "docs"
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$outDir = if ([System.IO.Path]::IsPathRooted($OutDir)) { $OutDir } else { Join-Path $projectRoot $OutDir }
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$native = @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public class CfWin {
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc callback, IntPtr lParam);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
    [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr hWnd);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int max);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr insertAfter, int x, int y, int cx, int cy, uint flags);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
    [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, IntPtr extra);
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int cmd);

    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left, Top, Right, Bottom; }

    public static List<IntPtr> WindowsOf(uint targetPid) {
        var found = new List<IntPtr>();
        EnumWindows((h, l) => {
            uint pid;
            GetWindowThreadProcessId(h, out pid);
            if (pid == targetPid && IsWindowVisible(h)) { found.Add(h); }
            return true;
        }, IntPtr.Zero);
        return found;
    }

    public static IntPtr FindByTitle(uint targetPid, string title) {
        IntPtr result = IntPtr.Zero;
        EnumWindows((h, l) => {
            uint pid;
            GetWindowThreadProcessId(h, out pid);
            if (pid != targetPid) return true;
            int len = GetWindowTextLength(h);
            if (len == 0) return true;
            var sb = new StringBuilder(len + 1);
            GetWindowText(h, sb, sb.Capacity);
            if (sb.ToString().IndexOf(title, StringComparison.OrdinalIgnoreCase) >= 0) {
                result = h;
                return false;
            }
            return true;
        }, IntPtr.Zero);
        return result;
    }

    public static void PressHotkey() {
        const uint KEYUP = 0x0002;
        keybd_event(0x11, 0, 0, IntPtr.Zero);      // CTRL down
        keybd_event(0x10, 0, 0, IntPtr.Zero);      // SHIFT down
        keybd_event(0x56, 0, 0, IntPtr.Zero);      // V down
        keybd_event(0x56, 0, KEYUP, IntPtr.Zero);
        keybd_event(0x10, 0, KEYUP, IntPtr.Zero);
        keybd_event(0x11, 0, KEYUP, IntPtr.Zero);
    }

    public static void PressEscape() {
        const uint KEYUP = 0x0002;
        keybd_event(0x1B, 0, 0, IntPtr.Zero);
        keybd_event(0x1B, 0, KEYUP, IntPtr.Zero);
    }
}
'@

Add-Type -TypeDefinition $native
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms
[void][CfWin]::SetProcessDPIAware()

function Save-WindowShot([IntPtr]$handle, [string]$file) {
    $rect = New-Object CfWin+RECT
    if (-not [CfWin]::GetWindowRect($handle, [ref]$rect)) { throw "GetWindowRect failed" }
    $width = $rect.Right - $rect.Left
    $height = $rect.Bottom - $rect.Top
    if ($width -le 0 -or $height -le 0) { throw "window has no size" }
    $bitmap = New-Object System.Drawing.Bitmap $width, $height
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.CopyFromScreen($rect.Left, $rect.Top, 0, 0, (New-Object System.Drawing.Size $width, $height))
    $graphics.Dispose()
    $bitmap.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
    $bitmap.Dispose()
    Write-Host ("saved {0} ({1}x{2})" -f $file, $width, $height)
}

function Save-ScreenShot([string]$file) {
    $bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $bitmap = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
    $graphics.Dispose()
    $bitmap.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
    $bitmap.Dispose()
    Write-Host ("saved {0} ({1}x{2})" -f $file, $bounds.Width, $bounds.Height)
}

$data = Join-Path $env:LOCALAPPDATA "CLIPFIND"
Get-Process clipfind -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Milliseconds 600
if (Test-Path $data) { Remove-Item -Recurse -Force $data }

$proc = $null
try {
    Write-Host "launching $Exe"
    $proc = Start-Process -FilePath $Exe -PassThru
    Start-Sleep -Seconds 6

    $main = [CfWin]::FindByTitle([uint32]$proc.Id, "CLIPFIND")
    if ($main -eq [IntPtr]::Zero) { throw "main window not found" }
    [void][CfWin]::SetWindowPos($main, [IntPtr]::Zero, 60, 40, 1240, 790, 0x0040)
    [void][CfWin]::SetForegroundWindow($main)
    Start-Sleep -Milliseconds 800

    # ---- seed realistic clipboard history (oldest first) ----
    $textFile = Join-Path $projectRoot "docs\demo-content\text.txt"
    $persianFile = Join-Path $projectRoot "docs\demo-content\persian.txt"
    $codeFile = Join-Path $projectRoot "docs\demo-content\code.js"
    $imageFile = Join-Path $projectRoot "docs\demo-lake.png"

    Set-Clipboard -Value ([System.IO.File]::ReadAllText($textFile))
    Start-Sleep -Milliseconds 700
    Set-Clipboard -Value "https://github.com/tauri-apps/tauri"
    Start-Sleep -Milliseconds 700
    Set-Clipboard -Value ([System.IO.File]::ReadAllText($persianFile))
    Start-Sleep -Milliseconds 700

    $zip = Join-Path $env:TEMP "Project_Documentation.zip"
    if (Test-Path $zip) { Remove-Item $zip -Force }
    Compress-Archive -Path $textFile, $persianFile, $codeFile -DestinationPath $zip
    Set-Clipboard -Path $zip
    Start-Sleep -Milliseconds 900

    & powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -File (Join-Path $PSScriptRoot "set-clipboard-image.ps1") -Path $imageFile
    Start-Sleep -Milliseconds 1200

    Set-Clipboard -Value ([System.IO.File]::ReadAllText($codeFile))
    Start-Sleep -Milliseconds 1500

    [void][CfWin]::SetForegroundWindow($main)
    Start-Sleep -Milliseconds 700
    Save-WindowShot $main (Join-Path $outDir "screenshot-dark.png")

    # ---- quick panel via the global hotkey ----
    [CfWin]::PressHotkey()
    Start-Sleep -Milliseconds 1600
    $quick = [CfWin]::FindByTitle([uint32]$proc.Id, "Quick")
    if ($quick -ne [IntPtr]::Zero) {
        Save-WindowShot $quick (Join-Path $outDir "screenshot-quick.png")
        [CfWin]::PressEscape()
        Start-Sleep -Milliseconds 500
    } else {
        Write-Host "quick window not found - capturing full screen instead"
        Save-ScreenShot (Join-Path $outDir "screenshot-quick.png")
    }
}
finally {
    if ($proc -and -not $proc.HasExited) {
        Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
        Write-Host "app stopped"
    }
}
