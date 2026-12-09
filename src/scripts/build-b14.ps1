. "$PSScriptRoot/common.ps1"
$lock = Require-Locks
Assert-ToolVersions $lock
Assert-NoCredentialEnv
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssfffZ')
$output = Join-Path $Root "app/build/b14-$stamp"
$catalog = Join-Path $Root 'data/staged/b11'
if (-not (Test-Path -LiteralPath (Join-Path $catalog 'current.json'))) {
    throw 'Run the B11 acquire and publish commands before building the local preview.'
}
Push-Location (Join-Path $Root 'app')
try {
    Invoke-Checked 'flutter' @('build','web','--no-pub','--no-web-resources-cdn',
        '--no-wasm-dry-run','--pwa-strategy=none','--target=lib/main_b14.dart',"--output=$output")
} finally { Pop-Location }
Invoke-Checked 'node' @((Join-Path $PSScriptRoot 'b14/package.mjs'),$output,$catalog)
$pilot = Join-Path $LocalDir 'b14'
New-Item -ItemType Directory -Force -Path $pilot | Out-Null
Set-Content -LiteralPath (Join-Path $pilot 'build-path.txt') -Value $output -Encoding utf8
Write-Host "B14 build $output"
