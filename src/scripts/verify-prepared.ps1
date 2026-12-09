. "$PSScriptRoot/common.ps1"
Assert-NoCredentialEnv
$lock = Require-Locks
Assert-ToolVersions $lock
Require-LoopbackPortsFree
$runId = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssfffZ')
$runDir = Join-Path $EvidenceDir "b08-process-$runId"
New-Item -ItemType Directory $runDir | Out-Null
$results = [ordered]@{}
$commit = (git -C $Root rev-parse HEAD).Trim()
$dirty = [bool](git -C $Root status --porcelain)
Push-Location (Join-Path $Root 'app')
try {
    foreach ($phase in @('prepare','interrupt','open','render')) {
        $argsList = @(
            'test','--no-pub','--reporter','expanded','test/b08_offline_test.dart',
            "--dart-define=B08_EVIDENCE_DIR=$runDir"
        )
        if ($phase -eq 'render') { $argsList += @('--plain-name','B08-W01') }
        else { $argsList += "--dart-define=B08_PROCESS=$phase" }
        & flutter @argsList *> (Join-Path $runDir "$phase.log")
        $exitCode = $LASTEXITCODE
        if ($phase -eq 'interrupt') {
            $passed = $exitCode -ne 0 -and (Test-Path -LiteralPath (Join-Path $runDir 'interrupt-at-stage.txt'))
        } else {
            $passed = $exitCode -eq 0
        }
        $results[$phase] = [ordered]@{exitCode=$exitCode; verified=$passed}
        if (-not $passed) { throw "Prepared storage phase $phase failed. See $runDir." }
    }
} finally {
    Pop-Location
    [ordered]@{
        commit=$commit
        dirty=$dirty
        results=$results
        scope='Separate Windows Flutter test processes with SQLite and a fixture protector, plus the Flutter widget render. Device Keystore and physical-phone acceptance require their own evidence.'
    } | ConvertTo-Json -Depth 6 | Set-Content -Encoding utf8 (Join-Path $runDir 'receipt.json')
    Write-Host "Prepared storage receipt: ../report/docs/evidence/b08-process-$runId/receipt.json"
}
