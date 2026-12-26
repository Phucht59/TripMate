# Start only the disposable local review build.
[CmdletBinding()]
param([switch]$Smoke,[switch]$Economy,[switch]$Examples,[switch]$Parallel,[switch]$Nine,[switch]$Legacy,[switch]$Draft,[switch]$GridOnly,[switch]$Selective,[switch]$StandardRank,[switch]$ClassicUI,[switch]$Supply)
$ErrorActionPreference='Stop'
$flags=@{TRIPMATE_NEXT='disc';TRIPMATE_STAGE='preview';TRIPMATE_DISC='on';VITE_TRIPMATE_DISC='on';
  TRIPMATE_DISC_EDITION='off';TRIPMATE_DISC_RERANK='off';VITE_TRIPMATE_DISC_UI='off';TRIPMATE_DISC_DRAFT='off';
  TRIPMATE_DISC_CONSENT='off';VITE_TRIPMATE_DISC_CONSENT='off';TRIPMATE_DISC_FAIR='off';TRIPMATE_DISC_SELECTIVE='off';TRIPMATE_DISC_NINE='off';TRIPMATE_DISC_SUPPLY='off';
  TRIPMATE_DISC_REUSE='off';VITE_TRIPMATE_DISC_OPENING='grid';TRIPMATE_DISC_OPERATOR='beta2-demo-ux4';TRIPMATE_DISC_POLICY='on';TRIPMATE_DISC_VISION='off'}
if(!$Economy -and (Test-Path -LiteralPath (Join-Path $PSScriptRoot '../.local/disc-env/Scripts/python.exe'))){
  $flags.TRIPMATE_DISC_VISION='on'
}
$flags.TRIPMATE_DISC_EXAMPLES=if($Examples){'on'}else{'off'}
$flags.TRIPMATE_DISC_PARALLEL=if($Parallel){'on'}else{'off'}
if($Supply -and ($Nine -or $Legacy)){throw "Supply uses a dedicated DISC-2 preview."}
if($Supply){$flags.TRIPMATE_DISC_SUPPLY="on";$flags.TRIPMATE_PILOT_PLACES="off"}
if($Nine -and $Examples){throw 'Choose either the nine-place catalog or community examples.'}
if($Nine){$flags.TRIPMATE_PILOT_PLACES='off';$flags.TRIPMATE_DISC_NINE='on'}
if(!$Legacy){
  $flags.TRIPMATE_DISC_EDITION=if($GridOnly){'off'}else{'on'}
  $flags.TRIPMATE_DISC_RERANK=if($StandardRank){'off'}else{'on'}
  $flags.VITE_TRIPMATE_DISC_UI=if($ClassicUI){'off'}else{'on'}
  $flags.TRIPMATE_DISC_CONSENT='on'
  $flags.VITE_TRIPMATE_DISC_CONSENT='on'
  $flags.TRIPMATE_DISC_FAIR='on'
  $flags.TRIPMATE_DISC_SELECTIVE=if($Selective){'on'}else{'off'}
  if($Draft){
    node --experimental-strip-types (Join-Path $PSScriptRoot 'disc/editor.mjs') init | Out-Null
    if($LASTEXITCODE){throw 'Could not open local editorial snapshot'}
    $flags.TRIPMATE_DISC_DRAFT='on'
  }
}
$prior=@{}
try {
  foreach($name in $flags.Keys){
    $prior[$name]=[Environment]::GetEnvironmentVariable($name,'Process')
    [Environment]::SetEnvironmentVariable($name,$flags[$name],'Process')
  }
  & (Join-Path $PSScriptRoot 'preview-m5.ps1') -Smoke:$Smoke
} finally {
  foreach($name in $prior.Keys){[Environment]::SetEnvironmentVariable($name,$prior[$name],'Process')}
}
