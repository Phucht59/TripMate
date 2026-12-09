$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$activate = Join-Path $root '.local/activate.ps1'
if (Test-Path -LiteralPath $activate) { . $activate }

Push-Location $root
try {
    $rehearsal = '.local/afterglow-recovery'
    New-Item -ItemType Directory -Force -Path $rehearsal | Out-Null
    git show 'adc0ea9:firebase/firestore.rules' | Set-Content -Encoding utf8 (Join-Path $rehearsal 'baseline.rules')
    if ($LASTEXITCODE -ne 0) { throw 'The recorded Web V1 baseline is unavailable.' }
    Copy-Item -LiteralPath 'firebase/firestore.rules' -Destination (Join-Path $rehearsal 'seed.rules')

    $config = [ordered]@{
        firestore = @{ rules = 'seed.rules' }
        emulators = @{
            firestore = @{ host = '127.0.0.1'; port = 8180 }
            hub = @{ host = '127.0.0.1'; port = 9442 }
            logging = @{ host = '127.0.0.1'; port = 9452 }
            ui = @{ enabled = $false }
        }
    }
    $configPath = Join-Path $rehearsal 'firebase.json'
    [IO.File]::WriteAllText((Join-Path $root $configPath), (ConvertTo-Json $config -Depth 8))
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
    $snapshot = Join-Path $rehearsal "export-$stamp"
    $seedLog = Join-Path $rehearsal "seed-$stamp.log"
    $restoreLog = Join-Path $rehearsal "restore-$stamp.log"

    $cli = 'firebase/node_modules/firebase-tools/lib/bin/firebase.js'
    $options = @('emulators:exec', '--project', 'demo-tripmate-afterglow-recovery', '--only', 'firestore', '--config', $configPath)
    & node $cli @options --export-on-exit $snapshot 'node firebase/tests/afterglow-recovery.mjs seed' *> $seedLog
    if ($LASTEXITCODE -ne 0) { throw "Recovery fixture seed failed. See $seedLog." }

    & node $cli @options --import $snapshot 'node firebase/tests/afterglow-recovery.mjs verify .local/afterglow-recovery/baseline.rules' *> $restoreLog
    if ($LASTEXITCODE -ne 0) { throw "Recovery rehearsal failed. See $restoreLog." }
    Get-Content -LiteralPath $restoreLog | Select-String '"restored":true'
    "Snapshot $snapshot"
    "Logs $seedLog $restoreLog"
} finally {
    Pop-Location
}
