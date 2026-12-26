[CmdletBinding()]
param([ValidateSet('baseline','community','reliability','today','navigation','discovery','trips','guides','shell','keyboard','social','photos','daily','costs','composer','drafts','story','publishing','groups','supply','routes','explore','catalog','map','pin','visitor','ratings','library','collections','select','create','hub','planner','activities','legs','delay','votes','team','baggage','balance','finance','quick','budget','reports','settle','members','roles','access','inbox','alerts','profile','preferences','security','now','departure','memories','sharing','quota','throughput','skew','video','matrix','timings','journey','circle','speech','admin')][string]$Suite='reliability',[switch]$ReuseWeb)
$ErrorActionPreference='Stop'
$env:TRIPMATE_TM94=$Suite
if($Suite -ne 'admin'){ $env:VITE_TRIPMATE_LOCAL_OUTLOOK='on' }
$env:TRIPMATE_RELEASE=git rev-parse --short=10 HEAD
if($Suite -eq 'admin'){ $env:TRIPMATE_ADMIN='on';$env:VITE_TRIPMATE_ADMIN='on' }
$env:TRIPMATE_NEXT='disc'
$env:TRIPMATE_STAGE='preview'
$env:VITE_TRIPMATE_DISC_OPENING='grid'
$env:TRIPMATE_DISC_OPERATOR='beta2-demo-ux4'
$env:TRIPMATE_DISC_VISION='off'
$env:TRIPMATE_DISC_PARALLEL='off'
$env:TRIPMATE_DISC_REUSE=if($ReuseWeb){'on'}else{'off'}
foreach($key in 'TRIPMATE_DISC','VITE_TRIPMATE_DISC','TRIPMATE_DISC_EDITION','TRIPMATE_DISC_RERANK','TRIPMATE_DISC_POLICY','TRIPMATE_DISC_CONSENT','TRIPMATE_DISC_FAIR','VITE_TRIPMATE_DISC_UI','VITE_TRIPMATE_DISC_CONSENT'){
  Set-Item -Path "Env:$key" -Value 'on'
}
& (Join-Path $PSScriptRoot '../preview-m5.ps1') -Smoke
