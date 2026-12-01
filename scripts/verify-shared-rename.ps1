param([switch]$ClosedSandbox)

. "$PSScriptRoot/common.ps1"
Assert-NoCredentialEnv
$lock = Require-Locks
Assert-ToolVersions $lock
Require-LoopbackPortsFree @(8080,9099,4000,4400,4500,7358)
$chrome = if ($env:CHROME_EXECUTABLE) { $env:CHROME_EXECUTABLE } else {
    Join-Path $env:ProgramFiles 'Google/Chrome/Application/chrome.exe'
}
if (-not (Test-Path -LiteralPath $chrome -PathType Leaf)) {
    throw 'Set CHROME_EXECUTABLE to the installed Chrome executable.'
}

$firebase = Join-Path $Root 'firebase'
$project = 'tripmate-unprovisioned-test'
$py = Join-Path $Root 'data_pipeline/.venv/Scripts/python.exe'
$runId = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssfffZ')
$runDir = Join-Path $EvidenceDir "b13b-shared-$runId"
New-Item -ItemType Directory -Path $runDir | Out-Null
Push-Location (Join-Path $firebase 'tests/browser')
try { Invoke-Checked 'npm.cmd' @('ci','--no-audit','--no-fund') }
finally { Pop-Location }

if ($ClosedSandbox) {
    & "$PSScriptRoot/build-sandbox.ps1" -Project $project
    $web = Join-Path $Root 'app/build/cloud-sandbox'
} else {
    if (Test-Path -LiteralPath $InteractiveMarker) {
        throw 'Stop the interactive fixture session before running the shared rename test.'
    }
    Push-Location (Join-Path $Root 'data_pipeline')
    try { Invoke-Checked $py @('publish_b04.py') }
    finally { Pop-Location }
    Push-Location $firebase
    try { Invoke-Checked 'node' @('prepare-web.mjs') }
    finally { Pop-Location }
    $web = Join-Path $LocalDir 'b13b-shared-web'
    Push-Location (Join-Path $Root 'app')
    try {
        Invoke-Checked 'flutter' @('build','web','--no-pub','--no-web-resources-cdn',
            '--no-wasm-dry-run','--optimization-level=1',
            '--target=tool/shared_rename_emulator.dart',"--output=$web")
    } finally { Pop-Location }
}

$settings = @{
    TRIPMATE_SHARED_SMOKE_DIR = $runDir
    CHROME_EXECUTABLE = $chrome
    CI = 'true'
    NO_UPDATE_NOTIFIER = '1'
    HTTP_PROXY = 'http://127.0.0.1:1'
    HTTPS_PROXY = 'http://127.0.0.1:1'
    NO_PROXY = '127.0.0.1,localhost'
    NODE_USE_ENV_PROXY = '1'
}
$prior = @{}
$site = $null
try {
    foreach ($entry in $settings.GetEnumerator()) {
        $prior[$entry.Key] = [Environment]::GetEnvironmentVariable($entry.Key, 'Process')
        [Environment]::SetEnvironmentVariable($entry.Key, $entry.Value, 'Process')
    }
    $site = Start-Process -FilePath $py -WindowStyle Hidden -PassThru -WorkingDirectory $web `
        -ArgumentList @('-m','http.server','7358','--bind','127.0.0.1') `
        -RedirectStandardOutput (Join-Path $runDir 'http.log') `
        -RedirectStandardError (Join-Path $runDir 'http-errors.log')
    $timer = [Diagnostics.Stopwatch]::StartNew()
    while (-not (Get-NetTCPConnection -LocalPort 7358 -State Listen -ErrorAction SilentlyContinue)) {
        if ($site.HasExited -or $timer.Elapsed.TotalSeconds -ge 20) { throw 'Loopback web server unavailable.' }
        Start-Sleep -Milliseconds 250
    }
    Push-Location $firebase
    try {
        if ($ClosedSandbox) {
            Invoke-Checked 'node' @('tests/browser/shared-rename.mjs','--closed')
        } else {
            Invoke-Checked (Firebase-Cli) @('emulators:exec','--only','auth,firestore',
                '--project',$project,'--config','firebase.json','--non-interactive',
                'node tests/browser/shared-rename.mjs')
        }
    } finally { Pop-Location }
    Write-Host "Receipt: $runDir/receipt.json"
} finally {
    if ($site -and -not $site.HasExited) { Stop-Process -Id $site.Id -ErrorAction SilentlyContinue }
    foreach ($entry in $prior.GetEnumerator()) {
        [Environment]::SetEnvironmentVariable($entry.Key, $entry.Value, 'Process')
    }
}
