[CmdletBinding()]
param([switch]$Rehearse)
$ErrorActionPreference='Stop'
Push-Location (Join-Path $PSScriptRoot '../..')
try {
  if(!(Test-Path -LiteralPath 'firebase/node_modules/firebase-tools/lib/bin/firebase.js') -or !(Test-Path -LiteralPath 'node_modules/playwright-core/package.json')){
    throw 'Thiếu các gói ở thư mục src hoặc firebase. Xem hướng dẫn thử riêng.'
  }
  $env:TRIPMATE_DALAT_ONLY=if($Rehearse){'c20-check'}else{'c20'}
  $env:TRIPMATE_ADMIN='off'
  $env:VITE_TRIPMATE_ADMIN='off'
  $env:TRIPMATE_DISC_EXAMPLES='off'
  $env:TRIPMATE_DISC_SUPPLY='off'
  $env:TRIPMATE_DISC_REUSE='off'
  Write-Host 'TripMate  ·  Đang mở môi trường riêng trên máy. Đợi đến khi thấy màn hình Quan sát.'
  & (Join-Path $PSScriptRoot 'check.ps1') -Suite dalat -Interactive:(-not $Rehearse)
  if($LASTEXITCODE){throw 'Phiên thử gặp lỗi.'}
  if(!$Rehearse -and (Test-Path -LiteralPath '.local/tm94/c20/Ket-qua.csv')){
    Write-Host 'Phiếu tổng hợp trên máy' (Resolve-Path -LiteralPath '.local/tm94/c20/Ket-qua.csv')
  }
} finally {
  Pop-Location
}
