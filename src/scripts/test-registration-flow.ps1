param(
    [ValidateRange(1024,65535)][int]$AuthPort = 9198,
    [ValidateRange(1024,65535)][int]$FirestorePort = 8184
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$activate = Join-Path $root '.local/activate.ps1'
if (Test-Path -LiteralPath $activate) { . $activate }
if ($AuthPort -eq 9099 -or $AuthPort -eq 9197 -or $FirestorePort -eq 8080 -or $FirestorePort -eq 8183) {
    throw 'Use separate Auth and Firestore ports; the shared emulator sessions must remain untouched.'
}
$conflicts = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
    Where-Object { $_.LocalPort -in @($AuthPort, $FirestorePort, 9446, 9556) }
if ($conflicts) { throw 'A requested registration-flow emulator port is already listening.' }

$names = @('GCLOUD_PROJECT', 'FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST', 'TRIPMATE_RUN_KIND', 'CI')
$previous = @{}
foreach ($name in $names) { $previous[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
Push-Location $root
try {
    $evidence = '.local/afterglow-registration-flow/' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff')
    $directory = (New-Item -ItemType Directory -Force -Path $evidence).FullName
    Copy-Item -LiteralPath 'firebase/firestore.rules' -Destination (Join-Path $directory 'firestore.rules')
    Copy-Item -LiteralPath 'firebase/firestore.indexes.json' -Destination (Join-Path $directory 'firestore.indexes.json')
    $config = [ordered]@{
        firestore = @{ rules = 'firestore.rules'; indexes = 'firestore.indexes.json' }
        emulators = @{
            auth = @{ host = '127.0.0.1'; port = $AuthPort }
            firestore = @{ host = '127.0.0.1'; port = $FirestorePort }
            hub = @{ host = '127.0.0.1'; port = 9446 }
            logging = @{ host = '127.0.0.1'; port = 9556 }
            ui = @{ enabled = $false }
        }
    }
    $configPath = Join-Path $directory 'firebase.json'
    [IO.File]::WriteAllText($configPath, (ConvertTo-Json $config -Depth 8))

    $env:GCLOUD_PROJECT = 'tripmate-production-qa'
    $env:FIRESTORE_EMULATOR_HOST = "127.0.0.1:$FirestorePort"
    $env:FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:$AuthPort"
    $env:TRIPMATE_RUN_KIND = 'canonical-ephemeral'
    $env:CI = 'true'
    $testCommand = "node firebase/tests/afterglow-registration-flow.test.mjs `"$evidence`""
    & node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec `
        --project tripmate-production-qa --only auth,firestore --config $configPath $testCommand
    if ($LASTEXITCODE -ne 0) { throw "Registration flow failed. Local evidence: $evidence" }
    Write-Output "Registration-flow evidence: $evidence"
} finally {
    foreach ($name in $names) {
        [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process')
    }
    Pop-Location
}
