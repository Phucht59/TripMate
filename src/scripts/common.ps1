# PowerShell 5.1+; dot-sourced by scripts. Do not invoke independently.
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$DemoProject = 'demo-tripmate-foundation'
$LocalDir = Join-Path $Root '.local'
$EvidenceDir = Join-Path (Split-Path -Parent $Root) 'report/docs/evidence'
$InteractiveMarker = Join-Path $LocalDir 'interactive-demo.pid'
New-Item -ItemType Directory -Force -Path $LocalDir,$EvidenceDir | Out-Null
function Invoke-Checked {
    param([Parameter(Mandatory=$true)][string]$Exe,[string[]]$ArgList=@())
    & $Exe @ArgList
    if ($LASTEXITCODE -ne 0) { throw "$Exe failed (exit $LASTEXITCODE)" }
}
function Need-Command([string]$Name) {
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) { throw "Missing $Name. See README; use official free installer, then reopen PowerShell." }
}
function Require-Locks {
    if (-not (Test-Path (Join-Path $Root 'toolchain.lock.json'))) { throw 'Missing actual setup lock. Run setup.ps1 first.' }
    $lock = Get-Content (Join-Path $Root 'toolchain.lock.json') -Raw | ConvertFrom-Json
    foreach ($f in $lock.files.PSObject.Properties) {
        $path = Join-Path $Root $f.Name
        if (-not (Test-Path $path) -or (Get-FileHash -Algorithm SHA256 $path).Hash.ToLowerInvariant() -ne $f.Value) {
            throw "Lock drift: $($f.Name). Stop; review and explicitly re-pin, do not auto-upgrade."
        }
    }
    return $lock
}
function Require-LoopbackPortsFree([int[]]$Ports = @(8080,9099,4000,4400,4500)) {
    foreach ($port in $Ports) {
        if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
            throw "Port $port is already listening. Stop the session using it before retrying."
        }
    }
}
function Require-InteractiveDemo {
    if (-not (Test-Path -LiteralPath $InteractiveMarker)) {
        throw 'Start scripts/run-local.ps1 -Mode Emulator first, or use -Mode Dev.'
    }
    $ownerPid = 0
    $markerValue = ([string](Get-Content -LiteralPath $InteractiveMarker -Raw)).Trim()
    if (-not [int]::TryParse($markerValue, [ref]$ownerPid) -or $ownerPid -le 0 -or
        -not (Get-Process -Id $ownerPid -ErrorAction SilentlyContinue)) {
        throw 'Stale interactive emulator marker. Check the emulator processes and ports.'
    }
    foreach ($port in @(9099,8080)) {
        $listeners = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
        if (-not $listeners -or ($listeners | Where-Object LocalAddress -ne '127.0.0.1')) {
            throw "Expected emulator on 127.0.0.1:${port} only."
        }
    }
}
function Set-DemoEnv([string]$Kind) {
    $env:GCLOUD_PROJECT = $DemoProject
    $env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
    $env:FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
    $env:TRIPMATE_RUN_KIND = $Kind
    $env:CI = 'true'
}
function Assert-NoCredentialEnv {
    foreach ($name in @('GOOGLE_APPLICATION_CREDENTIALS','FIREBASE_TOKEN','GOOGLE_OAUTH_ACCESS_TOKEN','GOOGLE_CLOUD_PROJECT','GCLOUD_PROJECT')) {
        $value = [Environment]::GetEnvironmentVariable($name,'Process')
        if ($value -and -not (($name -in @('GOOGLE_CLOUD_PROJECT','GCLOUD_PROJECT')) -and $value -eq $DemoProject)) {
            throw "Unexpected credential/project environment variable: $name. Use a clean terminal; never copy secret values here."
        }
    }
}
function Firebase-Cli {
    $exe = Join-Path $Root 'firebase/node_modules/.bin/firebase.cmd'
    if (-not (Test-Path $exe)) { throw 'Missing repo-local Firebase CLI. Run setup or locked npm ci.' }
    return $exe
}
function Get-SafeVersions {
    $flutterRaw = (& flutter --version --machine | Out-String)
    if ($LASTEXITCODE -ne 0) { throw 'Flutter version failed' }
    $fv = $flutterRaw | ConvertFrom-Json
    if ($fv.channel -ne 'stable' -or -not $fv.frameworkRevision) { throw 'Use an actual supported Flutter stable checkout.' }
    $node = (& node --version | Out-String).Trim(); if ($LASTEXITCODE -ne 0) { throw 'Node version failed' }
    $npm = (& npm.cmd --version | Out-String).Trim(); if ($LASTEXITCODE -ne 0) { throw 'npm version failed' }
    $python = (& python --version | Out-String).Trim(); if ($LASTEXITCODE -ne 0) { throw 'Python version failed' }
    $git = (& git --version | Out-String).Trim(); if ($LASTEXITCODE -ne 0) { throw 'Git version failed' }
    # cmd merges stderr emitted by Java without PowerShell NativeCommandError behavior.
    $javaLines = & cmd.exe /d /c 'java -version 2>&1'; if ($LASTEXITCODE -ne 0) { throw 'Java version failed' }
    $java = $javaLines | Where-Object { $_ -match '^(java|openjdk) version "' } | Select-Object -First 1
    if (-not $java) { throw 'Could not read JDK version from java -version.' }
    $java = $java.Trim()
    return [ordered]@{ flutter=$fv.frameworkVersion; channel=$fv.channel; frameworkRevision=$fv.frameworkRevision; engineRevision=$fv.engineRevision; dart=$fv.dartSdkVersion; node=$node; npm=$npm; python=$python; git=$git; java=$java }
}
function Assert-ToolVersions($Lock) {
    $actual=Get-SafeVersions
    foreach ($key in $actual.Keys) {
        if ([string]$actual[$key] -ne [string]$Lock.versions.$key) { throw "Toolchain drift: $key. Review SDK before proceeding." }
    }
}
