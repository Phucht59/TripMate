param(
    [ValidateRange(1024,65535)][int]$Port = 7415,
    [switch]$WithMedia,
    [switch]$WithVideo,
    [switch]$WithOffline,
    [switch]$BuildOnly,
    [switch]$ServeOnly
)
$ErrorActionPreference = 'Stop'
if ($BuildOnly -and $ServeOnly) { throw 'Choose either -BuildOnly or -ServeOnly.' }
if ($WithVideo) { $WithMedia = $true }
$project = Split-Path -Parent $PSScriptRoot
$activate = Join-Path $project '.local/activate.ps1'
if (Test-Path -LiteralPath $activate) { . $activate }
$app = Join-Path $project 'app'
$output = Join-Path $app $(if ($WithOffline) { 'build/afterglow-offline' } else { 'build/afterglow' })
if (-not $ServeOnly) {
    & node (Join-Path $project 'firebase/prepare-web.mjs')
    if ($LASTEXITCODE -ne 0) { throw 'Local Firebase SDK preparation failed.' }
    Push-Location $app
    try {
        & flutter build web --release --no-pub --no-web-resources-cdn --no-wasm-dry-run `
            --dart-define=TRIPMATE_MODE=LOCAL_FIXTURE --dart-define=TRIPMATE_AFTERGLOW=true `
            --dart-define=TRIPMATE_AFTERGLOW_MEDIA_ENDPOINT=http://127.0.0.1:7416/v5/media `
            "--dart-define=TRIPMATE_AFTERGLOW_MEDIA=$(([bool]$WithMedia).ToString().ToLowerInvariant())" `
            "--dart-define=TRIPMATE_AFTERGLOW_OFFLINE=$(([bool]$WithOffline).ToString().ToLowerInvariant())" `
            "--dart-define=TRIPMATE_AFTERGLOW_VIDEO=$(([bool]$WithVideo).ToString().ToLowerInvariant())" "--output=$output"
        if ($LASTEXITCODE -ne 0) { throw "Afterglow build failed ($LASTEXITCODE)." }
    } finally { Pop-Location }
    $indexPath = Join-Path $output 'index.html'
    $index = [IO.File]::ReadAllText($indexPath).
        Replace('<title>tripmate</title>', '<title>TripMate Afterglow</title>').
        Replace('type="image/png" href="favicon.png"', 'type="image/svg+xml" href="afterglow/app-icon.svg"').
        Replace('href="manifest.json"', 'href="afterglow/manifest.json"').
        Replace('A new Flutter project.', 'Plan trips and explore Singapore with TripMate.')
    if ($WithMedia) {
        $index = $index.Replace('http://127.0.0.1:9099; img-src', 'http://127.0.0.1:9099 http://127.0.0.1:7416; img-src')
    }
    if ($WithVideo) {
        $index = $index.Replace("img-src 'self' data: blob:", "img-src 'self' data: blob:; media-src 'self' blob:")
    }
    if ($WithOffline) {
        $index = $index.Replace('<meta charset="UTF-8">', '<meta charset="UTF-8"><meta name="tripmate-prepared-web">')
    }
    [IO.File]::WriteAllText($indexPath, $index)
    # CanvasKit preloads the manifest. Exclude font families used by other entry points.
    $fontManifestPath = Join-Path $output 'assets/FontManifest.json'
    $fontManifest = ConvertFrom-Json -InputObject ([IO.File]::ReadAllText($fontManifestPath))
    $afterglowFonts = @($fontManifest | Where-Object { $_.family -notin 'CoastalInter', 'Newsreader' })
    [IO.File]::WriteAllText($fontManifestPath, (ConvertTo-Json -InputObject $afterglowFonts -Depth 8 -Compress))
    if ($WithOffline) {
        $runtimeFiles = @(
            'index.html', 'main.dart.js', 'flutter_bootstrap.js',
            'firebase-sdk/firebase-app.js', 'firebase-sdk/firebase-auth.js', 'firebase-sdk/firebase-firestore-pipelines.js',
            'afterglow/app-icon.svg', 'afterglow/manifest.json', 'afterglow/prepared-vault.js',
            'canvaskit/canvaskit.js', 'canvaskit/canvaskit.wasm',
            'assets/AssetManifest.bin', 'assets/AssetManifest.bin.json', 'assets/FontManifest.json'
        )
        foreach ($folder in @('assets/assets/afterglow', 'assets/fonts', 'assets/packages', 'assets/shaders')) {
            $runtimeFiles += @(Get-ChildItem -LiteralPath (Join-Path $output $folder) -File -Recurse |
                ForEach-Object { [IO.Path]::GetRelativePath($output, $_.FullName).Replace('\', '/') })
        }
        $runtimeFiles = @($runtimeFiles | Sort-Object -Unique)
        $sha256 = [Security.Cryptography.SHA256]::Create()
        try {
            $manifestHashes = @($runtimeFiles | ForEach-Object {
                (Get-FileHash -LiteralPath (Join-Path $output $_) -Algorithm SHA256).Hash
            }) -join ''
            $version = [Convert]::ToHexString($sha256.ComputeHash([Text.Encoding]::UTF8.GetBytes($manifestHashes))).Substring(0, 20).ToLowerInvariant()
        } finally { $sha256.Dispose() }
        $files = ConvertTo-Json -InputObject @($runtimeFiles | ForEach-Object { '/' + $_ }) -Compress
        $worker = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'afterglow-prepared-worker.js')).Replace('__VERSION__', $version).Replace('__FILES__', $files)
        [IO.File]::WriteAllText((Join-Path $output 'afterglow-prepared-worker.js'), $worker)
    }
}
if (-not $BuildOnly) {
    $staticPython = if ($env:TRIPMATE_STATIC_PYTHON) { $env:TRIPMATE_STATIC_PYTHON } else { 'python' }
    & $staticPython -m http.server $Port --bind 127.0.0.1 --directory $output
    exit $LASTEXITCODE
}
