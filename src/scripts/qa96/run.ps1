[CmdletBinding()]
param([ValidatePattern('^[a-z][a-z0-9-]*$')][string]$Case='survey',[ValidatePattern('^[a-zA-Z0-9-]+$')][string]$Run='current')
$ErrorActionPreference='Stop'
Push-Location (Join-Path $PSScriptRoot '../..')
try {
  $jdk=Get-ChildItem -LiteralPath '.local/toolchains/jdk21' -Directory -Filter 'jdk-21*' -ErrorAction SilentlyContinue | Select-Object -First 1
  if($jdk){
    $env:JAVA_HOME=$jdk.FullName
    $env:Path=(Join-Path $jdk.FullName 'bin')+[IO.Path]::PathSeparator+$env:Path
  }
  if(Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue){
    $busy=Get-NetTCPConnection -State Listen|Where-Object { $_.LocalPort -in (19829,19830,19832,19833,9150,4173,8787) }
    if($busy){ throw "QA96 needs unused local ports. Busy ports $($busy.LocalPort)" }
  }
  $env:TRIPMATE_RUN_KIND='canonical-ephemeral'
  $env:METADATA_SERVER_DETECTION='none'
  $env:CI='true'
  $env:FIREBASE_CLI_DISABLE_UPDATE_CHECK='true'
  $key=[System.Security.Cryptography.RSA]::Create(2048)
  $req=[System.Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=127.0.0.1',$key,[System.Security.Cryptography.HashAlgorithmName]::SHA256,[System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
  $san=[System.Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
  $san.AddIpAddress([Net.IPAddress]::Loopback)
  $req.CertificateExtensions.Add($san.Build())
  $cert=$req.CreateSelfSigned([DateTimeOffset]::Now.AddMinutes(-1),[DateTimeOffset]::Now.AddHours(8))
  $env:TRIPMATE_REVIEW_PFX=[Convert]::ToBase64String($cert.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx))
  $env:TRIPMATE_REVIEW_CERT=[Convert]::ToBase64String($cert.Export([Security.Cryptography.X509Certificates.X509ContentType]::Cert))
  $cert.Dispose()
  $key.Dispose()
  $entry=if($Case -eq 'control'){'control'}else{'lab'}
  node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "node --experimental-strip-types scripts/qa96/$entry.mjs $Case $Run"
  if($LASTEXITCODE){throw "QA96 $Case failed"}
} finally {
  $env:TRIPMATE_REVIEW_PFX=$null
  $env:TRIPMATE_REVIEW_CERT=$null
  Pop-Location
}
