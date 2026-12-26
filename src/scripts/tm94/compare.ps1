[CmdletBinding()]
param([switch]$PrepareOnly,[string]$Reference)
$ErrorActionPreference='Stop'
$src=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$baseline='b86dbe946cdae3f84c28e7e8060d042680ac90a4'
$area=Join-Path $src '.local/tm94'
if(!$Reference){
  $Reference=Join-Path $area ('reference-'+[guid]::NewGuid().ToString('N').Substring(0,8))
  New-Item -ItemType Directory -Path $Reference|Out-Null
  $archive=Join-Path $Reference 'source.tar'
  git -C (Split-Path $src) archive --format=tar "--output=$archive" "${baseline}:src"
  if($LASTEXITCODE){throw 'Baseline archive failed'}
  tar -xf $archive -C $Reference
  if($LASTEXITCODE){throw 'Baseline extraction failed'}
  Remove-Item -LiteralPath $archive
  foreach($path in 'packages/api-contract','packages/design-tokens','apps/web','services/api'){
    $target=Join-Path $Reference $path
    $package=(Get-Content (Join-Path $target 'package.json') -Raw |ConvertFrom-Json).name
    $junction=Join-Path $Reference "node_modules/$package"
    New-Item -ItemType Directory -Force -Path (Split-Path $junction)|Out-Null
    New-Item -ItemType Junction -Path $junction -Target $target|Out-Null
  }
  foreach($path in 'firebase/node_modules','.local/toolchains','services/api/node_modules','apps/web/node_modules'){
    if(!(Test-Path -LiteralPath (Join-Path $src $path))){continue}
    $dst=Join-Path $Reference $path
    New-Item -ItemType Directory -Force -Path (Split-Path $dst)|Out-Null
    New-Item -ItemType Junction -Path $dst -Target (Join-Path $src $path)|Out-Null
  }
  Set-Content -LiteralPath (Join-Path $Reference 'reference.txt') -Value $baseline
}
$Reference=(Resolve-Path -LiteralPath $Reference).Path
if((Split-Path $Reference) -ne $area -or (Split-Path $Reference -Leaf) -notmatch '^reference-[0-9a-f]{8}$' -or (Get-Content (Join-Path $Reference 'reference.txt')) -ne $baseline){throw 'Unexpected comparison directory'}
Write-Output $Reference
if($PrepareOnly){return}
# Both candidates use the same emulator harness, fixture commands and local package cache.
$qa=Join-Path $Reference 'scripts/tm94'
New-Item -ItemType Directory -Force -Path $qa|Out-Null
foreach($name in 'check.ps1','run.mjs','timings.mjs','throughput.mjs'){Copy-Item -LiteralPath (Join-Path $PSScriptRoot $name) -Destination $qa}
foreach($name in 'check-m1.mjs','check-m1.ps1','preview-m5.ps1','m6-meter.mjs'){Copy-Item -LiteralPath (Join-Path $src "scripts/$name") -Destination (Join-Path $Reference 'scripts')}
Copy-Item -LiteralPath (Join-Path $src 'scripts/disc/operations-v2.mjs') -Destination (Join-Path $Reference 'scripts/disc')
$env:TRIPMATE_TM94_REFERENCE=$baseline
& (Join-Path $qa 'check.ps1') -Suite timings
if($LASTEXITCODE){throw 'Baseline did not pass'}
Copy-Item -LiteralPath (Join-Path $Reference '.local/tm94/timings/results.json') -Destination (Join-Path $area 'reference.json')
& (Join-Path $qa 'check.ps1') -Suite throughput -ReuseWeb
if($LASTEXITCODE){throw 'Reference API suite failed'}
Copy-Item -LiteralPath (Join-Path $Reference '.local/tm94/throughput/results.json') -Destination (Join-Path $area 'reference-api.json')
$env:TRIPMATE_TM94_REFERENCE=$null
& (Join-Path $PSScriptRoot 'check.ps1') -Suite timings
if($LASTEXITCODE){throw 'Candidate did not pass'}
& (Join-Path $PSScriptRoot 'check.ps1') -Suite throughput -ReuseWeb
