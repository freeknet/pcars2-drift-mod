# Puts one icon on the desktop that starts the game in a window without a
# border that fills the screen, so Alt+Tab no longer leaves it black.
# Why this works: docs/window.md. Run it once:
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\play-shortcut.ps1
# The icon starts kit/delorean/fx/jump.js without a window. That starts the game,
# and passes the DeLorean's speed on to its 88 mph effect until the game closes.
# -Plain makes the icon start the game alone. So does a PC without Node.js.
# -Folder puts the icon somewhere else. To undo it, delete the icon: neither the
# game nor its settings are changed.
param([string]$Folder = [Environment]::GetFolderPath('Desktop'), [string]$Name = 'PCARS2 Drift', [switch]$Plain)
$ErrorActionPreference = 'Stop'

$game = Split-Path (Split-Path $PSScriptRoot)   # tools -> _DriftMod -> game folder
$exe = Join-Path $game 'pCARS2AVX.exe'
if (-not (Test-Path -LiteralPath $exe)) { throw "The game is not at $exe" }
if (-not (Test-Path -LiteralPath $Folder)) { throw "There is no folder $Folder" }

$file = Join-Path (Resolve-Path -LiteralPath $Folder).ProviderPath "$Name.lnk"
$link = (New-Object -ComObject WScript.Shell).CreateShortcut($file)   # opens the file if it is there already
$jump = Join-Path (Split-Path $PSScriptRoot) 'kit\delorean\fx\jump.js'
$console = Join-Path $env:SystemRoot 'System32\conhost.exe'
$ours = $link.TargetPath -eq $exe -or ($link.TargetPath -eq $console -and $link.Arguments -like "*$jump*")
if ($link.TargetPath -and -not $ours) { throw "$file belongs to another program: $($link.TargetPath)" }

$node = (Get-Command node.exe -ErrorAction SilentlyContinue | Select-Object -First 1).Source
if ($Plain -or -not $node) {
  $link.TargetPath = $exe
  $link.Arguments = '-windowed -borderless'   # the size stays the one from the game's own options
} else {
  $link.TargetPath = $console   # a console program without a console window
  $link.Arguments = "--headless `"$node`" --no-warnings --experimental-ffi `"$jump`""
}
$link.WorkingDirectory = $game
$link.IconLocation = "$exe,0"
$link.Description = 'Project CARS 2 in a borderless window'
$link.Save()
"Made $file"
"  $($link.TargetPath) $($link.Arguments)"
