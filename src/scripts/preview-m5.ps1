# From the repository root, run pwsh -NoProfile -File .\src\scripts\preview-m5.ps1
[CmdletBinding()]
param([switch]$Smoke)
$ErrorActionPreference='Stop'
$localJdk=Join-Path $PSScriptRoot '../.local/toolchains/jdk21'
if(Test-Path -LiteralPath $localJdk){
  $jdk=Get-ChildItem -LiteralPath $localJdk -Directory -Filter 'jdk-21*' | Select-Object -First 1
  if($jdk -and (Test-Path -LiteralPath (Join-Path $jdk.FullName 'bin/java.exe'))){
    $env:JAVA_HOME=$jdk.FullName
    $env:Path=(Join-Path $jdk.FullName 'bin')+[IO.Path]::PathSeparator+$env:Path
  }
}
$mode=if($Smoke){'preview-smoke'}else{'preview'}
& (Join-Path $PSScriptRoot 'check-m1.ps1') -Case $mode
