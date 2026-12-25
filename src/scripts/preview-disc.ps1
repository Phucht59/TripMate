# Start only the disposable local review build.
[CmdletBinding()]
param([switch]$Smoke,[switch]$Economy,[switch]$Examples,[switch]$Parallel)
$ErrorActionPreference='Stop'
$flags=@{TRIPMATE_NEXT='disc';TRIPMATE_STAGE='preview';TRIPMATE_DISC='on';VITE_TRIPMATE_DISC='on';
  TRIPMATE_DISC_OPERATOR='beta2-demo-ux4';TRIPMATE_DISC_POLICY='on';TRIPMATE_DISC_VISION='off'}
if(!$Economy -and (Test-Path -LiteralPath (Join-Path $PSScriptRoot '../.local/disc-env/Scripts/python.exe'))){
  $flags.TRIPMATE_DISC_VISION='on'
}
$flags.TRIPMATE_DISC_EXAMPLES=if($Examples){'on'}else{'off'}
$flags.TRIPMATE_DISC_PARALLEL=if($Parallel){'on'}else{'off'}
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
