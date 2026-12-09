param(
    [ValidatePattern('^b13d-gate-a-[a-zA-Z0-9-]+$')][string]$RunId,
    [switch]$Deploy,
    [string]$Approval
)
. "$PSScriptRoot/common.ps1"
Assert-NoCredentialEnv
$lock = Require-Locks
Assert-ToolVersions $lock
if (-not $RunId) { $RunId = 'b13d-gate-a-' + (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssfffZ') }
if ($Deploy -and -not $Approval) { throw 'Gate A requires a separate Owner approval record.' }
if ($Approval -and -not $Deploy) { throw 'Use an approval only with -Deploy.' }
$argsList = @('firebase/b13d/deploy.mjs', '--output', "../report/docs/evidence/$RunId")
if ($Deploy) { $argsList += @('--deploy', '--approval', $Approval) }
Push-Location $Root
try { Invoke-Checked 'node' $argsList }
finally { Pop-Location }
