param([ValidateSet('Preview','Fixture','Emulator')][string]$Mode='Preview', [ValidateSet('Web','AndroidEmulator')][string]$Target='Web',[string]$AndroidDeviceId='', [switch]$LowMemory)
. "$PSScriptRoot/common.ps1"
Assert-NoCredentialEnv
$lock=Require-Locks
Assert-ToolVersions $lock
if ($Mode -eq 'Emulator') {
    Require-LoopbackPortsFree
    $marker=Join-Path $LocalDir 'interactive-demo.pid'
    if (Test-Path $marker) {throw 'Interactive marker exists. Check processes and ports before manually removing a stale marker.'}
    Set-DemoEnv 'interactive-demo'
    if ($LowMemory) {
        $env:JAVA_TOOL_OPTIONS = '-Xms64m -Xmx384m -XX:ActiveProcessorCount=2'
    }
    Set-Content -Encoding ASCII $marker $PID
    Push-Location (Join-Path $Root 'firebase')
    $editWorker = $null
    try {
        $editWorker = Start-Process (Get-Command node).Source -WindowStyle Hidden -PassThru `
            -WorkingDirectory (Get-Location).Path -ArgumentList 'editor-b06.mjs' `
            -RedirectStandardOutput (Join-Path $LocalDir 'edit-worker.stdout.log') `
            -RedirectStandardError (Join-Path $LocalDir 'edit-worker.stderr.log')
        Invoke-Checked (Firebase-Cli) @('emulators:start','--only','auth,firestore','--project',$DemoProject,'--config','firebase.json','--non-interactive')
    } finally {
        if ($editWorker -and !$editWorker.HasExited) { Stop-Process -Id $editWorker.Id }
        Pop-Location
        Remove-Item $marker -ErrorAction SilentlyContinue
    }
    return
}
$define=if($Mode -eq 'Preview'){'LOCAL_UI_PREVIEW'}else{'LOCAL_FIXTURE'}
$hostValue='127.0.0.1'
if ($Mode -eq 'Fixture') {
    if(-not (Test-Path (Join-Path $LocalDir 'interactive-demo.pid'))){throw 'Start local emulator in another terminal and seed it first.'}
    foreach($p in @(9099,8080)) {if(-not (Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue)){throw "Emulator port $p not listening."}}
}
if ($Target -eq 'Web') {
    Invoke-Checked node @((Join-Path $Root 'firebase/prepare-web.mjs'))
    $argsList=@('run','-d','chrome','--web-hostname','127.0.0.1','--web-port','7357','--no-pub','--no-web-resources-cdn')
} else {
    if ($AndroidDeviceId -notmatch '^emulator-\d+$') {throw 'Specify an existing Android emulator ID from flutter devices. Physical phone/ADB reverse not admitted by this script.'}
    $hostValue='10.0.2.2'
    $argsList=@('run','-d',$AndroidDeviceId,'--no-pub')
}
Push-Location (Join-Path $Root 'app')
try {Invoke-Checked flutter ($argsList+@("--dart-define=TRIPMATE_MODE=$define","--dart-define=TRIPMATE_HOST=$hostValue"))} finally {Pop-Location}
