# Run from a local checkout with the dependencies described in docs/M0/evidence/m6.
# One isolated Firebase session per test. No account data or browser logs in the index.
[CmdletBinding()]
param([string[]]$Only)
$ErrorActionPreference='Stop'
$cases=[ordered]@{
  T01='starter community ranking'
  T02='film stories community deep'
  T03='frame community navigation'
  T04='stories edit-post live profile'
  T05='community withdrawal'
  T06='flow filters towns'
  T07='pin shelf faults saved'
  T08='flow phases members'
  T09='flow'
  T10='flow routecheck locks'
  T11='locks routecheck constraints'
  T12='calendar arrange year'
  T13='members access'
  T14='flow ledger'
  T15='finance split fund limits deposit mine'
  T16='rounds together'
  T17='ideas together'
  T18='guides remix restore'
  T19='phases access skip midnight flow'
  T20='offline'
  T21='inbox reader members'
  T22='consent recap profile handoff'
  T23='account'
  T24='maplink weekend manualplan phases prep'
  T25='handoff'
  T26='restore'
}
$targets=$cases.Values -split ' ' |Select-Object -Unique
if($Only){
  foreach($name in $Only){if($name -notin $targets){throw "Unknown case $name"}}
  $targets=$Only
}
Push-Location (Join-Path $PSScriptRoot '..')
$originalPath=$env:Path
$homeJdk=$env:JAVA_HOME
try {
  $jdk=Get-ChildItem -LiteralPath '.local/toolchains/jdk21' -Directory -Filter 'jdk-21*' -ErrorAction SilentlyContinue|Select-Object -First 1
  if($jdk){$env:JAVA_HOME=$jdk.FullName;$env:Path="$env:JAVA_HOME/bin;$env:Path"}
  $folder=New-Item -ItemType Directory -Path ('.local/m12-regression-'+[Guid]::NewGuid().ToString('N'))
  Write-Output $folder.Name
  $results=@()
  foreach($name in $targets){
    $ids=$cases.Keys|Where-Object {$name -in ($cases[$_] -split ' ')}
    $sha=git rev-parse HEAD
    $log=Join-Path $folder.FullName "$name.log"
    $paths=@('apps','services','packages','scripts','firebase','package.json','package-lock.json')
    $dirty=[bool](git status --porcelain -- @paths)
    if($name -eq 'restore'){
      pwsh -NoProfile -File ./scripts/check-m5-restore.ps1 *> $log
    }else{
      pwsh -NoProfile -File ./scripts/check-m1.ps1 -Case $name *> $log
    }
    $code=$LASTEXITCODE
    $results+=[ordered]@{case=$name;covers=@($ids);ref=$sha;localChanges=$dirty;endRef=(git rev-parse HEAD);endChanges=[bool](git status --porcelain -- @paths);exit=$code}
    Write-Output "$name $code"
    $json=ConvertTo-Json -Depth 5 -InputObject $results
    [IO.File]::WriteAllText((Join-Path $folder.FullName 'index.json'),$json.Replace("`r`n","`n")+"`n")
  }
  if($results |Where-Object {$_.exit -ne 0}){throw 'Review failed cases in the local output directory.'}
} finally {
  $env:JAVA_HOME=$homeJdk
  $env:Path=$originalPath
  Pop-Location
}
