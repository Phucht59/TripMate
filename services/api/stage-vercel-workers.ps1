$ErrorActionPreference = 'Stop'
node (Join-Path $PSScriptRoot 'stage-vercel-workers.mjs')
if ($LASTEXITCODE -ne 0) {
    throw "TripMate worker staging failed ($LASTEXITCODE)."
}
