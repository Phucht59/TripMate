# This wrapper only starts the temporary device-review build and the local demo.
[CmdletBinding()]
param([switch]$Smoke)
$ErrorActionPreference='Stop'
Push-Location (Join-Path $PSScriptRoot '..')
$reset=@('TRIPMATE_NEXT','TRIPMATE_STAGE','TRIPMATE_M6_QA','TRIPMATE_M6_BASELINE','TRIPMATE_QA_ROUTES','TRIPMATE_ASSISTANT_CHECK',
  'VITE_TRIPMATE_SUGGESTIONS','TRIPMATE_VISITOR_NOTES','TRIPMATE_PREPARATION','TRIPMATE_PRIVATE_ENTRY_VERSION','TRIPMATE_M12_PREVIEW')
$prior=@{}
try{
  foreach($name in $reset){$prior[$name]=[Environment]::GetEnvironmentVariable($name,'Process')}
  foreach($name in $reset){[Environment]::SetEnvironmentVariable($name,$null,'Process')}
  foreach($file in @('node_modules/vite/package.json','firebase/node_modules/firebase-tools/lib/bin/firebase.js','scripts/preview-m5.ps1')){
    if(!(Test-Path -LiteralPath $file -PathType Leaf)){throw "Thiếu tệp kiểm thử cục bộ $file"}
  }
  $config=Get-Content -LiteralPath firebase/afterglow-social-emulator.json -Raw|ConvertFrom-Json
  if($config.emulators.auth.host -ne '127.0.0.1' -or $config.emulators.firestore.host -ne '127.0.0.1' -or $config.emulators.auth.port -ne 19829 -or $config.emulators.firestore.port -ne 19830){throw 'Unexpected emulator settings'}
  $env:TRIPMATE_M12_PREVIEW='on'
  $env:TRIPMATE_M6_QA='preview'
  & ./scripts/preview-m5.ps1 -Smoke:$Smoke
}finally{
  foreach($name in $prior.Keys){[Environment]::SetEnvironmentVariable($name,$prior[$name],'Process')}
  Pop-Location
}
