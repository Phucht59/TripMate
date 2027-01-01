# Local lab only. Each group launches a clean pair of emulators.
[CmdletBinding()]
param(
  [ValidatePattern('^[A-Za-z0-9_-]+$')][string]$Prefix=('review-'+(Get-Date -Format yyyyMMdd-HHmmss)),
  [ValidateSet('all','missing','soak','media','team','race','circle','speed','join','boundaries','touch','p1','stability','browse','query','mixed','profile','foreground','people','create','story','sharing')][string]$Group='all'
)
$ErrorActionPreference='Stop'
Push-Location (Join-Path $PSScriptRoot '../..')
$vars=@('QA27_CASES','QA27_OFFLINE','QA27_MAIL','QA27_SOAK','QA27_LOOPS','QA96_PREVIEW_SMOKE')
$prior=@{}
foreach($key in $vars){$prior[$key]=[Environment]::GetEnvironmentVariable($key,'Process')}
try {
  $groups=[ordered]@{
    'circle'='community,thread,slowPlaces,inbox,return,social,message,switching,reportAccess'
    'speed'='baseline,rollback,reportPages,ledger'
    'join'='invite,newcomer,markers,pressure,engines,proofAccess'
    'boundaries'='combined,road,ledgerEdges,timeEdges,races,planEdges,evening,denominations,routes,planner,edits,savedFlow,live'
    'touch'='pins,touch,dockMotion,editorial,edition,navigation,motion'
    'p1'='e41,e29,e55,e36,split,reportAccess'
    'stability'='stability'
    'browse'='grid,position,dozen,ideas,private-idea,map,discovery,places,toolbar,steady'
    'query'='search,hours,venue,boundary,pagination,guideBack,guides,railEdges'
    'mixed'='venueMix,queryCost'
    'people'='prep,assignment,poll,lifecycle,language,packing,roles,today'
    'create'='tabs,saved,creation,slots,dates,departure,budget,currency,payments'
    'story'='writer,storyplan,profile,preview,reading,photos,post,drafts'
    'sharing'='legacy,order,publication,merge,credits,clear,integration'
    'profile'='profileReturn'
    'foreground'='foreground'
    'media'='mediaRecovery,railMap,kayak,storyGoals'
    'team'='teamLoop'
    'race'='teamRace'
    'soak'='stability'
  }
  node scripts/qa27/run-log.mjs
  if($LASTEXITCODE){throw 'Could not audit existing evidence'}
  $manifest=Get-Content -Raw -LiteralPath ../docs/qa27/runs.json | ConvertFrom-Json
  $failures=@()
  foreach($name in $groups.Keys){
    if($Group -notin @('all','missing',$name)){continue}
    $repeat=if($name -eq 'p1'){3}else{1}
    if($Group -eq 'missing'){
      if($name -in @('stability','soak')){
        $mode=if($name -eq 'soak'){'observed'}else{'fast'}
        $latest=$manifest.stability.$mode
        $verified=$manifest.index | Where-Object {$_.current -and $_.run -eq $latest -and $_.passed -contains 'stability'}
        if($verified){continue}
      }elseif($name -eq 'p1'){
        if($manifest.cleanP1.Count -ge 3){continue}
      }else{
        $needed=$groups[$name].Split(',') | Where-Object {$_ -in $manifest.missing -or $_ -in $manifest.pendingExtra}
        if(!$needed){continue}
      }
    }
    for($i=1;$i -le $repeat;$i++){
      $label="$Prefix-$name-$i"
      if((Test-Path -LiteralPath "../output/QA27/$label") -or (Test-Path -LiteralPath ".local/qa27/$label.extra")){throw "Existing evidence or override for $label"}
      $env:QA27_CASES=$groups[$name]
      $env:QA27_LOOPS=$null
      $env:QA27_MAIL=[int]($name -eq 'join')
      $env:QA27_OFFLINE=[int]($name -in @('boundaries','p1'))
      $env:QA27_SOAK=[int]($name -eq 'soak')
      $env:QA96_PREVIEW_SMOKE='1'
      Write-Output "$label $(Get-Date -Format o)"
      pwsh.exe -NoProfile -File scripts/qa96/run.ps1 -Case qa27 -Run $label
      if($LASTEXITCODE){$failures+=$label}
    }
  }
  node scripts/qa27/run-log.mjs
  if($LASTEXITCODE){throw 'Audit failed'}
  if($failures.Count){throw ('Review '+($failures -join ', '))}
}finally{
  foreach($key in $vars){[Environment]::SetEnvironmentVariable($key,$prior[$key],'Process')}
  Pop-Location
}
