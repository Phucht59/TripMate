# Each run has its own local Auth/Firestore project lifetime and a fresh test login.
[CmdletBinding()]
param([string[]]$Only)
$ErrorActionPreference='Stop'
$cases=[ordered]@{
  'chapters-review'='J02'
  'watch-compare'='M7-D04'
  'area-tablet'='M7-D01'
  'visits-pin'='J06'
  'visits-pair'='M6.2-F04'
  'tasks-linked'='J08'
  'solo-review'='J18'
  'journey-review'='J18'
  'explore-after'='E02 E03'
  'explore-journey'='E03 E04 E09 E11'
  'explore-routes'='E04 E09 E10 E12'
  'explore-recovery'='E02 E05 E11 E13'
  'explore-density'='E02 E05 E14'
  'explore-matrix'='E01 E13'
  'base-pilot'='E08'
  'base-questions'='E09'
  'base-footprints'='E07'
  'base-a11y'='E13'
  'base-finance'='J13 J14'
  'base-mine'='J14'
  'base-fund'='J13'
  'base-deposit'='J13'
  'base-remix'='J16'
}
$targets=$cases.Keys
if($Only){
  foreach($name in $Only){if(!$cases.Contains($name)){throw "Unknown case $name"}}
  $targets=$Only
}
Push-Location (Join-Path $PSScriptRoot '..')
$oldNext=$env:TRIPMATE_NEXT
$oldStage=$env:TRIPMATE_STAGE
$oldAssistant=$env:TRIPMATE_ASSISTANT_CHECK
try {
  $folder=New-Item -ItemType Directory -Path ('.local/m12-journeys-'+[Guid]::NewGuid().ToString('N'))
  Write-Output $folder.Name
  $results=@()
  foreach($name in $targets){
    $mode,$stage=$name -split '-',2
    $log=Join-Path $folder.FullName "$name.log"
    $sha=git rev-parse HEAD
    $paths=@('apps','services','packages','scripts','firebase','package.json','package-lock.json')
    $dirty=[bool](git status --porcelain -- @paths)
    if($mode -eq 'base'){
      $env:TRIPMATE_NEXT=$null
      $env:TRIPMATE_STAGE=$null
      $env:TRIPMATE_ASSISTANT_CHECK=$null
      pwsh -NoProfile -File scripts/check-m1.ps1 -Case $stage *> $log
    }elseif($mode -eq 'explore'){
      $env:TRIPMATE_NEXT=$null
      $env:TRIPMATE_STAGE=$null
      $env:TRIPMATE_ASSISTANT_CHECK='1'
      pwsh -NoProfile -File scripts/preview-m6.ps1 -Case $stage *> $log
    }else{
      $env:TRIPMATE_NEXT=$mode
      $env:TRIPMATE_STAGE=$stage
      $env:TRIPMATE_ASSISTANT_CHECK=$null
      pwsh -NoProfile -File scripts/preview-m5.ps1 -Smoke *> $log
    }
    $code=$LASTEXITCODE
    $results+=[ordered]@{case=$name;covers=@($cases[$name] -split ' ');ref=$sha;localChanges=$dirty;endRef=(git rev-parse HEAD);endChanges=[bool](git status --porcelain -- @paths);exit=$code}
    Write-Output "$name $code"
    $json=ConvertTo-Json -Depth 5 -InputObject $results
    [IO.File]::WriteAllText((Join-Path $folder.FullName 'index.json'),$json.Replace("`r`n","`n")+"`n")
  }
  if($results |Where-Object {$_.exit -ne 0}){throw 'Review failed cases in the local output directory.'}
}finally{
  $env:TRIPMATE_NEXT=$oldNext
  $env:TRIPMATE_STAGE=$oldStage
  $env:TRIPMATE_ASSISTANT_CHECK=$oldAssistant
  Pop-Location
}
