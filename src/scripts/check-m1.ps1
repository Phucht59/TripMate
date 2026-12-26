# Run from any directory with Node 24, JDK 21 and Edge installed.
[CmdletBinding()]
param(
  [ValidateSet('flow','pixel','tab-path','audience','rotation','typing','size','discussion','desktop','tabs','hearts','menus','pins','pilot','sort-motion','chat-motion','compose','search-motion','motion','deep','layout','preview','preview-smoke','a11y','directory','usage','handoff','manualplan','constraints','routecheck','weekend','phases','offline','ranking','offers','questions','footprints','recap','consent','maplink','remix','together','prep','mine','near','deposit','limits','fund','split','ideas','rounds','finance','live','frame','skip','towns','shelf','starter','film','priority','pin','totals','reader','year','navigation','midnight','storage','export','ledger','clash','edit-post','hide','arrange','calendar','locks','withdrawal','album','members','account','profile','inbox','purpose','guides','saved','facts','filters','community','access','faults','stories','shell','review','before')][string]$Case = 'flow',
  [string]$Baseline,
  [switch]$RecordJourney
)
$ErrorActionPreference = 'Stop'
if ($Case -eq 'before' -and -not $Baseline) { throw 'Supply the absolute path to the baseline src directory.' }
Push-Location (Join-Path $PSScriptRoot '..')
try {
  if($Case -eq 'pixel'){
    $adb=Join-Path $env:ANDROID_HOME 'platform-tools/adb.exe'
    if ((& $adb -s emulator-5584 shell getprop ro.boot.qemu.avd_name) -ne 'TripMate_Pixel_API35') {throw 'Only run on the isolated TripMate QA emulator.'}
    if ((& $adb -s emulator-5584 shell getprop sys.boot_completed) -ne '1') {throw 'Wait for the QA emulator to boot.'}
    & $adb -s emulator-5584 reverse tcp:4173 tcp:4173
    if($LASTEXITCODE){throw 'Could not connect to local demo.'}
    $pixelConnected=$true
  }
  $env:TRIPMATE_RUN_KIND='canonical-ephemeral'
  $env:METADATA_SERVER_DETECTION='none'
  $env:CI='true'
  $env:FIREBASE_CLI_DISABLE_UPDATE_CHECK='true'
  $env:TRIPMATE_REVIEW_BASE=$Baseline
  $key=[System.Security.Cryptography.RSA]::Create(2048)
  $request=[System.Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=127.0.0.1',$key,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
  if($Case -in 'handoff','compose','preview','preview-smoke'){$san=[System.Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new();$san.AddIpAddress([Net.IPAddress]::Loopback);if($env:TRIPMATE_TM94 -eq 'admin'){$san.AddDnsName('localhost')};$request.CertificateExtensions.Add($san.Build());}
  $cert=$request.CreateSelfSigned([DateTimeOffset]::Now.AddMinutes(-1),[DateTimeOffset]::Now.AddHours(1))
  $env:TRIPMATE_REVIEW_PFX=[Convert]::ToBase64String($cert.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx))
  if($Case -in 'offline','preview','preview-smoke','pixel') { $env:TRIPMATE_REVIEW_SPKI=[Convert]::ToBase64String([Security.Cryptography.SHA256]::HashData($key.ExportSubjectPublicKeyInfo())) }
  if($Case -in 'handoff','compose','preview','preview-smoke'){ $env:TRIPMATE_REVIEW_CERT=[Convert]::ToBase64String($cert.Export([Security.Cryptography.X509Certificates.X509ContentType]::Cert)) }
  $cert.Dispose()
  $key.Dispose()
  $flags = "--$Case"
  if ($Case -eq 'preview-smoke' -and $env:TRIPMATE_NEXT -eq 'disc' -and $env:TRIPMATE_DISC_REUSE -eq 'on') { $flags += ' --reuse' }
  if ($RecordJourney) {
    if ($Case -ne 'flow') { throw 'RecordJourney requires -Case flow' }
    $flags += ' --record-journey'
  }
  if ($Case -eq 'film' -and $Baseline) { $flags += ' --before' }
  node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-tripmate-foundation --only auth,firestore --config firebase/afterglow-social-emulator.json "node --experimental-strip-types scripts/check-m1.mjs $flags"
  if($LASTEXITCODE -ne 0){throw "M1 $Case failed. See .local/m1."}
} finally {
  if ($pixelConnected) { & $adb -s emulator-5584 reverse --remove tcp:4173 }
  $env:TRIPMATE_REVIEW_CERT=$null
  $env:TRIPMATE_REVIEW_PFX=$null
  $env:TRIPMATE_REVIEW_SPKI=$null
  Pop-Location
}
