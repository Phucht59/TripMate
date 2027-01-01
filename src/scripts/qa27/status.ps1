# Check a long QA27 session without starting emulators or modifying its files.
[CmdletBinding()]
param(
  [Parameter(Mandatory)][ValidatePattern('^[A-Za-z0-9_-]+$')][string]$Run,
  [switch]$Watch
)
$ErrorActionPreference='Stop'
$dir=Join-Path $PSScriptRoot "../../../output/QA27/$Run"
$file=Join-Path $dir 'stability.json'
# The emulator wrapper also includes the full lab command in its arguments.
$pattern='^\s*(?:"[^"]+"|\S+)\s+(?:--\S+\s+)*"?scripts[\\/]qa96[\\/]lab\.mjs"?\s+qa27\s+'+[regex]::Escape($Run)+'(?:\s|$|")'
# The lab rewrites the JSON after each step. Tolerate a read during a write.
function Read-TripMateEvidence([string]$Path) {
  for($attempt=0;$attempt -lt 5;$attempt++){
    try{
      $row=Get-Content -Raw -LiteralPath $Path -Encoding utf8 | ConvertFrom-Json
      if($null -ne $row){return $row}
    }catch{
      if($attempt -eq 4){throw}
    }
    Start-Sleep -Milliseconds 120
  }
  throw 'Chưa đọc được bản ghi. Hãy kiểm tra lại tiến trình.'
}
function Show-TripMateStatus($ProcessInfo) {
  if(!(Test-Path -LiteralPath $file)){
    if($ProcessInfo){"Đang khởi tạo $Run · PID $($ProcessInfo.ProcessId)"}
    else{"Chưa có dữ liệu cho $Run. Không tìm thấy tiến trình đo."}
    return
  }
  $data=Read-TripMateEvidence $file
  $meta=Read-TripMateEvidence (Join-Path $dir 'run.json')
  $completed=@($data.steps | Where-Object {$_.end})
  $expected=6*$data.wanted.Count
  $stamp=Get-Item -LiteralPath $file
  $duration=([TimeSpan]::FromMilliseconds($data.elapsedMs)).ToString('hh\:mm\:ss')
  $state=if($meta.end){
    $result=$meta.results | Where-Object {$_.name -eq 'stability'}
    if($result.success -and $meta.productStable){"Đã kết thúc, đối chiếu bằng run-log.mjs --final"}
    else{"Kết thúc có lỗi hoặc mã đã thay đổi"}
  }elseif($ProcessInfo){"Đang chạy · PID $($ProcessInfo.ProcessId)"}
  else{"Chưa ghi nhận kết thúc, không còn tiến trình đo"}
  "$Run · $state"
  "Đã ghi $($completed.Count)/$expected bước · $($data.passed) đạt · $($data.failures.Count) lỗi · $($data.observations) lần quan sát"
  "Thời lượng đã ghi $duration · cập nhật $($stamp.LastWriteTime.ToString('HH:mm:ss dd/MM/yyyy zzz'))"
  if($completed.Count){"Bước gần nhất $($completed[-1].id) · $($completed[-1].task)"}
  if($data.failures.Count){"Cần xem lại $($data.failures -join ', ')"}
  if($ProcessInfo -and !$data.end -and $data.mode -eq 'observed'){
    $expectedEnd=([DateTimeOffset]$data.start).ToLocalTime().AddSeconds(80*$expected)
    "Dự kiến hết phiên $($expectedEnd.ToString('HH:mm:ss dd/MM/yyyy zzz')) · ghi mỗi 80 giây"
    if(((Get-Date)-$stamp.LastWriteTime).TotalSeconds -gt 160){"Đã quá hai chu kỳ ghi. Xem nhật ký trước khi quyết định xử lý."}
  }
}

# Watch only the existing session. Ctrl+C here does not stop the lab.
$lastKey=$null
do {
  $worker=Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
    Where-Object { $_.CommandLine -match $pattern } | Select-Object -First 1
  $stamp=Get-Item -LiteralPath $file -ErrorAction SilentlyContinue
  $late=$stamp -and ((Get-Date)-$stamp.LastWriteTime).TotalSeconds -gt 160
  $key="$($worker.ProcessId)/$($stamp.LastWriteTimeUtc.Ticks)/$late"
  if($lastKey -ne $key){
    Show-TripMateStatus $worker
    $lastKey=$key
  }
  if(!$Watch -or !$worker){break}
  Start-Sleep -Seconds 10
} while($true)
