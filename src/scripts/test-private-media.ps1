param([ValidateSet('Chrome', 'Edge')][string]$Browser = 'Chrome')
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
$preview = $null
$keys = @('TRIPMATE_RUN_KIND', 'GCLOUD_PROJECT', 'FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST', 'FIREBASE_STORAGE_EMULATOR_HOST', 'TRIPMATE_FFMPEG_PATH', 'TRIPMATE_FFPROBE_PATH', 'CHROME_EXECUTABLE', 'TRIPMATE_PRIVATE_MEDIA_RUN')
$saved = @{}
foreach ($key in $keys) { $saved[$key] = [Environment]::GetEnvironmentVariable($key, 'Process') }
try {
    . .\.local\activate.ps1
    $ports = @(7415, 7416, 8080, 9099, 9199, 9445, 9455)
    $occupied = Get-NetTCPConnection -LocalPort $ports -State Listen -ErrorAction SilentlyContinue
    if ($occupied) { throw "Test ports already in use: $($occupied.LocalPort -join ', '). No service was changed." }
    $directory = Join-Path $root ('.local/private-media-test-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
    New-Item -ItemType Directory -Path $directory | Out-Null
    Copy-Item firebase/firestore.rules (Join-Path $directory 'firestore.rules')
    Copy-Item firebase/afterglow-media/storage.rules (Join-Path $directory 'storage.rules')
    $config = @{ firestore = @{ rules = 'firestore.rules' }; storage = @{ rules = 'storage.rules' }; emulators = @{
        auth = @{ host = '127.0.0.1'; port = 9099 }; firestore = @{ host = '127.0.0.1'; port = 8080 };
        storage = @{ host = '127.0.0.1'; port = 9199 }; hub = @{ host = '127.0.0.1'; port = 9445 };
        logging = @{ host = '127.0.0.1'; port = 9455 }; ui = @{ enabled = $false }
    } }
    $configPath = Join-Path $directory 'firebase.json'
    [IO.File]::WriteAllText($configPath, ($config | ConvertTo-Json -Depth 8))
    $env:TRIPMATE_RUN_KIND = 'canonical-ephemeral'
    $env:GCLOUD_PROJECT = 'demo-tripmate-foundation'
    $env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
    $env:FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
    $env:FIREBASE_STORAGE_EMULATOR_HOST = '127.0.0.1:9199'
    $env:TRIPMATE_PRIVATE_MEDIA_RUN = [guid]::NewGuid().ToString('N')
    $toolsDir = Join-Path $root '.local/afterglow-media-tools/ffmpeg-9.1-essentials_build/bin'
    $env:TRIPMATE_FFMPEG_PATH = (Resolve-Path (Join-Path $toolsDir 'ffmpeg.exe')).Path
    $env:TRIPMATE_FFPROBE_PATH = (Resolve-Path (Join-Path $toolsDir 'ffprobe.exe')).Path
    $env:CHROME_EXECUTABLE = if ($Browser -eq 'Edge') { Join-Path ${env:ProgramFiles(x86)} 'Microsoft/Edge/Application/msedge.exe' } else { Join-Path $env:ProgramFiles 'Google/Chrome/Application/chrome.exe' }
    if (!(Test-Path 'app/build/afterglow-offline/index.html')) { throw 'Build the Afterglow offline preview first.' }
    $preview = Start-Process -FilePath 'python' -ArgumentList @('-m', 'http.server', '7415', '--bind', '127.0.0.1', '--directory', 'app/build/afterglow-offline') -WorkingDirectory $root -WindowStyle Hidden -PassThru
    & node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore,storage --config $configPath 'node --test firebase/tests/afterglow-private-media.test.mjs'
    if ($LASTEXITCODE -ne 0) { throw 'Private media test failed.' }
    Write-Output "Private media test passed on $Browser. Configuration: $configPath"
} finally {
    if ($preview -and !$preview.HasExited) { Stop-Process -Id $preview.Id }
    foreach ($key in $keys) { [Environment]::SetEnvironmentVariable($key, $saved[$key], 'Process') }
    Pop-Location
}
