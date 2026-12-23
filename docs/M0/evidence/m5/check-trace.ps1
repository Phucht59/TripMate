# Check the history and local evidence paths. This does not execute product tests.
$ErrorActionPreference='Stop'
$root=(Get-Item (Join-Path $PSScriptRoot '../..')).FullName
$history=Import-Csv -LiteralPath (Join-Path $root 'TRACE.csv')
if($history | Group-Object ID | Where-Object Count -gt 1){ throw 'Duplicate trace key' }
function Test-TripMateCoverage([string]$sourcePattern,[string]$reviewPattern,[int]$expected){
  $source=@($history | Where-Object ID -match $sourcePattern)
  if($source.Count -ne $expected){throw "Unexpected source size $($source.Count)"}
  $latest=@{}
  foreach($row in ($history|Where-Object ID -match $reviewPattern)){
    $latest[$row.'Nguồn']=$row
  }
  $diff=Compare-Object -ReferenceObject @($source.ID) -DifferenceObject @($latest.Keys)
  if($diff){throw ($diff | Out-String)}
  $references=0
  foreach($row in $latest.Values){
    foreach($ref in (($row.'Bằng chứng hoặc điểm kiểm' -split ' · ')[-1] -split ' \| ')){
      $item=Get-Item -LiteralPath (Join-Path $root $ref)
      if(!$item.FullName.StartsWith(($root+[IO.Path]::DirectorySeparatorChar)) -or $item.PSIsContainer -or !$item.Length){throw "Missing file $ref"}
      if($item.Extension -eq '.json'){
        $json=Get-Content -Raw -LiteralPath $item | ConvertFrom-Json -AsHashtable -Depth 100
        if($null -eq $json){throw "Empty JSON $ref"}
      }
      $references++
    }
  }
  Write-Output "$expected sources, $references evidence references"
  $latest.Values | Group-Object 'Trạng thái' | ForEach-Object {Write-Output "$($_.Name) $($_.Count)"}
  foreach($row in $latest.Values | Where-Object 'Trạng thái' -ne 'PASS'){
    Write-Output "$($row.'Nguồn') $($row.'Trạng thái') $($row.'Điều kiện nghiệm thu')"
  }
}
Test-TripMateCoverage '^[AFDRBSX]\d\d(\.\d\d)?$' '^M5\.20261223\.(REVIEW|RECHECK)\.' 152
Test-TripMateCoverage '^T\d\d$' '^M5\.20261223\.QA\.T[0-9][0-9](\.|$)' 26
Test-TripMateCoverage '^URL-\d\d$' '^M5\.20261223\.QA\.URL-\d\d$' 32
