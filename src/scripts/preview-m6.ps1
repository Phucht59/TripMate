# M6 uses the same ephemeral Auth, Firestore, media and browser isolation as M5.
[CmdletBinding()]
param([ValidateSet('preview','after','journey','density','matrix','pixel','film','timings','routes','recovery')][string]$Case='preview')
$ErrorActionPreference='Stop'
$prior=$env:TRIPMATE_M6_QA
$connected=$false
$priorPath=$env:Path
try {
  if($Case -eq 'pixel'){
    $adb=Join-Path $env:ANDROID_HOME 'platform-tools/adb.exe'
    $env:Path=(Split-Path $adb)+[IO.Path]::PathSeparator+$env:Path
    if((& $adb -s emulator-5584 shell getprop ro.boot.qemu.avd_name) -ne 'TripMate_Pixel_API35'){throw 'Requires isolated TripMate_Pixel_API35 on emulator-5584.'}
    if((& $adb -s emulator-5584 shell getprop sys.boot_completed) -ne '1'){throw 'Wait for boot.'}
    & $adb -s emulator-5584 reverse --no-rebind tcp:4173 tcp:4173
    if($LASTEXITCODE){throw 'Cannot connect to isolated preview.'}
    $connected=$true
  }
  $env:TRIPMATE_M6_QA=$Case
  & (Join-Path $PSScriptRoot 'preview-m5.ps1') -Smoke:($Case -ne 'preview')
} finally {
  if($connected){& $adb -s emulator-5584 reverse --remove tcp:4173}
  $env:Path=$priorPath
  $env:TRIPMATE_M6_QA=$prior
}
