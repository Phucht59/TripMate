param([string]$Config = '.local/firebase-production.json')
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$configPath = Join-Path $root $Config
if (-not (Test-Path -LiteralPath $configPath)) {
    throw "Missing $Config. Create it from the Firebase Web app config; this script never deploys."
}
$options = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
$required = @(
    'TRIPMATE_MODE', 'TRIPMATE_PROJECT', 'TRIPMATE_FIREBASE_API_KEY',
    'TRIPMATE_FIREBASE_APP_ID', 'TRIPMATE_FIREBASE_MESSAGING_SENDER_ID'
)
foreach ($key in $required) {
    if (-not $options.$key -or [string]::IsNullOrWhiteSpace([string]$options.$key)) {
        throw "Missing $key in $Config."
    }
}
if ($options.TRIPMATE_MODE -ne 'PRODUCTION' -or
    $options.TRIPMATE_PROJECT.StartsWith('demo-') -or
    [string]$options.TRIPMATE_FIREBASE_APP_ID -notmatch '^1:\d+:web:[A-Za-z0-9]+$') {
    throw 'The production config must name a non-demo Firebase Web project.'
}
$authOtpEndpoint = 'https://api.heytripmate.me/v5/auth'
$hostingPath = Join-Path $root 'firebase/build/hosting'
$mediaEndpoint = [string]$options.TRIPMATE_AFTERGLOW_MEDIA_ENDPOINT
$mediaUri = $null
if (-not [string]::IsNullOrWhiteSpace($mediaEndpoint)) {
    if (-not [Uri]::TryCreate($mediaEndpoint, [UriKind]::Absolute, [ref]$mediaUri) -or
        $mediaUri.Scheme -ne 'https' -or $mediaUri.Host -in @('localhost', '127.0.0.1') -or
        -not $mediaUri.AbsolutePath.EndsWith('/v5/media', [StringComparison]::Ordinal) -or
        $mediaUri.Query -or $mediaUri.Fragment -or $mediaUri.UserInfo) {
        throw 'TRIPMATE_AFTERGLOW_MEDIA_ENDPOINT must be an HTTPS media-function URL ending in /v5/media.'
    }
}
Push-Location (Join-Path $root 'firebase')
try {
    & node prepare-web.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Firebase Web SDK preparation failed.' }
} finally { Pop-Location }
Push-Location (Join-Path $root 'app')
try {
    $buildArguments = @(
        'build', 'web', '--release', '--no-pub', '--no-web-resources-cdn',
        '--no-wasm-dry-run', '--optimization-level=1', '--pwa-strategy=none',
        '--target=lib/main.dart', '--dart-define=TRIPMATE_AFTERGLOW=true',
        "--dart-define=TRIPMATE_AFTERGLOW_MEDIA=$(([bool]$mediaUri).ToString().ToLowerInvariant())",
        "--dart-define=TRIPMATE_AFTERGLOW_MEDIA_ENDPOINT=$mediaEndpoint",
        "--dart-define-from-file=$configPath",
        "--dart-define=TRIPMATE_AUTH_OTP_ENDPOINT=$authOtpEndpoint", "--output=$hostingPath"
    )
    & flutter @buildArguments
    if ($LASTEXITCODE -ne 0) { throw "Production build failed ($LASTEXITCODE)." }
    $indexPath = Join-Path $hostingPath 'index.html'
    $index = [IO.File]::ReadAllText($indexPath)
    $productionConnect = "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://accounts.google.com https://apis.google.com https://api.heytripmate.me"
    if ($mediaUri) { $productionConnect += ' ' + $mediaUri.GetLeftPart([UriPartial]::Authority) }
    $productionConnect += ';'
    if (-not $index.Contains("connect-src 'self' http://127.0.0.1:8080 http://127.0.0.1:9099;")) {
        throw 'The web CSP template changed. Check the TripMate production connect-src policy.'
    }
    $index = $index.Replace("connect-src 'self' http://127.0.0.1:8080 http://127.0.0.1:9099;", $productionConnect)
    [IO.File]::WriteAllText($indexPath, $index)
} finally { Pop-Location }
Write-Host "Production artifact built at $hostingPath. No deploy was performed."
