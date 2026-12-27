# Puts one icon on the desktop that starts the game in a window without a
# border that fills the screen, so Alt+Tab no longer leaves it black.
# Why this works: docs/window.md. Run it once:
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\play-shortcut.ps1
# -Folder puts the icon somewhere else. To undo it, delete the icon: neither the
# game nor its settings are changed.
param([string]$Folder = [Environment]::GetFolderPath('Desktop'), [string]$Name = 'PCARS2 Drift')
$ErrorActionPreference = 'Stop'

$game = Split-Path (Split-Path $PSScriptRoot)   # tools -> _DriftMod -> game folder
$exe = Join-Path $game 'pCARS2AVX.exe'
if (-not (Test-Path -LiteralPath $exe)) { throw "The game is not at $exe" }
if (-not (Test-Path -LiteralPath $Folder)) { throw "There is no folder $Folder" }

$file = Join-Path (Resolve-Path -LiteralPath $Folder).ProviderPath "$Name.lnk"
$link = (New-Object -ComObject WScript.Shell).CreateShortcut($file)   # opens the file if it is there already
if ($link.TargetPath -and $link.TargetPath -ne $exe) { throw "$file belongs to another program: $($link.TargetPath)" }
$link.TargetPath = $exe
$link.Arguments = '-windowed -borderless'   # the size stays the one from the game's own options
$link.WorkingDirectory = $game
$link.IconLocation = "$exe,0"
$link.Description = 'Project CARS 2 in a borderless window'
$link.Save()
"Made $file"
"  $exe $($link.Arguments)"
