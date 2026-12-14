# Rebuild js/bundle.js (app + scene + three.js + QR encoder in one file).
# Optionally bump the ?v= cache token in index.html first.
param(
  [string]$Version
)

$root = Split-Path -Parent $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding($false)

if ($Version) {
  $file = Join-Path $root 'index.html'
  # 必须按 UTF-8 读写，PowerShell 5.1 的默认编码会把中文读坏。
  $text = [IO.File]::ReadAllText($file, [Text.Encoding]::UTF8)
  $text = [regex]::Replace($text, '\?v=[0-9a-zA-Z]+', "?v=$Version")
  [IO.File]::WriteAllText($file, $text, $utf8)
}

$es = Join-Path $env:TEMP 'esbuild-win\package\esbuild.exe'
if (-not (Test-Path $es)) {
  $dir = Join-Path $env:TEMP 'esbuild-win'
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $tgz = Join-Path $env:TEMP 'esbuild.tgz'
  curl.exe -sL --max-time 120 'https://registry.npmmirror.com/@esbuild/win32-x64/-/win32-x64-0.21.5.tgz' -o $tgz
  tar -xzf $tgz -C $dir
}

$app = Join-Path $root 'js\app.js'
$out = Join-Path $root 'js\bundle.js'
& $es $app --bundle --minify --format=iife --target=es2019 "--outfile=$out" --log-level=warning
if ($LASTEXITCODE -ne 0) { throw 'esbuild failed' }

Write-Output "bundle -> js/bundle.js"
