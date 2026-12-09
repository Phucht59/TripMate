$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$workers = Join-Path $root 'services/auth-otp-vercel/workers'
New-Item -ItemType Directory -Force -Path $workers | Out-Null
foreach ($module in @(
    'catalog-mode.mjs', 'editor-b06.mjs', 'firestore-port.mjs',
    'plan-b06.mjs', 'plan-edits.mjs', 'privacy-b12.mjs',
    'publish-b09.mjs', 'share-b10.mjs'
)) {
    Copy-Item -LiteralPath (Join-Path $root "firebase/$module") -Destination $workers -Force
}
