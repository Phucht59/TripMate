# Run the same web build against fresh, isolated emulators for every case.
[CmdletBinding()]
param([string[]]$Stages=@('d2-viewport','d2-extended','d2-album','d2-budget','d2-editor','d2-search','d2-operations','d2-route','d2-supply','scale','parallel'),
  [switch]$Legacy,[switch]$Pixel)
$ErrorActionPreference='Stop'
if ($Stages.Where({$_ -notmatch '^[a-z0-9-]+$' -or $_ -in 'preview','d2-story'}).Count) { throw 'Use an isolated DISC smoke stage with the same grid build.' }
$flags=@{TRIPMATE_DISC='on';VITE_TRIPMATE_DISC='on';TRIPMATE_NEXT='disc';TRIPMATE_DISC_OPERATOR='';TRIPMATE_DISC_POLICY='on';
 TRIPMATE_DISC_REUSE='off';TRIPMATE_STAGE='';TRIPMATE_DISC_DRAFT='off';TRIPMATE_DISC_SELECTIVE='off';VITE_TRIPMATE_DISC_OPENING='grid'}
if($Legacy){
  $flags.TRIPMATE_PILOT_PLACES='on'
  $flags.TRIPMATE_DISC_EDITION='off'
  $flags.TRIPMATE_DISC_RERANK='off'
  $flags.TRIPMATE_DISC_FAIR='off'
  $flags.VITE_TRIPMATE_DISC_UI='off'
}else{
  $flags.TRIPMATE_PILOT_PLACES='off'
  $flags.TRIPMATE_DISC_EDITION='on'
  $flags.TRIPMATE_DISC_RERANK='on'
  $flags.TRIPMATE_DISC_FAIR='on'
  $flags.VITE_TRIPMATE_DISC_UI='on'
}
$flags.TRIPMATE_DISC_CONSENT=if($Legacy){'off'}else{'on'}
$flags.VITE_TRIPMATE_DISC_CONSENT=$flags.TRIPMATE_DISC_CONSENT
$prior=@{}
$failed=@()
$mobileForward=$false
Push-Location (Join-Path $PSScriptRoot '..')
try {
  if ($Pixel) {
    $adb=Join-Path $env:ANDROID_HOME 'platform-tools/adb.exe'
    if ((& $adb -s emulator-5584 shell getprop ro.boot.qemu.avd_name) -ne 'TripMate_Pixel_API35') {throw 'Use the dedicated local QA emulator.'}
    if ((& $adb -s emulator-5584 shell getprop sys.boot_completed) -ne '1') {throw 'Wait for Android to boot.'}
    & $adb -s emulator-5584 reverse tcp:4173 tcp:4173
    if($LASTEXITCODE){throw 'Could not connect to local demo.'}
    $mobileForward=$true
    $Stages=@('d2-mobile')+$Stages
  }
  foreach($name in $flags.Keys){
    $prior[$name]=[Environment]::GetEnvironmentVariable($name,'Process')
    [Environment]::SetEnvironmentVariable($name,$flags[$name],'Process')
  }
  foreach($stage in $Stages){
    $env:TRIPMATE_STAGE=$stage
    $env:TRIPMATE_DISC_DRAFT=if($stage -eq 'd2-editor'){'test'}else{'off'}
    try{
      & ./scripts/preview-m5.ps1 -Smoke *> ".local/d2-$stage.log"
      $env:TRIPMATE_DISC_REUSE='on'
      Write-Output "PASS $stage"
    } catch {
      $failed+=$stage
      Write-Warning "FAIL $stage, see .local/d2-$stage.log"
      $env:TRIPMATE_DISC_REUSE='off'
    }
  }
  if($failed.Count){throw "Failed stages $failed"}
} finally {
  if ($mobileForward -and ((& $adb devices) -match '^emulator-5584\s+device$')) {
    if ((& $adb -s emulator-5584 reverse --list) -match 'tcp:4173 tcp:4173') { & $adb -s emulator-5584 reverse --remove tcp:4173 }
  }
  foreach($name in $prior.Keys){[Environment]::SetEnvironmentVariable($name,$prior[$name],'Process')}
  Pop-Location
}
