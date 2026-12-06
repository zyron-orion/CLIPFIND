# Puts a bitmap on the Windows clipboard. Must run in an STA process:
#   powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -File scripts/set-clipboard-image.ps1 [-Path image.png]
param(
    [string]$Path = ""
)

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

if ($Path -ne "" -and (Test-Path $Path)) {
    $bitmap = [System.Drawing.Image]::FromFile((Resolve-Path $Path))
} else {
    $bitmap = New-Object System.Drawing.Bitmap 160, 120
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.Clear([System.Drawing.Color]::FromArgb(30, 180, 120))
    $graphics.FillEllipse([System.Drawing.Brushes]::White, 24, 24, 64, 64)
    $graphics.Dispose()
}

for ($attempt = 0; $attempt -lt 6; $attempt++) {
    try {
        [System.Windows.Forms.Clipboard]::SetImage($bitmap)
        Write-Host "image placed on clipboard"
        break
    } catch {
        Start-Sleep -Milliseconds 150
    }
}
Start-Sleep -Milliseconds 400
