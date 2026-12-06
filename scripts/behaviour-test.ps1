# Behaviour checks for CLIPFIND: close-to-tray, global hotkey while another
# window is focused, and real quit. Pure ASCII (PowerShell 5.1 reads ANSI).
param(
    [Parameter(Mandatory = $true)][string]$Exe
)

$ErrorActionPreference = "Stop"
$logPath = Join-Path (Split-Path -Parent $Exe) "clipfind-boot.log"

$native = @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public class Beh {
    public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr lParam);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder s, int n);
    [DllImport("user32.dll")] public static extern int GetClassName(IntPtr hWnd, StringBuilder s, int n);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr hWnd, uint msg, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, IntPtr extra);
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();

    public static List<IntPtr> WindowsOf(uint pid, string className, string titlePart) {
        var list = new List<IntPtr>();
        EnumWindows((h, l) => {
            uint owner;
            GetWindowThreadProcessId(h, out owner);
            if (owner != pid) return true;
            var cls = new StringBuilder(256);
            GetClassName(h, cls, 256);
            if (className.Length > 0 && cls.ToString() != className) return true;
            var title = new StringBuilder(256);
            GetWindowText(h, title, 256);
            if (titlePart.Length > 0 && title.ToString().IndexOf(titlePart, StringComparison.OrdinalIgnoreCase) < 0) return true;
            list.Add(h);
            return true;
        }, IntPtr.Zero);
        return list;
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

    public static IntPtr WindowOf(uint targetPid) {
        IntPtr found = IntPtr.Zero;
        EnumWindows((h, l) => {
            uint owner;
            GetWindowThreadProcessId(h, out owner);
            if (owner != targetPid || !IsWindowVisible(h)) return true;
            found = h;
            return false;
        }, IntPtr.Zero);
        return found;
    }

    public static IntPtr FirstVisibleOtherWindow(uint excludePid) {        IntPtr found = IntPtr.Zero;
        EnumWindows((h, l) => {
            uint owner;
            GetWindowThreadProcessId(h, out owner);
            if (owner == excludePid || !IsWindowVisible(h)) return true;
            var cls = new StringBuilder(256);
            GetClassName(h, cls, 256);
            if (cls.ToString() == "#32770") return true;
            var title = new StringBuilder(256);
            GetWindowText(h, title, 256);
            if (title.Length < 4) return true;
            found = h;
            return false;
        }, IntPtr.Zero);
        return found;
    }
}
'@

Add-Type -TypeDefinition $native
[void][Beh]::SetProcessDPIAware()

function Start-App {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $Exe
    $psi.UseShellExecute = $false
    [System.Diagnostics.Process]::Start($psi)
}

# Waits until setup has finished (the app logs "tray ready" as its last step).
function Wait-Ready($proc, $seconds = 25) {
    for ($i = 0; $i -lt ($seconds * 2); $i++) {
        if ($proc.HasExited) { return $false }
        if (Test-Path $logPath) {
            $content = Get-Content $logPath -Raw -ErrorAction SilentlyContinue
            if ($content -and $content.Contains("setup: tray ready")) { return $true }
        }
        Start-Sleep -Milliseconds 500
    }
    return $false
}

function Get-MainWindow($proc) {
    for ($i = 0; $i -lt 40; $i++) {
        $windows = [Beh]::WindowsOf([uint32]$proc.Id, "Tauri Window", "CLIPFIND")
        if ($windows.Count -gt 0) { return $windows[0] }
        Start-Sleep -Milliseconds 250
    }
    return [IntPtr]::Zero
}

Get-Process clipfind -ErrorAction SilentlyContinue | Stop-Process -Force
Remove-Item $logPath -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 600

Write-Host "== 1) close-to-tray (close_behavior = tray) =="
$proc = Start-App
$ready = Wait-Ready $proc
$hwnd = Get-MainWindow $proc
Write-Host "   ready: $ready   main window: $hwnd"
[void][Beh]::PostMessage($hwnd, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero)   # WM_CLOSE
Start-Sleep -Seconds 2
Write-Host ("   process alive: {0}   window visible: {1}   (expected True/False)" -f (-not $proc.HasExited), [Beh]::IsWindowVisible($hwnd))

Write-Host "== 2) global hotkey while another app is focused =="
$other = [Beh]::FirstVisibleOtherWindow([uint32]$proc.Id)
$notepad = $null
if ($other -eq [IntPtr]::Zero) {
    $notepad = Start-Process notepad -PassThru
    for ($i = 0; $i -lt 20 -and $other -eq [IntPtr]::Zero; $i++) {
        Start-Sleep -Milliseconds 300
        $other = [Beh]::WindowOf([uint32]$notepad.Id)
    }
}
Write-Host "   focusing another window: $other"
if ($other -ne [IntPtr]::Zero) {
    [void][Beh]::SetForegroundWindow($other)
    Start-Sleep -Milliseconds 900
}
[Beh]::Hotkey()
Start-Sleep -Seconds 3
$quick = [Beh]::WindowsOf([uint32]$proc.Id, "Tauri Window", "Quick")
$quickVisible = $false
if ($quick.Count -gt 0) { $quickVisible = [Beh]::IsWindowVisible($quick[0]) }
Write-Host ("   quick window created: {0}   visible: {1}   (expected True/True)" -f ($quick.Count -gt 0), $quickVisible)
if ($null -ne $notepad) { Stop-Process -Id $notepad.Id -Force -ErrorAction SilentlyContinue }

Get-Process clipfind -ErrorAction SilentlyContinue | Stop-Process -Force
Write-Host "done (quit behaviour is covered by scripts/quit-behaviour.ps1)"
