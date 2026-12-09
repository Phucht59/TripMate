param([string]$Address,[switch]$CertificateOnly)
. "$PSScriptRoot/common.ps1"
Assert-NoCredentialEnv
$pointer = Join-Path $LocalDir 'b14/build-path.txt'
if (-not (Test-Path -LiteralPath $pointer)) { throw 'Run scripts/build-b14.ps1 first.' }
$build = (Resolve-Path -LiteralPath (Get-Content -Raw -LiteralPath $pointer).Trim()).Path
$buildRoot = (Resolve-Path -LiteralPath (Join-Path $Root 'app/build')).Path + [IO.Path]::DirectorySeparatorChar
if (-not $build.StartsWith($buildRoot,[StringComparison]::OrdinalIgnoreCase) -or
    (Split-Path $build -Leaf) -notmatch '^b14-\d{8}T\d{9}Z$') { throw 'Invalid B14 build path.' }
if (-not $Address) {
    $adapters = @(Get-NetIPConfiguration | Where-Object IPv4DefaultGateway)
    if ($adapters.Count -ne 1) { throw 'Pass -Address with the laptop IPv4 on the Wi-Fi shared by the iPhone.' }
    $Address = $adapters[0].IPv4Address.IPAddress
}
if ($Address -eq '127.0.0.1') {
    $prefix = 8
} else {
    if ($Address -notmatch '^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)\d') { throw 'Use a private IPv4 address.' }
    $route = @(Get-NetIPAddress -AddressFamily IPv4 -IPAddress $Address)
    if ($route.Count -ne 1) { throw 'Use an IPv4 assigned to this laptop.' }
    $prefix = $route[0].PrefixLength
}
$parsedAddress = [System.Net.IPAddress]::Parse($Address)
if ($parsedAddress.ToString() -cne $Address) { throw 'Use a canonical IPv4 address.' }
$openssl = (Get-Command openssl.exe -ErrorAction SilentlyContinue).Source
if (-not $openssl) { $openssl = Join-Path $env:ProgramFiles 'Git/usr/bin/openssl.exe' }
if (-not (Test-Path -LiteralPath $openssl)) { throw 'OpenSSL from Git for Windows is required.' }
$tls = Join-Path $env:LOCALAPPDATA "TripMate/B14/$Address"
New-Item -ItemType Directory -Force -Path $tls | Out-Null
$server = Join-Path $tls 'server.crt'
$serverKey = Join-Path $tls 'server.key'
$ca = Join-Path $tls 'tripmate-b14-ca.cer'
if (-not (Test-Path -LiteralPath $server) -and -not (Test-Path -LiteralPath $serverKey) -and
    -not (Test-Path -LiteralPath $ca)) {
    $staging = Join-Path $tls ([Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $staging | Out-Null
    $caKey = Join-Path $staging 'ca.key'
    $caPem = Join-Path $staging 'ca.pem'
    $csr = Join-Path $staging 'server.csr'
    $extension = Join-Path $staging 'server.ext'
    Set-Content -Encoding ascii -LiteralPath $extension -Value @('basicConstraints=critical,CA:FALSE',
        'keyUsage=critical,digitalSignature,keyEncipherment','extendedKeyUsage=serverAuth',"subjectAltName=IP:$Address")
    try {
        $label = "TripMate B14 Local CA $Address"
        Invoke-Checked $openssl @('req','-x509','-newkey','rsa:2048','-noenc','-sha256','-days','30',
            '-subj',"/CN=$label",'-keyout',$caKey,'-out',$caPem,
            '-addext','basicConstraints=critical,CA:TRUE,pathlen:0','-addext','keyUsage=critical,keyCertSign,cRLSign')
        Invoke-Checked $openssl @('req','-new','-newkey','rsa:2048','-noenc','-subj',"/CN=$Address",
            '-keyout',$serverKey,'-out',$csr)
        $serial = '0x' + [Guid]::NewGuid().ToString('N')
        Invoke-Checked $openssl @('x509','-req','-in',$csr,'-CA',$caPem,'-CAkey',$caKey,
            '-set_serial',$serial,'-days','21','-sha256','-extfile',$extension,'-out',$server)
        Invoke-Checked $openssl @('x509','-in',$caPem,'-outform','DER','-out',$ca)
    } finally {
        if (Test-Path -LiteralPath $caKey) { Remove-Item -LiteralPath $caKey }
    }
}
foreach ($file in @($server,$serverKey,$ca)) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw 'Incomplete local TLS setup. See the B14 runbook.' }
}
Invoke-Checked $openssl @('x509','-in',$server,'-checkend','0','-noout')
Invoke-Checked $openssl @('x509','-inform','DER','-in',$ca,'-noout','-fingerprint','-sha256')
if (-not $CertificateOnly) {
    Invoke-Checked 'node' @((Join-Path $PSScriptRoot 'b14/serve.mjs'),$Address,"$prefix",$build,$tls)
}
