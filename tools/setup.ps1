# First half of setup.cmd: finds the game, puts this folder into it, gets Node.js if the PC has none that fits. Then tools/setup.js does the rest.
# Options go on to setup.js, apart from -Game <folder>, for a game that is not found by itself.
param([string]$Game, [Parameter(ValueFromRemainingArguments = $true)][string[]]$Rest)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # the bar makes downloads many times slower
# The same Node.js the mod was made with. The fingerprint is the one on nodejs.org/dist/v26.15.1/SHASUMS256.txt
$nodeUrl = 'https://nodejs.org/dist/v26.15.1/win-x64/node.exe'
$nodeSha = 'b1ace379282a421fdd144e7b4b6870bec23daba268f8919e3405b307d7c5500e'

function Test-Game($folder) { $folder -and (Test-Path -LiteralPath (Join-Path $folder 'pCARS2AVX.exe')) }
function Find-Game {
  $steam = @()
  foreach ($k in 'HKCU:\Software\Valve\Steam', 'HKLM:\SOFTWARE\WOW6432Node\Valve\Steam') {
    $p = Get-ItemProperty -Path $k -ErrorAction SilentlyContinue
    foreach ($v in $p.SteamPath, $p.InstallPath) { if ($v) { $steam += $v.Replace('/', '\') } }
  }
  $libs = @($steam)
  foreach ($s in $steam) {
    $f = Join-Path $s 'steamapps\libraryfolders.vdf'
    if (Test-Path -LiteralPath $f) { foreach ($m in [regex]::Matches([IO.File]::ReadAllText($f), '"path"\s+"([^"]+)"')) { $libs += $m.Groups[1].Value.Replace('\\', '\') } }
  }
  foreach ($l in ($libs | Select-Object -Unique)) {
    $common = Join-Path $l 'steamapps\common'
    if (Test-Path -LiteralPath $common) { foreach ($d in Get-ChildItem -LiteralPath $common -Directory) { if (Test-Game $d.FullName) { return $d.FullName } } }
  }
}
function Select-Game {
  Add-Type -AssemblyName System.Windows.Forms
  $w = New-Object System.Windows.Forms.FolderBrowserDialog
  $w.Description = 'Where is Project CARS 2? Choose the folder with pCARS2AVX.exe in it.'
  $w.ShowNewFolderButton = $false
  if ($w.ShowDialog() -eq 'OK') { $w.SelectedPath }
}
function Test-Node($exe) {   # the tools open a DLL of the game through node:ffi, which only new versions have
  try { & $exe --no-warnings --experimental-ffi -e "require('node:ffi')" 2>$null | Out-Null; $LASTEXITCODE -eq 0 } catch { $false }
}

try {
  $mod = Split-Path $PSScriptRoot
  $beside = Split-Path $mod
  if (-not $Game -and -not (Test-Game $beside)) {
    $Game = Find-Game
    if (-not $Game) { Write-Host 'The game was not found by itself. Please choose its folder in the window.'; $Game = Select-Game }
  }
  if ($Game) {
    if (-not (Test-Game $Game)) { throw "There is no pCARS2AVX.exe in $Game" }
    Write-Host "The game is in $Game"
    $to = Join-Path $Game '_DriftMod'
    if ([IO.Path]::GetFullPath($to).TrimEnd('\') -ne [IO.Path]::GetFullPath($mod).TrimEnd('\')) {
      if (Test-Path -LiteralPath (Join-Path $to '.git')) { throw "$to is a working copy with git. Update it there and start setup.cmd in it." }
      Write-Host 'Copying the mod into the game folder'
      # The source folders become the same as here. What was built, the backup of the game files and visuals\out (what lies in the game) stay.
      foreach ($d in 'cars', 'kit', 'maps', 'tracks', 'tools', 'visuals') { robocopy (Join-Path $mod $d) (Join-Path $to $d) /MIR /XD out /R:2 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null; if ($LASTEXITCODE -ge 8) { throw "Copying into $to did not work. Right-click setup.cmd and choose 'Run as administrator'." } }
      robocopy $mod $to /E /XD .git build backup extracted runs cars kit maps tracks tools visuals /R:2 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
      if ($LASTEXITCODE -ge 8) { throw "Copying into $to did not work. Right-click setup.cmd and choose 'Run as administrator'." }
      $state = Join-Path $to 'build\setup\state.json'; if (Test-Path -LiteralPath $state) { Remove-Item -LiteralPath $state }
      $mod = $to
    }
  }

  $own = Join-Path $mod 'build\node'
  $exe = Join-Path $own 'node.exe'
  $there = (Get-Command node.exe -ErrorAction SilentlyContinue | Select-Object -First 1).Source
  if (Test-Path -LiteralPath $exe) { $env:PATH = "$own;$env:PATH" }
  elseif ($there -and (Test-Node $there)) { $exe = $there }
  else {
    Write-Host 'Getting Node.js from nodejs.org, 100 MB. It only goes into the folder of the mod.'
    New-Item -ItemType Directory -Force $own | Out-Null
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $part = "$exe.part"
    Invoke-WebRequest -Uri $nodeUrl -OutFile $part -UseBasicParsing
    if ((Get-FileHash -LiteralPath $part -Algorithm SHA256).Hash -ne $nodeSha) { Remove-Item -LiteralPath $part; throw 'The download of Node.js is damaged. Start setup.cmd again.' }
    Move-Item -LiteralPath $part -Destination $exe
    $env:PATH = "$own;$env:PATH"
  }
  & $exe --no-warnings --experimental-ffi (Join-Path $mod 'tools\setup.js') @Rest
  exit $LASTEXITCODE
} catch {
  Write-Host ''
  Write-Host $_.Exception.Message
  exit 1
}
