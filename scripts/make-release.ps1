# Builds the files that go on a GitHub release page.
#
#   pwsh -File scripts/make-release.ps1 -Version 1.0.0
#
# Expects `npm run app:build` (or an equivalent release build) to have produced
# the artifacts in .\release\. Creates .\dist-release\ with:
#   * CLIPFIND_<version>_portable.zip   (exe + WebView2Loader.dll)
#   * the NSIS installer (copied)
#   * SHA256SUMS.txt
# and prints the `gh release create` command to publish them.

param(
    [Parameter(Mandatory = $true)][string]$Version
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$releaseDir = Join-Path $root "release"
$outDir = Join-Path $root "dist-release"

$exe = Join-Path $releaseDir "CLIPFIND.exe"
$loader = Join-Path $releaseDir "WebView2Loader.dll"
$installers = @(Get-ChildItem $releaseDir -Filter "CLIPFIND_$($Version)_*.exe" -ErrorAction SilentlyContinue)

if (-not (Test-Path $exe) -or -not (Test-Path $loader) -or $installers.Count -eq 0) {
    throw "missing artifacts - run 'npm run app:build' (and the offline build) first"
}

if (Test-Path $outDir) { Remove-Item -Recurse -Force $outDir }
$portable = Join-Path $outDir "portable"
New-Item -ItemType Directory -Force -Path $portable | Out-Null

Copy-Item $exe (Join-Path $portable "CLIPFIND.exe")
Copy-Item $loader (Join-Path $portable "WebView2Loader.dll")

$zip = Join-Path $outDir "CLIPFIND_$($Version)_portable.zip"
Compress-Archive -Path (Join-Path $portable "*") -DestinationPath $zip
Remove-Item -Recurse -Force $portable

foreach ($installer in $installers) {
    Copy-Item $installer.FullName (Join-Path $outDir $installer.Name)
}

$artifacts = Get-ChildItem $outDir -File | Sort-Object Name
$lines = foreach ($file in $artifacts) {
    $hash = (Get-FileHash $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $($file.Name)"
}
Set-Content -Path (Join-Path $outDir "SHA256SUMS.txt") -Value $lines -Encoding UTF8

Write-Host ""
Write-Host "Release files ready in dist-release/:" -ForegroundColor Green
$artifacts | ForEach-Object { "  {0}  ({1:N1} MB)" -f $_.Name, ($_.Length / 1MB) }
Write-Host "  SHA256SUMS.txt"

Write-Host ""
Write-Host "Publish with the GitHub CLI:" -ForegroundColor Cyan
Write-Host "  gh release create v$Version .\dist-release\* --title `"CLIPFIND $Version`" --notes-file CHANGELOG.md --draft"
Write-Host ""
Write-Host "Or let CI do it (draft release with the same assets):" -ForegroundColor Cyan
Write-Host "  git tag v$Version && git push origin v$Version"
