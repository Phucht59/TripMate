[CmdletBinding()]
param([ValidateSet('dalat','m7','passport','m9','m10','release','pressure','opening','lead-cover','baseline','studio','playback','refinements','tenpeople','routeview','morph','motion','glass','usability','design','itinerary','community','reliability','today','navigation','discovery','trips','guides','shell','sidenav','tripnav','tripbrowse','moments','keyboard','social','returns','socialdesk','photos','daily','costs','composer','drafts','story','publishing','groups','supply','routes','explore','catalog','map','pin','visitor','ratings','library','collections','select','create','hub','planner','activities','legs','delay','votes','team','baggage','balance','quick','members','migration','inbox','alerts','profile','preferences','security','now','departure','memories','sharing','quota','throughput','skew','video','matrix','timings','startup','journey','continuity','circle','restart','pixel','speech','admin')][string]$Suite='reliability',[switch]$ReuseWeb,[switch]$Interactive,[switch]$WithCompanion)
$ErrorActionPreference='Stop'
if($Interactive -and $Suite -ne 'admin' -and !($Suite -eq 'dalat' -and $env:TRIPMATE_DALAT_ONLY -eq 'c20')){
  throw 'Chỉ hỗ trợ phiên quản trị hoặc phiên thử C20 riêng.'
}
$env:TRIPMATE_TM94=$Suite
$env:VITE_TRIPMATE_COMPANION=if($Suite -eq 'dalat' -or $WithCompanion){'on'}else{'off'}
if($Suite -eq 'dalat'){
  $env:TRIPMATE_TM94_OFFLINE='on'
  $env:TRIPMATE_TWO_PARTY_FINANCE='on'
}
if($Suite -ne 'admin'){ $env:VITE_TRIPMATE_LOCAL_OUTLOOK='on' }
$env:TRIPMATE_RELEASE=git rev-parse --short=10 HEAD
if($Suite -eq 'admin'){ $env:TRIPMATE_ADMIN='on';$env:VITE_TRIPMATE_ADMIN='on' }
if($Suite -eq 'migration'){$env:TRIPMATE_ADMIN='on'}
$env:TRIPMATE_NEXT='disc'
$env:TRIPMATE_STAGE='preview'
$env:VITE_TRIPMATE_DISC_OPENING='grid'
$env:TRIPMATE_DISC_OPERATOR='beta2-demo-ux4'
$env:TRIPMATE_DISC_VISION='off'
$env:TRIPMATE_DISC_PARALLEL='off'
# Today has a build-time subscription probe. Keep it separate from ordinary and admin previews.
$stamp=Join-Path $PSScriptRoot '../../.local/tm94/web-kind.txt'
$kind=if($Suite -eq 'dalat'){'companion'}elseif($Suite -eq 'admin'){'admin'}elseif($Suite -eq 'today'){'today'}else{'member'}
if($WithCompanion -and $Suite -ne 'dalat'){$kind+='-companion'}
$matchesBuild=(Test-Path -LiteralPath (Join-Path $PSScriptRoot '../../.local/tm94/web-dist/index.html')) -and (Test-Path -LiteralPath $stamp) -and ((Get-Content -LiteralPath $stamp -Raw).Trim() -eq $kind)
$env:TRIPMATE_DISC_REUSE=if($ReuseWeb -and !$Interactive -and $matchesBuild){'on'}else{'off'}
if($env:TRIPMATE_DISC_REUSE -eq 'off'){
  New-Item -ItemType Directory -Force (Split-Path $stamp)|Out-Null
  Set-Content -LiteralPath $stamp -Value 'building'
}
foreach($key in 'TRIPMATE_DISC','VITE_TRIPMATE_DISC','TRIPMATE_DISC_EDITION','TRIPMATE_DISC_RERANK','TRIPMATE_DISC_POLICY','TRIPMATE_DISC_CONSENT','TRIPMATE_DISC_FAIR','VITE_TRIPMATE_DISC_UI','VITE_TRIPMATE_DISC_CONSENT'){
  Set-Item -Path "Env:$key" -Value 'on'
}
$env:TRIPMATE_TM94_INTERACTIVE=if($Interactive){'on'}else{'off'}
try {
  & (Join-Path $PSScriptRoot '../preview-m5.ps1') -Smoke:(-not $Interactive)
} finally {
  $env:TRIPMATE_TM94_INTERACTIVE=$null
}
if($LASTEXITCODE -eq 0){Set-Content -LiteralPath $stamp -Value $kind}
