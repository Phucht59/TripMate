param([switch]$WithEmulator,[switch]$WithWebBuild,[switch]$LowMemory)
. "$PSScriptRoot/common.ps1"
Assert-NoCredentialEnv
$lock=Require-Locks
Assert-ToolVersions $lock
if ($WithEmulator) {
    Require-LoopbackPortsFree
    if (Test-Path -LiteralPath $InteractiveMarker){throw 'Stop interactive demo before destructive ephemeral test run.'}
}
$runId=(Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssfffZ')
$runDir=Join-Path $EvidenceDir "foundation-$runId"
New-Item -ItemType Directory $runDir | Out-Null
$results=New-Object 'System.Collections.Generic.List[object]'
$ids=@('DART_ANALYZE','DART_UNIT_WIDGET','PYTHON_FIXTURE','B04_PIPELINE_TESTS','B04_PUBLICATION','B11_PIPELINE_TESTS','WEB_ASSETS','WEB_BUILD','FIRESTORE_RULES')
function Step([string]$Id,[string]$Dir,[string]$Exe,[string[]]$ArgsList) {
    Push-Location $Dir
    try {
        Write-Host "=== $Id ==="
        if(-not (Get-Command $Exe -ErrorAction SilentlyContinue)){throw "Missing executable: $Exe"}
        $global:LASTEXITCODE=$null
        & $Exe @ArgsList
        $exitCode=$LASTEXITCODE
        if($null -eq $exitCode){throw "No native exit code for $Id"}
        $status=if($exitCode -eq 0){'PASS'}else{'FAIL'}
        $results.Add([ordered]@{id=$Id; status=$status; exitCode=$exitCode})
        if($exitCode -ne 0){Write-Warning "$Id failed; inspect console output."}
    } catch {
        $results.Add([ordered]@{id=$Id;status='BLOCKED';reason='Invocation failed; inspect terminal.'})
    } finally {Pop-Location}
}
$oldPreference=$ErrorActionPreference
try {
    $ErrorActionPreference='Continue'
    Step 'DART_ANALYZE' (Join-Path $Root 'app') 'flutter' @('analyze','--no-pub')
    $testArgs = @('test','--no-pub')
    if ($LowMemory) { $testArgs += '--concurrency=1' }
    Step 'DART_UNIT_WIDGET' (Join-Path $Root 'app') 'flutter' $testArgs
    $py=Join-Path $Root 'data_pipeline/.venv/Scripts/python.exe'
    if(Test-Path $py){Step 'PYTHON_FIXTURE' (Join-Path $Root 'data_pipeline') $py @('verify_fixture.py')}else{$results.Add([ordered]@{id='PYTHON_FIXTURE';status='BLOCKED';reason='Missing pinned Python venv'})}
    if (Test-Path $py) {
        Step 'B04_PIPELINE_TESTS' (Join-Path $Root 'data_pipeline') $py @('-m','unittest','-v','test_b04')
        Step 'B04_PUBLICATION' (Join-Path $Root 'data_pipeline') $py @('publish_b04.py')
        Step 'B11_PIPELINE_TESTS' (Join-Path $Root 'data_pipeline') $py @('-m','unittest','-v','test_b11')
    } else {
        $results.Add([ordered]@{id='B04_PIPELINE_TESTS';status='BLOCKED';reason='Missing pinned Python venv'})
        $results.Add([ordered]@{id='B04_PUBLICATION';status='BLOCKED';reason='Missing pinned Python venv'})
        $results.Add([ordered]@{id='B11_PIPELINE_TESTS';status='BLOCKED';reason='Missing pinned Python venv'})
    }
    if($WithWebBuild){
        Step 'WEB_ASSETS' (Join-Path $Root 'firebase') 'node' @('prepare-web.mjs')
        if ($results[$results.Count - 1].status -eq 'PASS') {
            Step 'WEB_BUILD' (Join-Path $Root 'app') 'flutter' @('build','web','--no-pub','--no-web-resources-cdn','--no-wasm-dry-run','--optimization-level=1','--dart-define=TRIPMATE_MODE=LOCAL_FIXTURE')
        }
    }
    if($WithEmulator){
        Set-DemoEnv 'canonical-ephemeral'
        Step 'FIRESTORE_RULES' (Join-Path $Root 'firebase') (Firebase-Cli) @('emulators:exec','--only','auth,firestore','--project',$DemoProject,'--config','firebase.json','--non-interactive','node --test --test-concurrency=1 tests/rules.test.mjs tests/b04.test.mjs tests/b05.test.mjs tests/b06.test.mjs tests/b07.test.mjs tests/b08.test.mjs tests/b09.test.mjs tests/b10.test.mjs tests/b11.test.mjs tests/b12.test.mjs tests/b13.test.mjs')
    }
} finally {
    $ErrorActionPreference=$oldPreference
    foreach($id in $ids){if(-not ($results | Where-Object {$_.id -eq $id})){$results.Add([ordered]@{id=$id;status='NOT_RUN'})}}
    $lockAfter='UNCHANGED'
    try{$null=Require-Locks}catch{$lockAfter='DRIFT'}
    Push-Location $Root
    try {
        $commit=(& git rev-parse --verify -q HEAD | Out-String).Trim()
        if($LASTEXITCODE -ne 0 -or -not $commit){$commit='UNCOMMITTED'}
        $dirty=[bool]((& git status --porcelain | Out-String).Trim())
    } finally {Pop-Location}
    $receipt=[ordered]@{
        runId=$runId; mode='LOCAL_FIXTURE'; commit=$commit; dirty=$dirty;
        toolchainHash=(Get-FileHash (Join-Path $Root 'toolchain.lock.json') -Algorithm SHA256).Hash.ToLowerInvariant();
        b04ReleaseHash=if (Test-Path (Join-Path $Root 'data/staged/b04/current.json')) {(Get-FileHash (Join-Path $Root 'data/staged/b04/current.json') -Algorithm SHA256).Hash.ToLowerInvariant()};
        fixtureHash=(Get-FileHash (Join-Path $Root 'data/fixtures/foundation.json') -Algorithm SHA256).Hash.ToLowerInvariant();
        lockCheckAfter=$lockAfter; steps=@($results.ToArray());
        scope='Command exit results only. Parent AS/AX/DAT/ZT/UAT/SUAT/DC stay NOT_RUN until individually reviewed. No proof of external egress denial, real device, recovery or cloud.'
    }
    $receipt | ConvertTo-Json -Depth 8 | Set-Content -Encoding UTF8 (Join-Path $runDir 'receipt.json')
    Write-Host "Receipt: ../report/docs/evidence/foundation-$runId/receipt.json"
    if($lockAfter -eq 'DRIFT' -or ($results | Where-Object {$_.status -in @('FAIL','BLOCKED')})){throw 'Foundation checks did not complete cleanly. Review receipts; do not advance the gate.'}
}
