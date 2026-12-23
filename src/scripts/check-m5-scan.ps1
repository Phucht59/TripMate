# JDK 21. Use only the ephemeral Auth + Firestore pair on loopback.
[CmdletBinding()]
param([ValidateSet('rules','workload','all')][string]$Case='rules')
$ErrorActionPreference='Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
  $jarPath=(Get-Item -LiteralPath (Join-Path $HOME '.cache/firebase/emulators/cloud-firestore-emulator-v1.22.0.jar')).FullName
  if ((Get-FileHash -LiteralPath $jarPath -Algorithm SHA256).Hash -ne '9B6498B7F62714D67F48F59B3818883CD682DBCD46B9F59511DE81C97BB5166C'){
    throw 'Probe requires the exact Firestore emulator build used for calibration.'
  }
  $dir=New-Item -ItemType Directory -Path (Join-Path '.local/m5-scan' ([guid]::NewGuid().ToString('N'))) -Force
  $classDir=New-Item -ItemType Directory -Path (Join-Path $dir 'classes')
  $jdk=Get-ChildItem -Path .local/toolchains/jdk21 -Directory | Select-Object -First 1
  $proxy=Join-Path $dir 'counter.jar'
  $manifest=Join-Path $dir 'manifest.txt'
  Set-Content -LiteralPath $manifest -Encoding ascii -Value 'Premain-Class: TripMateScanProbe'
  $access='--add-exports=java.base/jdk.internal.org.objectweb.asm=ALL-UNNAMED'
  & "$jdk/bin/javac.exe" $access -d $classDir.FullName scripts/TripMateScanProbe.java
  if ($LASTEXITCODE){throw 'Counter compilation failed'}
  & "$jdk/bin/jar.exe" cfm $proxy $manifest -C $classDir.FullName .
  if ($LASTEXITCODE){throw 'Counter packaging failed'}

  function Invoke-TripMateScanRun([string]$label,[string]$task,[bool]$observe){
    $info=[Diagnostics.ProcessStartInfo]::new()
    $info.FileName=(Get-Command node.exe).Source
    $info.WorkingDirectory=(Get-Location).Path
    $info.UseShellExecute=$false
    $info.CreateNoWindow=$true
    foreach($arg in 'firebase/node_modules/firebase-tools/lib/bin/firebase.js','emulators:exec','--project','demo-tripmate-foundation','--only','auth,firestore','--config','firebase/afterglow-social-emulator.json',("node --experimental-strip-types scripts/"+$task)){
      $info.ArgumentList.Add($arg)
    }
    $envs=$info.Environment
    $envs['JAVA_HOME']=$jdk.FullName
    $envs['PATH']=$jdk.FullName+'\bin;'+$env:Path
    $envs['TRIPMATE_RUN_KIND']='canonical-ephemeral'
    $envs['FIREBASE_CLI_DISABLE_UPDATE_CHECK']='true'
    $envs['METADATA_SERVER_DETECTION']='none'
    $envs['CI']='true'
    $envs['TRIPMATE_SCAN_LABEL']=$label
    if($observe){
      $counter=Join-Path $dir ($label+'.events')
      $envs['TRIPMATE_SCAN_EMULATOR']=$jarPath
      $envs['TRIPMATE_SCAN_FILE']=$counter
      $envs['JAVA_TOOL_OPTIONS']=($env:JAVA_TOOL_OPTIONS+' '+$access+' "-javaagent:'+$proxy+'='+$counter+'"').Trim()
    }else{
      [void]$envs.Remove('TRIPMATE_SCAN_FILE')
    }
    $process=[Diagnostics.Process]::Start($info)
    $process.WaitForExit()
    if ($process.ExitCode){throw "Scan case $label failed"}
    $process.Dispose()
  }
  if($Case -ne 'workload'){
    Invoke-TripMateScanRun 'measured' 'check-m5-rules.mjs' $true
    Invoke-TripMateScanRun 'control' 'check-m5-rules.mjs' $false
  }
  if($Case -ne 'rules'){
    foreach($size in 'small','large'){
      foreach($config in 'before','after','notes'){
        $task='check-m5-workload.mjs'
        if($size -eq 'large'){$task+=' --large'}
        if($config -ne 'after'){$task+=" --$config"}
        Invoke-TripMateScanRun "$size-$config" $task $true
      }
    }
  }
} finally {
  Pop-Location
}
