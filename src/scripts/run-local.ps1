param(
    [ValidateSet('Dev','Preview','Fixture','Emulator')][string]$Mode = 'Preview',
    [ValidateSet('Web','AndroidEmulator')][string]$Target = 'Web',
    [string]$AndroidDeviceId = '',
    [switch]$LowMemory,
    [switch]$Seed,
    [ValidateSet('Auto','Fixture','Singapore','SingaporeWebV1')][string]$Catalog='Auto'
)
. "$PSScriptRoot/common.ps1"

if ($Seed -and $Mode -ne 'Fixture') { throw '-Seed is available with -Mode Fixture. Dev seeds automatically.' }
if ($Catalog -ne 'Auto' -and $Mode -ne 'Dev' -and -not $Seed) { throw '-Catalog is available with -Mode Dev or -Mode Fixture -Seed.' }
if ($Mode -eq 'Dev' -and $Target -ne 'Web') {
    throw 'Dev launches Chrome. For Android, start Emulator and then run Fixture in a separate terminal.'
}
if ($Mode -ne 'Emulator' -and $Target -eq 'AndroidEmulator' -and $AndroidDeviceId -notmatch '^emulator-[0-9]+\z') {
    throw 'Specify a running Android emulator ID from flutter devices, such as emulator-5554.'
}
Assert-NoCredentialEnv
$lock = Require-Locks
Assert-ToolVersions $lock

if ($Mode -ne 'Emulator' -and $Target -eq 'Web') {
    Require-LoopbackPortsFree -Ports 7357
}

if ($Mode -in @('Dev','Emulator')) {
    Require-LoopbackPortsFree
    $firebaseCli = Firebase-Cli
    $firebaseArgs = @('--only','auth,firestore','--project',$DemoProject,'--config','firebase.json','--non-interactive')
    if ($Mode -eq 'Dev') {
        # The pinned CLI runs this command from firebase/ after both emulators are ready.
        $powerShell = if ($PSVersionTable.PSEdition -eq 'Desktop') { 'powershell.exe' } else { 'pwsh.exe' }
        $fixtureCommand = "$powerShell -NoProfile -ExecutionPolicy Bypass -File ../scripts/run-local.ps1 -Mode Fixture -Seed -Target Web -Catalog $Catalog"
        $firebaseArgs = @('emulators:exec') + $firebaseArgs + @($fixtureCommand)
    } else {
        $firebaseArgs = @('emulators:start') + $firebaseArgs
    }
    # Create without -Force so a parallel launch cannot replace this session's PID.
    if (Test-Path -LiteralPath $InteractiveMarker) {
        throw 'Interactive marker exists. Check processes and ports before manually removing a stale marker.'
    }
    $originalPath = $env:Path
    $originalJavaOptions = $env:JAVA_TOOL_OPTIONS
    Push-Location (Join-Path $Root 'firebase')
    try {
        New-Item -ItemType File -Path $InteractiveMarker -Value ([string]$PID) | Out-Null
        $editWorker = $null
        try {
            Set-DemoEnv 'interactive-demo'
            if ($LowMemory) { $env:JAVA_TOOL_OPTIONS = '-Xms64m -Xmx384m -XX:ActiveProcessorCount=2' }
            $editWorker = Start-Process (Get-Command node).Source -WindowStyle Hidden -PassThru `
                -WorkingDirectory (Get-Location).Path -ArgumentList 'editor-b06.mjs' `
                -RedirectStandardOutput (Join-Path $LocalDir 'edit-worker.stdout.log') `
                -RedirectStandardError (Join-Path $LocalDir 'edit-worker.stderr.log')
            if ($Mode -eq 'Dev') { $env:Path = "$PSHOME;$originalPath" }
            Invoke-Checked $firebaseCli $firebaseArgs
        } finally {
            try {
                if ($editWorker -and !$editWorker.HasExited) { Stop-Process -Id $editWorker.Id }
            } finally {
                Remove-Item -LiteralPath $InteractiveMarker
            }
        }
    } finally {
        $env:Path = $originalPath
        if ($LowMemory) { $env:JAVA_TOOL_OPTIONS = $originalJavaOptions }
        Pop-Location
    }
    return
}

$define = 'LOCAL_UI_PREVIEW'
if ($Mode -eq 'Fixture') {
    $define = 'LOCAL_FIXTURE'
    if ($Seed) { & "$PSScriptRoot/seed.ps1" -Catalog $Catalog } else { Require-InteractiveDemo }
}

if ($Target -eq 'Web') {
    Invoke-Checked node @((Join-Path $Root 'firebase/prepare-web.mjs'))
    $hostValue = '127.0.0.1'
    $argsList = @('run','-d','chrome','--web-hostname',$hostValue,'--web-port','7357','--no-pub','--no-web-resources-cdn')
} else {
    $hostValue = '10.0.2.2'
    $argsList = @('run','-d',$AndroidDeviceId,'--no-pub')
}
Push-Location (Join-Path $Root 'app')
try {
    Invoke-Checked flutter ($argsList + @("--dart-define=TRIPMATE_MODE=$define","--dart-define=TRIPMATE_HOST=$hostValue"))
} finally {
    Pop-Location
}
