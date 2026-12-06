param(
    [ValidateRange(1024,65535)][int]$Port = 7364,
    [switch]$SampleWorkspace,
    [switch]$BuildOnly,
    [switch]$ServeOnly
)
$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$activate = Join-Path $project '.local/activate.ps1'
if (Test-Path -LiteralPath $activate) { . $activate }
$app = Join-Path $project 'app'
$output = Join-Path $app $(if ($SampleWorkspace) { 'build/tripmate-web-sample' } else { 'build/tripmate-web' })
if (-not $ServeOnly) {
    Push-Location $app
    try {
        $sample = ([bool]$SampleWorkspace).ToString().ToLowerInvariant()
        & flutter build web --release --no-pub --no-web-resources-cdn --no-wasm-dry-run --target=lib/main_coastal.dart "--dart-define=TRIPMATE_SAMPLE_WORKSPACE=$sample" "--output=$output"
        if ($LASTEXITCODE -ne 0) { throw "Coastal preview build failed ($LASTEXITCODE)." }
    } finally { Pop-Location }
    $bootstrapPath = Join-Path $output 'flutter_bootstrap.js'
    $bootstrap = [IO.File]::ReadAllText($bootstrapPath)
    # Keep Flutter's generated loader/config and substitute the fixture bootstrap in the build output.
    $bootstrap = [regex]::Replace($bootstrap, '(?s)async function startTripMate\(\).*\z', '_flutter.loader.load();')
    if ($bootstrap.Contains('firebase-sdk') -or -not $bootstrap.TrimEnd().EndsWith('_flutter.loader.load();')) {
        throw 'The generated Flutter bootstrap could not be isolated.'
    }
    [IO.File]::WriteAllText($bootstrapPath, $bootstrap)
    $indexPath = Join-Path $output 'index.html'
    $index = [IO.File]::ReadAllText($indexPath).Replace('<title>tripmate</title>', '<title>TripMate · Travel your way</title>')
    $index = $index.Replace("connect-src 'self' http://127.0.0.1:8080 http://127.0.0.1:9099; img-src 'self' data: blob:", "connect-src 'self' https://thumb.wikimedia.org; img-src 'self' data: blob: https://thumb.wikimedia.org")
    [IO.File]::WriteAllText($indexPath, $index)
}
if (-not $BuildOnly) {
    & node (Join-Path $PSScriptRoot 'coastal-serve.mjs') $output $Port
    exit $LASTEXITCODE
}
Write-Host "TripMate release built at $output"
