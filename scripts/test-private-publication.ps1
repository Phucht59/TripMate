$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$activate = Join-Path $root '.local/activate.ps1'
if (Test-Path -LiteralPath $activate) { . $activate }
Push-Location $root
try {
    $evidence = '.local/afterglow-private-publication/' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff')
    $directory = (New-Item -ItemType Directory -Force -Path $evidence).FullName
    Copy-Item -LiteralPath 'firebase/firestore.rules' -Destination (Join-Path $directory 'firestore.rules')
    Copy-Item -LiteralPath 'firebase/firestore.indexes.json' -Destination (Join-Path $directory 'firestore.indexes.json')
    $config = [ordered]@{
        firestore = @{ rules = 'firestore.rules'; indexes = 'firestore.indexes.json' }
        emulators = @{
            firestore = @{ host = '127.0.0.1'; port = 8184 }
            hub = @{ host = '127.0.0.1'; port = 9446 }
            logging = @{ host = '127.0.0.1'; port = 9456 }
            ui = @{ enabled = $false }
        }
    }
    $configPath = Join-Path $directory 'firebase.json'
    [IO.File]::WriteAllText($configPath, (ConvertTo-Json $config -Depth 8))
    & node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec `
        --project demo-tripmate-foundation --only firestore --config $configPath `
        'node --test firebase/tests/afterglow-private-publication.test.mjs'
    if ($LASTEXITCODE -ne 0) { throw 'Private publication test failed.' }
    Write-Output "Isolated emulator configuration is in $evidence"
} finally { Pop-Location }
