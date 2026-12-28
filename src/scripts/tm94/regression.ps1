# The Auth and Firestore emulators live for exactly one complete test run.
[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
Push-Location (Join-Path $PSScriptRoot '../..')
try {
  $localJdk=Join-Path $PWD '.local/toolchains/jdk21'
  if(Test-Path -LiteralPath $localJdk){
    $jdk=Get-ChildItem -LiteralPath $localJdk -Directory -Filter 'jdk-21*' | Select-Object -First 1
    if($jdk -and (Test-Path -LiteralPath (Join-Path $jdk.FullName 'bin/java.exe'))){
      $env:JAVA_HOME=$jdk.FullName
      $env:Path=(Join-Path $jdk.FullName 'bin')+[IO.Path]::PathSeparator+$env:Path
    }
  }
  $env:TRIPMATE_RUN_KIND='canonical-ephemeral'
  $env:METADATA_SERVER_DETECTION='none'
  $env:CI='true'
  $env:FIREBASE_CLI_DISABLE_UPDATE_CHECK='true'
  node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "node scripts/tm94/verify-emulators.mjs && npm.cmd test"
  if($LASTEXITCODE){throw 'TripMate regression failed'}
} finally {
  Pop-Location
}
