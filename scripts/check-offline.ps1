# Fails the build if the application gains any networking surface, or if the
# installer stops being able to run without an internet connection.
#
#   powershell -ExecutionPolicy Bypass -File scripts/check-offline.ps1
#
# Exit code 0 = fully offline, 1 = something needs attention.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$failures = New-Object System.Collections.Generic.List[string]

# 1) No HTTP/socket crates in the backend dependencies.
$cargo = Get-Content (Join-Path $root "src-tauri\Cargo.toml") -Raw
$forbiddenCrates = @(
    "reqwest", "hyper", "ureq", "surf", "isahc", "awc", "curl",
    "websocket", "tungstenite", "tiny_http", "rustls", "native-tls"
)
foreach ($crate in $forbiddenCrates) {
    if ($cargo -match "(?m)^\s*$([regex]::Escape($crate))\s*=") {
        $failures.Add("src-tauri/Cargo.toml depends on '$crate'")
    }
}

# 2) No network APIs in the frontend.
$frontend = Get-ChildItem (Join-Path $root "src") -Recurse -Include *.ts, *.tsx, *.js, *.jsx -ErrorAction SilentlyContinue
$frontendPatterns = @('fetch\(', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'sendBeacon', 'axios')
foreach ($file in $frontend) {
    $text = Get-Content $file.FullName -Raw
    foreach ($pattern in $frontendPatterns) {
        if ($text -match $pattern) {
            $failures.Add("$($file.Name) uses $pattern")
        }
    }
}

# 3) No socket/HTTP APIs in the Rust sources.
$rust = Get-ChildItem (Join-Path $root "src-tauri\src") -Recurse -Include *.rs -ErrorAction SilentlyContinue
$rustPatterns = @('TcpStream', 'UdpSocket', 'reqwest::', 'hyper::', 'std::net::', 'tokio::net::')
foreach ($file in $rust) {
    $text = Get-Content $file.FullName -Raw
    foreach ($pattern in $rustPatterns) {
        if ($text.Contains($pattern)) {
            $failures.Add("$($file.Name) uses $pattern")
        }
    }
}

# 4) The webview must only be allowed to talk to the local IPC bridge.
$configPath = Join-Path $root "src-tauri\tauri.conf.json"
$config = Get-Content $configPath -Raw
if ($config -notmatch '"csp"') {
    $failures.Add("tauri.conf.json has no CSP")
}
else {
    $match = [regex]::Match($config, 'connect-src\s+([^;"]+)')
    if (-not $match.Success) {
        $failures.Add("CSP has no connect-src directive")
    }
    else {
        $allowed = @("'self'", "ipc:", "http://ipc.localhost")
        foreach ($token in ($match.Groups[1].Value -split '\s+')) {
            if ($token -and ($allowed -notcontains $token)) {
                $failures.Add("CSP connect-src allows '$token'")
            }
        }
    }
}

# 5) The installer must embed the WebView2 runtime instead of downloading it.
if ($config -notmatch '"offlineInstaller"') {
    $failures.Add("webviewInstallMode is not 'offlineInstaller' (installing would need internet)")
}

# 6) No automatic-update / telemetry plugins.
$plugins = @("tauri-plugin-updater", "tauri-plugin-http", "tauri-plugin-sentry")
foreach ($plugin in $plugins) {
    if ($cargo -match "(?m)^\s*$([regex]::Escape($plugin))\s*=") {
        $failures.Add("src-tauri/Cargo.toml depends on '$plugin'")
    }
}

if ($failures.Count -gt 0) {
    Write-Host "OFFLINE CHECK FAILED - the app is no longer guaranteed to work offline:" -ForegroundColor Red
    foreach ($failure in $failures) { Write-Host "  - $failure" -ForegroundColor Red }
    exit 1
}

Write-Host "Offline check passed." -ForegroundColor Green
Write-Host "  - no HTTP/socket code in Rust or TypeScript"
Write-Host "  - CSP connect-src limited to the local IPC bridge"
Write-Host "  - installer embeds the WebView2 runtime (no download needed)"
exit 0
