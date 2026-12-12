param([Parameter(Mandatory)][ValidateSet('stg','prod')][string]$Tier)
$ErrorActionPreference = 'Stop'
$projectIds = @{stg='prj_FPA62CpxAuphaQ8jsqDlLxiuHD6q';prod='prj_sKjMiS2RdevadUUoyEFEPANPuoW8'}
Push-Location ".local/launch/api-$Tier"
try {
  $linked = Get-Content -Raw -LiteralPath .vercel/project.json | ConvertFrom-Json
  if ($linked.projectId -ne $projectIds[$Tier]) {throw 'Project mismatch'}
  if (Test-Path -LiteralPath "../media-$Tier.pub") {throw 'Public key already exists. Use a planned rotation.'}
  # The private PKCS8 value goes only to the CLI on stdin. Never pass it as an argument.
  $code = @'
const {generateKeyPairSync}=require('node:crypto');
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
require('node:fs').writeFileSync('../media-'+process.argv[1]+'.pub',publicKey.export({format:'jwk'}).x,{flag:'wx'});
process.stdout.write(privateKey.export({format:'der',type:'pkcs8'}).toString('base64'));
'@
  node -e $code $Tier | vercel env add TRIPMATE_MEDIA_SIGNING_KEY --sensitive --environment production --yes --scope trip-mate8 --non-interactive *> $null
  if ($LASTEXITCODE -ne 0) {throw 'Vercel secret creation failed. Inspect variable names before retrying.'}
  Write-Output "Sensitive signing key configured for $Tier"
} finally {Pop-Location}
