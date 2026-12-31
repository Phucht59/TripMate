[CmdletBinding()]
param([ValidatePattern('^[a-zA-Z0-9-]+$')][string]$Run='Review',
      [ValidateSet('catalog','plans','travel','account','feed','guides','all')][string]$Part='all')
$ErrorActionPreference='Stop'
# Each part gets fresh emulators. The suites within a part share only disposable seed data.
$sets=[ordered]@{
  catalog='grid,budget,layers,map,search,discovery,private-idea,places'
  plans='today,switching,saved,compare-long,creation,edits,dates'
  travel='planner,travel,hours,slots,roles'
  account='currency,finance,drafts,profile,navigation,tabs,message'
  feed='reading,return,storyplan,merge,social,photos,post'
  guides='survey,pagination,guides,publication'
}
$original=$env:QA96_MODULES
$failed=@()
try {
  foreach($name in $sets.Keys){
    if($Part -ne 'all' -and $name -ne $Part){continue}
    $env:QA96_MODULES=$sets[$name]
    & pwsh.exe -NoProfile -File (Join-Path $PSScriptRoot 'run.ps1') -Case integration -Run "$Run-$name"
    if($LASTEXITCODE){$failed+=$name}
  }
} finally {
  $env:QA96_MODULES=$original
}
if($failed.Count){throw "Failed parts: $failed"}
