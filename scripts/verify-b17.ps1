. "$PSScriptRoot/common.ps1"
Assert-NoCredentialEnv
Assert-ToolVersions (Require-Locks)
Require-LoopbackPortsFree -Ports @(8080,9099,4000,4400,4500,7358)
if (Test-Path -LiteralPath $InteractiveMarker) { throw 'Stop the interactive demo before running B17 verification.' }
$chrome = if ($env:CHROME_EXECUTABLE) { $env:CHROME_EXECUTABLE } else {
    Join-Path $env:ProgramFiles 'Google/Chrome/Application/chrome.exe'
}
if (-not (Test-Path -LiteralPath $chrome -PathType Leaf)) { throw 'Set CHROME_EXECUTABLE to Chrome.' }
$id = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssfffZ')
$evidence = Join-Path $EvidenceDir "b17-$id"
$web = Join-Path $LocalDir "b17-web-$id"
$python = Join-Path $Root 'data_pipeline/.venv/Scripts/python.exe'
New-Item -ItemType Directory -Path $evidence | Out-Null
Invoke-Checked $python @((Join-Path $Root 'data_pipeline/publish_b04.py'))
Invoke-Checked node @((Join-Path $Root 'firebase/prepare-web.mjs'))
Push-Location (Join-Path $Root 'app')
try {
    Invoke-Checked flutter @('build','web','--no-pub','--no-web-resources-cdn','--no-wasm-dry-run',
        '--optimization-level=1','--pwa-strategy=none','--dart-define=TRIPMATE_MODE=LOCAL_FIXTURE',"--output=$web")
} finally { Pop-Location }

$settings = @{
    TRIPMATE_B17_EVIDENCE = $evidence
    TRIPMATE_B17_COMMIT = (& git -C $Root rev-parse HEAD).Trim()
    TRIPMATE_CATALOG = 'Fixture'
    CHROME_EXECUTABLE = $chrome
    CI = 'true'
    GCLOUD_PROJECT = $DemoProject
    TRIPMATE_RUN_KIND = 'interactive-demo'
    FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
    FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
}
$prior = @{}
$site = $null
try {
    foreach ($entry in $settings.GetEnumerator()) {
        $prior[$entry.Key] = [Environment]::GetEnvironmentVariable($entry.Key, 'Process')
        [Environment]::SetEnvironmentVariable($entry.Key, $entry.Value, 'Process')
    }
    $site = Start-Process -FilePath $python -WindowStyle Hidden -PassThru -WorkingDirectory $web `
        -ArgumentList @('-m','http.server','7358','--bind','127.0.0.1') `
        -RedirectStandardOutput (Join-Path $evidence 'http.log') `
        -RedirectStandardError (Join-Path $evidence 'http-errors.log')
    $timer = [Diagnostics.Stopwatch]::StartNew()
    while (-not (Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort 7358 -State Listen -ErrorAction SilentlyContinue)) {
        if ($site.HasExited -or $timer.Elapsed.TotalSeconds -ge 15) { throw 'Loopback web server unavailable.' }
        Start-Sleep -Milliseconds 250
    }
    Push-Location (Join-Path $Root 'firebase')
    try {
        Invoke-Checked (Firebase-Cli) @('emulators:exec','--only','auth,firestore','--project',$DemoProject,
            '--config','firebase.json','--non-interactive','node tests/browser/accounts.mjs')
    } finally { Pop-Location }
    Write-Host "Receipt: $evidence/receipt.json"
} finally {
    if ($site -and -not $site.HasExited) { Stop-Process -Id $site.Id -ErrorAction SilentlyContinue }
    foreach ($entry in $prior.GetEnumerator()) {
        [Environment]::SetEnvironmentVariable($entry.Key, $entry.Value, 'Process')
    }
}
