$ErrorActionPreference = 'Stop'
$desktop = [Environment]::GetFolderPath('DesktopDirectory')
$file = Join-Path $desktop 'Folia.lnk'
if (Test-Path -LiteralPath $file) { throw "Shortcut already exists: $file" }
$node = (Get-Command node.exe).Source
$link = (New-Object -ComObject WScript.Shell).CreateShortcut($file)
$link.WorkingDirectory = Split-Path $PSScriptRoot -Parent
$link.TargetPath = (Get-Command powershell.exe).Source
$link.Arguments = "-NoProfile -WindowStyle Hidden -Command `"& '$node' 'scripts/launch.mjs'`""
$link.Description = 'Open Folia Latin vocabulary'
$link.Save()
Get-Item -LiteralPath $file | Select-Object FullName