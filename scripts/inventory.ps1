param([ValidateSet('Unknown','AndroidPhysical','AndroidEmulatorOnly','iPhoneWithMac','iPhoneNoMac','Both')][string]$PhonePath='Unknown', [string]$PhoneModelAndOS='Not recorded', [ValidateSet('Unknown','Available','Unavailable')][string]$BackupMedium='Unknown')
. "$PSScriptRoot/common.ps1"
# No installer or SDK execution. No serials, machine name, account names or raw paths.
$os=Get-CimInstance Win32_OperatingSystem
$cpu=@(Get-CimInstance Win32_Processor | Select-Object Name,NumberOfCores,NumberOfLogicalProcessors,VirtualizationFirmwareEnabled)
$machine=Get-CimInstance Win32_ComputerSystem
$driveRoot=[System.IO.Path]::GetPathRoot($Root)
if ($driveRoot -notmatch '^[A-Za-z]:\\$') { throw 'Use a local drive, not a network/UNC path.' }
$letter=$driveRoot.Substring(0,1)
$disk=Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='$letter`:'"
if (-not $disk -or -not $disk.Size) { throw 'Could not measure project disk.' }
$ram=[math]::Round($machine.TotalPhysicalMemory/1GB,2)
$free=[math]::Round($disk.FreeSpace/1GB,2)
$capacity=[math]::Round($disk.Size/1GB,2)
$reserve=[math]::Round([math]::Max(10,0.15*$capacity),2)
$profile=if($ram -ge 31){'H3'}elseif($ram -ge 15){'H2'}elseif($ram -ge 7){'H1'}else{'BELOW_H1'}
$cap=switch($profile){'H3'{30};'H2'{15};'H1'{5};default{0}}
$usedPercent=[math]::Round(100*(1-($os.FreePhysicalMemory*1KB/$machine.TotalPhysicalMemory)),1)
$tools=[ordered]@{}
foreach($tool in @('git','flutter','dart','node','npm.cmd','java','python','adb','code','chrome','msedge')) {$tools[$tool]=[bool](Get-Command $tool -ErrorAction SilentlyContinue)}
$result=[ordered]@{
    recordedAt=(Get-Date).ToUniversalTime().ToString('o'); os=$os.Caption; osVersion=$os.Version; architecture=$os.OSArchitecture;
    cpu=$cpu; ramGiB=$ram; currentRamUsedPct=$usedPercent; virtualizationPresent=$machine.HypervisorPresent;
    projectVolumeGiB=$capacity; projectVolumeFreeGiB=$free; minimumReserveGiB=$reserve; profileCandidate=$profile; projectWorkingCeilingGiB=$cap;
    diskReserveCurrentlyMet=($free -ge $reserve); currentRamBelow80Pct=($usedPercent -lt 80); toolCommandsDetected=$tools;
    phonePath=$PhonePath; phoneModelAndOS=$PhoneModelAndOS; independentBackupMedium=$BackupMedium;
    note='Inventory observation only. Record SDK/cache volume space, actual device capability and peak headroom manually before acquisition. No gate is auto-approved.'
}
$result | ConvertTo-Json -Depth 6 | Set-Content -Encoding UTF8 (Join-Path $EvidenceDir 'B01-inventory.json')
$result | ConvertTo-Json -Depth 6
if ($profile -eq 'BELOW_H1' -or $free -lt $reserve -or $usedPercent -ge 80) { Write-Warning 'Resource review required; close workloads, free existing disk or use reduced sequential mode. Do not purchase hardware.' }
