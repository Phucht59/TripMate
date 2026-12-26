# Offline speech output. No input is sent to the computer speakers or to the network.
[CmdletBinding()]
param([Parameter(Mandatory)][string]$Transcript,[Parameter(Mandatory)][string]$OutputPath)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$voice=[System.Speech.Synthesis.SpeechSynthesizer]::new()
try{
  $installed=$voice.GetInstalledVoices() | Where-Object {$_.VoiceInfo.Culture.Name -eq 'vi-VN' -and $_.Enabled} | Select-Object -First 1
  if(!$installed){throw 'Vietnamese speech voice not installed'}
  $voice.SelectVoice($installed.VoiceInfo.Name)
  $fmt=[System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)
  $voice.SetOutputToWaveFile($OutputPath,$fmt)
  foreach($line in (Get-Content -Raw -LiteralPath $Transcript -Encoding UTF8 | ConvertFrom-Json)){$voice.Speak($line)}
  Write-Output $voice.Voice.Name
}finally{$voice.Dispose()}
