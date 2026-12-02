param([string]$BaselineBuild)
. "$PSScriptRoot/common.ps1"
Assert-ToolVersions (Require-Locks)
Assert-NoCredentialEnv
$reserved = Get-NetTCPConnection -State Listen -LocalPort 8742,8743 -ErrorAction SilentlyContinue |
    Where-Object LocalAddress -In @('127.0.0.1','0.0.0.0','::','::ffff:127.0.0.1')
if ($reserved) { throw 'The B14 loopback test ports are in use.' }
$build = (Get-Content -Raw -LiteralPath (Join-Path $LocalDir 'b14/build-path.txt')).Trim()
$chrome = if ($env:CHROME_EXECUTABLE) { $env:CHROME_EXECUTABLE } else {
    Join-Path $env:ProgramFiles 'Google/Chrome/Application/chrome.exe'
}
$id = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssfffZ')
$evidence = Join-Path $EvidenceDir "b14-$id"
New-Item -ItemType Directory -Path $evidence | Out-Null
$commit = (& git -C $Root rev-parse HEAD).Trim()
$clean = -not [bool](& git -C $Root status --porcelain)
$log = Join-Path $evidence 'flutter.log'
Push-Location (Join-Path $Root 'app')
try {
    & flutter test --no-pub --reporter expanded | Tee-Object -FilePath $log
    if ($LASTEXITCODE -ne 0) { throw 'Flutter regression failed.' }
} finally { Pop-Location }
& "$PSScriptRoot/serve-b14.ps1" -Address 127.0.0.1 -CertificateOnly
$tls = Join-Path $env:LOCALAPPDATA 'TripMate/B14/127.0.0.1'
$browserArgs = @((Join-Path $PSScriptRoot 'b14/verify.mjs'),$build,$tls,$evidence,$chrome,$commit)
if ($BaselineBuild) { $browserArgs += (Resolve-Path -LiteralPath $BaselineBuild).Path }
Invoke-Checked 'node' $browserArgs
$passed = Select-String -LiteralPath $log -Pattern '\+(\d+): All tests passed!'
if (-not $passed) { throw 'Flutter results could not be counted.' }
if ((& git -C $Root rev-parse HEAD).Trim() -ne $commit -or
    (-not [bool](& git -C $Root status --porcelain)) -ne $clean) { throw 'Checkout changed during B14 verification.' }
$browser = Join-Path $evidence 'browser-receipt.json'
$artifact = Get-Content -Raw -LiteralPath (Join-Path $build 'b14-build.json') | ConvertFrom-Json
[ordered]@{result='PASS'; commit=$commit; gitClean=$clean; buildVersion=$artifact.version; appShellBytes=$artifact.bytes;
    flutterTests=[int]$passed.Matches[0].Groups[1].Value;
    flutterLogSha256=(Get-FileHash $log).Hash.ToLowerInvariant();
    browserReceiptSha256=(Get-FileHash $browser).Hash.ToLowerInvariant();
    safariOnIPhone='NOT_RUN'; acceptancePromoted=0; historicalAcceptanceNotRun=128; cloudMutations=0
} | ConvertTo-Json | Set-Content -Encoding utf8 -LiteralPath (Join-Path $evidence 'receipt.json')
Write-Host "B14 evidence $evidence"
