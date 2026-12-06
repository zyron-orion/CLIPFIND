# End-to-end clipboard capture check for a built CLIPFIND binary.
# Usage: powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/e2e-capture.ps1 -Exe <path>
# NOTE: keep this file pure ASCII - Windows PowerShell 5.1 reads .ps1 as ANSI.
param(
    [Parameter(Mandatory = $true)][string]$Exe,
    [string]$Python = ""
)

$ErrorActionPreference = "Stop"
$data = Join-Path $env:LOCALAPPDATA "CLIPFIND"
$outLog = Join-Path $env:TEMP "clipfind-out.log"
$errLog = Join-Path $env:TEMP "clipfind-err.log"
$proc = $null

Get-Process clipfind -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Milliseconds 500
if (Test-Path $data) { Remove-Item -Recurse -Force $data }
Remove-Item $outLog, $errLog -ErrorAction SilentlyContinue

function Show-DbState($label) {
    $wal = "$data\clipfind.db-wal"
    $walSize = if (Test-Path $wal) { (Get-Item $wal).Length } else { 0 }
    if (Test-Path "$data\clipfind.db") {
        Write-Host ("[{0}] db={1} bytes wal={2} bytes" -f $label, (Get-Item "$data\clipfind.db").Length, $walSize)
    } else {
        Write-Host "[$label] no database yet"
    }
}

try {
    Write-Host "== launching =="
    $proc = Start-Process -FilePath $Exe -PassThru -RedirectStandardOutput $outLog -RedirectStandardError $errLog
    Start-Sleep -Seconds 5
    Write-Host "alive: $(-not $proc.HasExited)"
    Show-DbState "startup"

    Write-Host "== capture: plain text =="
    Set-Clipboard -Value "Hello CLIPFIND test 123"
    Start-Sleep -Milliseconds 800

    Write-Host "== capture: persian text =="
    $persian = -join @(0x0645, 0x062F, 0x06CC, 0x0631, 0x0020, 0x06A9, 0x0644, 0x06CC, 0x067E, 0x200C, 0x0628, 0x0648, 0x0631, 0x062F, 0x0020, 0x0641, 0x0627, 0x0631, 0x0633, 0x06CC, 0x0020, 0x062A, 0x0633, 0x062A | ForEach-Object { [char]$_ })
    Set-Clipboard -Value $persian
    Start-Sleep -Milliseconds 800

    Write-Host "== capture: code =="
    Set-Clipboard -Value "const createApp = () => {`n  return new TauriApp();`n};"
    Start-Sleep -Milliseconds 800

    Write-Host "== capture: files =="
    $dir = Join-Path $env:TEMP "clipfind-clip-test"
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    Set-Content "$dir\report-one.txt" "file one"
    Set-Content "$dir\report-two.txt" "file two"
    Set-Clipboard -Path "$dir\report-one.txt", "$dir\report-two.txt"
    Start-Sleep -Milliseconds 1000

    Write-Host "== capture: image =="
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -File (Join-Path $PSScriptRoot "set-clipboard-image.ps1")
    Start-Sleep -Seconds 2

    Show-DbState "after capture"
    Write-Host "== rows =="
    $py = $Python
    if (-not $py) {
        $candidate = Get-Command python -ErrorAction SilentlyContinue
        if (-not $candidate) { $candidate = Get-Command py -ErrorAction SilentlyContinue }
        if ($candidate) { $py = $candidate.Source }
    }
    if ($py) {
        & $py (Join-Path $PSScriptRoot "inspect-db.py")
    } else {
        Write-Host "python was not found - skipping the database dump (pass -Python <path>)"
    }

    Write-Host "== media =="
    if (Test-Path "$data\media") {
        Get-ChildItem "$data\media" -Recurse -File | Select-Object FullName, Length | Format-Table -AutoSize
    }

    Write-Host "== app stderr =="
    if (Test-Path $errLog) { Get-Content $errLog -Tail 20 }
    Write-Host "== app stdout =="
    if (Test-Path $outLog) { Get-Content $outLog -Tail 20 }
}
finally {
    if ($proc -and -not $proc.HasExited) {
        Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
        Write-Host "== app stopped =="
    }
}
