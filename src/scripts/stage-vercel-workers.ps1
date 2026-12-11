$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
node (Join-Path $root 'services/auth-otp-vercel/stage-vercel-workers.mjs')
if ($LASTEXITCODE -ne 0) {
    throw "TripMate worker staging failed ($LASTEXITCODE)."
}
