# Local-only cutover rehearsal. Node 24, Edge, JDK 21, CLI from src/firebase.
[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
  $env:TRIPMATE_RUN_KIND='canonical-ephemeral'
  $env:METADATA_SERVER_DETECTION='none'
  $env:CI='true'
  $env:FIREBASE_CLI_DISABLE_UPDATE_CHECK='true'
  $baseline='.local/m5-4149b3fd'
  if(!(Test-Path "$baseline/node_modules/vite/package.json")){
    if(Test-Path $baseline){throw 'Baseline folder exists but installation was incomplete'}
    New-Item -ItemType Directory -Path $baseline | Out-Null
    git -C .. archive --format=tar -o "src/$baseline/client.tar" 4149b3fd:src
    if($LASTEXITCODE){throw 'Missing baseline commit'}
    Push-Location $baseline
    try {
      tar.exe -xf client.tar
      if($LASTEXITCODE){throw 'Baseline extraction failed'}
      npm.cmd ci --no-audit --no-fund --prefer-offline
      if($LASTEXITCODE){throw 'Baseline installation failed'}
    }finally{ Pop-Location }
  }
  $env:TRIPMATE_AUDIT_EXISTING_PASSWORD=[Guid]::NewGuid().ToString('N')
  $env:TRIPMATE_RECOVERY_RUN='.local/t26-'+[Guid]::NewGuid().ToString('N')
  $dir=$env:TRIPMATE_RECOVERY_RUN
  New-Item -ItemType Directory -Path $dir | Out-Null
  $key=[System.Security.Cryptography.RSA]::Create(2048)
  $request=[System.Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=127.0.0.1',$key,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
  $cert=$request.CreateSelfSigned([DateTimeOffset]::Now.AddMinutes(-1),[DateTimeOffset]::Now.AddHours(1))
  $env:TRIPMATE_REVIEW_PFX=[Convert]::ToBase64String($cert.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx))
  $env:TRIPMATE_REVIEW_SPKI=[Convert]::ToBase64String([Security.Cryptography.SHA256]::HashData($key.ExportSubjectPublicKeyInfo()))
  $cert.Dispose()
  $key.Dispose()

  function Invoke-RecoveryStage([string]$phase,[string]$restore,[string]$export){
    $flags=@()
    if($restore){$flags+="--import=$dir/$restore"}
    if($export){$flags+="--export-on-exit=$dir/$export"}
    node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json @flags "node --experimental-strip-types scripts/check-m5-restore.mjs $phase"
    if($LASTEXITCODE){throw "Recovery stage $phase failed"}
    if($export -and !(Test-Path "$dir/$export/firebase-export-metadata.json")){throw 'Missing emulator backup'}
  }
  Write-Output $dir
  Invoke-RecoveryStage 'old' '' 'before'
  Invoke-RecoveryStage 'new' 'before' 'after'
  Invoke-RecoveryStage 'rollback' 'before' ''
  Invoke-RecoveryStage 'forward' 'after' ''
}finally{
  $env:TRIPMATE_AUDIT_EXISTING_PASSWORD=$null
  $env:TRIPMATE_REVIEW_PFX=$null
  $env:TRIPMATE_REVIEW_SPKI=$null
  $env:TRIPMATE_RECOVERY_RUN=$null
  Pop-Location
}
