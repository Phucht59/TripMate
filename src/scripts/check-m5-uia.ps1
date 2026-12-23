# Only inspect the page in the Edge process started by the local test.
param([Parameter(Mandatory)][int]$BrowserProcess)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.Encoding]::UTF8
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$app=Get-Process -Id $BrowserProcess
if($app.ProcessName -ne 'msedge' -or !$app.MainWindowHandle){throw 'No visible QA window'}
$window=[Windows.Automation.AutomationElement]::FromHandle($app.MainWindowHandle)
$below=[Windows.Automation.TreeScope]::Descendants
$document=[Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::ControlTypeProperty,[Windows.Automation.ControlType]::Document)
$doc=$window.FindFirst($below,$document)
if(!$doc -or $doc.Current.Name -notmatch 'TripMate'){throw 'No TripMate document in QA window'}
$condition=[Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::HasKeyboardFocusProperty,$true)
$node=$doc.FindFirst($below,$condition)
if(!$node){throw 'No focus inside QA document'}
$current=$node.Current
$state=[ordered]@{
  type=$current.ControlType.ProgrammaticName
  label=$current.Name
  enabled=$current.IsEnabled
  focusable=$current.IsKeyboardFocusable
  offscreen=$current.IsOffscreen
}
$toggle=$null
if($node.TryGetCurrentPattern([Windows.Automation.TogglePattern]::Pattern,[ref]$toggle)){
  $state.toggle=$toggle.Current.ToggleState.ToString()
}
$expand=$null
if($node.TryGetCurrentPattern([Windows.Automation.ExpandCollapsePattern]::Pattern,[ref]$expand)){
  $state.expand=$expand.Current.ExpandCollapseState.ToString()
}
$state|ConvertTo-Json -Compress
