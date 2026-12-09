param([ValidatePattern('^b13e-[a-zA-Z0-9-]+$')][string]$RunId)
. "$PSScriptRoot/common.ps1"
Assert-NoCredentialEnv
$lock = Require-Locks
Assert-ToolVersions $lock
if (-not $RunId) { $RunId = 'b13e-tests-' + (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssfffZ') }
$runDir = Join-Path $EvidenceDir $RunId
New-Item -ItemType Directory -Path $runDir | Out-Null
$checks = @(
    @{name='node'; dir=$Root; exe='node'; args=@('--test','--test-reporter=tap','firebase/tests/b13e.test.mjs')},
    @{name='flutter-analysis'; dir=(Join-Path $Root 'app'); exe='flutter'; args=@('analyze','--no-pub')},
    @{name='flutter-runtime'; dir=(Join-Path $Root 'app'); exe='flutter'; args=@('test','--no-pub','--reporter=expanded','test/b13_sync_test.dart')}
)
$commit = (& git -C $Root rev-parse HEAD | Out-String).Trim()
$dirty = [bool]((& git -C $Root status --porcelain | Out-String).Trim())
$statuses = @()
foreach ($check in $checks) {
    Push-Location $check.dir
    try {
        $argsList = $check.args
        $exe = $check.exe
        $log = Join-Path $runDir ($check.name + '.log')
        & $exe @argsList 2>&1 | Tee-Object -FilePath $log
        $exit = $LASTEXITCODE
        $receipt = [ordered]@{
            group=$check.name; scope='LOCAL_WITHOUT_EMULATOR'; result=if ($exit -eq 0) {'PASS'} else {'FAIL'};
            exitCode=$exit; commit=$commit; dirty=$dirty; command=@($exe) + $argsList;
            logSha256=(Get-FileHash -LiteralPath $log -Algorithm SHA256).Hash.ToLowerInvariant();
            toolchainLockSha256=(Get-FileHash -LiteralPath (Join-Path $Root 'toolchain.lock.json') -Algorithm SHA256).Hash.ToLowerInvariant();
            historicalAcceptanceNotRun=128; cloudMutations=0
        }
        $receipt | ConvertTo-Json -Depth 5 | Set-Content -Encoding utf8 (Join-Path $runDir ($check.name + '.json'))
        $statuses += $exit
    } finally { Pop-Location }
}
Write-Host "B13E outside-Emulator receipts: $runDir"
if ($statuses | Where-Object { $_ -ne 0 }) { throw 'B13E local verification failed.' }
