param([switch]$AcceptSetupDownloads,[switch]$ConfirmResourceReview)
. "$PSScriptRoot/common.ps1"
if (-not $AcceptSetupDownloads -or -not $ConfirmResourceReview) { throw 'First inspect B01 inventory and review free disk on all SDK/cache volumes. Then pass both explicit switches; setup fetches packages, not cloud resources.' }
Assert-NoCredentialEnv
if (-not (Test-Path (Join-Path $EvidenceDir 'B01-inventory.json'))) { throw 'Run inventory.ps1 first.' }
$inventory=Get-Content (Join-Path $EvidenceDir 'B01-inventory.json') -Raw | ConvertFrom-Json
if ($inventory.profileCandidate -eq 'BELOW_H1' -or -not $inventory.diskReserveCurrentlyMet -or -not $inventory.currentRamBelow80Pct) { throw 'Inventory does not meet proposed resource entry thresholds. Recheck after reducing workload.' }
$volume=Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='$([IO.Path]::GetPathRoot($Root).Substring(0,2))'"
if (-not $volume -or $volume.FreeSpace/1GB -lt [math]::Max(10,0.15*$volume.Size/1GB)) { throw 'Current disk reserve not met.' }
foreach ($c in @('git','flutter','node','npm.cmd','java','python')) {Need-Command $c}
if (Test-Path (Join-Path $Root 'app')) { throw 'app/ already exists (including a partial setup). Do not overwrite. Use README recovery or a fresh sibling extraction.' }
if (Test-Path (Join-Path $Root 'toolchain.lock.json')) { throw 'Already pinned. Use locked rebuild instructions.' }
$versions=Get-SafeVersions
if ([int](($versions.node -replace '^v','').Split('.')[0]) -lt 22) { throw 'Use a currently supported compatible Node LTS, candidate >=22; check official CLI requirements.' }
if ($versions.java -notmatch 'version "(\d+)') { throw 'Could not parse JDK version.' }
if ([int]$Matches[1] -lt 21) { throw 'Use JDK 21+ for the Firestore emulator; keep Android Gradle JDK separate if required.' }
Push-Location $Root
try {
    if (-not (Test-Path '.git')) {Invoke-Checked git @('init','-b','main')}
    if ((& git remote | Out-String).Trim()) { throw 'Unexpected Git remote. This starter is private/local only.' }
    Invoke-Checked flutter @('create','--project-name','tripmate','--org','dev.tripmate','--platforms=android,web','--no-pub','app')
    # Only the newly generated sample test is replaced. Preserve user files on any retry.
    Remove-Item 'app/test/widget_test.dart' -ErrorAction SilentlyContinue
    Copy-Item 'scaffold/lib/*' 'app/lib/' -Recurse -Force
    Copy-Item 'scaffold/test/*' 'app/test/' -Recurse -Force
    Copy-Item 'scaffold/web/flutter_bootstrap.js' 'app/web/'
    # The Android emulator uses HTTP for synthetic data; debug only.
    $debugManifest='app/android/app/src/debug/AndroidManifest.xml'
    @'
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />
    <application android:usesCleartextTraffic="true" />
</manifest>
'@ | Set-Content -Encoding UTF8 $debugManifest
    Push-Location app
    try {
        Invoke-Checked flutter @('pub','add','flutter_riverpod','go_router','firebase_core','firebase_auth','cloud_firestore')
        Invoke-Checked dart @('format','lib','test')
        Invoke-Checked flutter @('pub','get','--enforce-lockfile')
    } finally {Pop-Location}
    Push-Location firebase
    try {
        # firebase_core_web 4.2.0 targets Firebase JS SDK 13.3.0. Keep these versions compatible on re-pin.
        Invoke-Checked npm.cmd @('install','--save-dev','--save-exact','--no-audit','--no-fund','firebase-tools','@firebase/rules-unit-testing','firebase@13.3.0')
        Invoke-Checked node @('prepare-web.mjs')
        Invoke-Checked (Firebase-Cli) @('--version')
    } finally {Pop-Location}
    Push-Location data_pipeline
    try {
        Invoke-Checked python @('-m','venv','.venv')
        $py=Join-Path (Get-Location) '.venv/Scripts/python.exe'
        Invoke-Checked $py @('-m','pip','install','--disable-pip-version-check','duckdb')
        $requirements=& $py -m pip freeze
        if($LASTEXITCODE -ne 0 -or -not $requirements){throw 'Could not pin Python dependencies'}
        $requirements | Set-Content -Encoding ASCII 'requirements.lock.txt'
    } finally {Pop-Location}
    $files=[ordered]@{}
    foreach ($name in @('app/pubspec.yaml','app/pubspec.lock','firebase/package.json','firebase/package-lock.json','data_pipeline/requirements.lock.txt','app/android/gradle/wrapper/gradle-wrapper.properties')) {
        if(-not (Test-Path $name)){throw "Missing resolved artifact: $name"}
        $files[$name]=(Get-FileHash -Algorithm SHA256 $name).Hash.ToLowerInvariant()
    }
    $v=Get-SafeVersions
    if($v.frameworkRevision -ne $versions.frameworkRevision){throw 'Flutter SDK changed during setup.'}
    $record=[ordered]@{recordedAt=(Get-Date).ToUniversalTime().ToString('o'); versions=$v; files=$files; firebaseCli=((& (Firebase-Cli) --version | Out-String).Trim()); note='Actual initial resolution, not a complete reproducible OS/Gradle environment. Review license and compatibility before committing.'}
    $record | ConvertTo-Json -Depth 6 | Set-Content -Encoding UTF8 'toolchain.lock.json'
    Write-Host 'Initial dependency resolution recorded. Review lock and run verify; no gate passed by setup alone.'
} finally {Pop-Location}
