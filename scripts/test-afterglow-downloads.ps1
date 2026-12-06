param(
    [ValidateRange(1024,65535)][int]$PreviewPort = 7418,
    [ValidateSet('Chrome', 'Edge')][string]$Browser = 'Chrome'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$activate = Join-Path $root '.local/activate.ps1'
if (Test-Path -LiteralPath $activate) { . $activate }
$previousBrowser = $env:CHROME_EXECUTABLE
if ($Browser -eq 'Edge') {
    $env:CHROME_EXECUTABLE = Join-Path ${env:ProgramFiles(x86)} 'Microsoft/Edge/Application/msedge.exe'
}

Push-Location $root
try {
    $evidence = '.local/afterglow-offline-manager/' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff')
    $fixtureDirectory = (New-Item -ItemType Directory -Force -Path $evidence).FullName
    $authPort = 9198
    $firestorePort = 8182
    Copy-Item -LiteralPath 'firebase/firestore.rules' -Destination (Join-Path $fixtureDirectory 'firestore.rules')
    Copy-Item -LiteralPath 'firebase/firestore.indexes.json' -Destination (Join-Path $fixtureDirectory 'firestore.indexes.json')
    $config = [ordered]@{
        firestore = @{ rules = 'firestore.rules'; indexes = 'firestore.indexes.json' }
        emulators = @{
            auth = @{ host = '127.0.0.1'; port = $authPort }
            firestore = @{ host = '127.0.0.1'; port = $firestorePort }
            hub = @{ host = '127.0.0.1'; port = 9444 }
            logging = @{ host = '127.0.0.1'; port = 9454 }
            ui = @{ enabled = $false }
        }
    }
    $configPath = Join-Path $fixtureDirectory 'firebase.json'
    [IO.File]::WriteAllText($configPath, (ConvertTo-Json $config -Depth 8))

    Push-Location app
    try {
        & flutter test --no-pub --dart-define=B08_PROCESS=web-fixture "--dart-define=B08_EVIDENCE_DIR=$fixtureDirectory" test/b08_offline_test.dart
        if ($LASTEXITCODE -ne 0) { throw 'Synthetic itinerary generation failed.' }
    } finally { Pop-Location }

    $browserFolder = $Browser.ToLowerInvariant()
    $testCommand = "node firebase/tests/browser/prepared-manager.mjs $PreviewPort $authPort $firestorePort $evidence/browser-package-fixture.json $evidence/$browserFolder"
    & node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec `
        --project demo-tripmate-foundation --only auth,firestore --config $configPath $testCommand
    if ($LASTEXITCODE -ne 0) { throw "Download manager test failed. Evidence is in $evidence." }
    Write-Output "Evidence is in $evidence"
} finally {
    $env:CHROME_EXECUTABLE = $previousBrowser
    Pop-Location
}
