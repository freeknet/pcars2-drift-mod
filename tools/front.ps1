# Brings the window of the running game to the front. Only for scripted tests, when nobody else uses the PC.
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\front.ps1
# Windows does not let a new program take the front for 200 s after the last input, and the keys of test-driver.js and lap.js count as input. So the
# second car of a test series started behind the other windows. No key is sent: this thread joins the one that has the front, and may then pass it on.
$ErrorActionPreference = 'Stop'
$game = Get-Process pCARS2AVX, pCARS2 -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if (-not $game) { 'the game has no window'; exit 1 }
Add-Type 'using System; using System.Runtime.InteropServices; public class Front { [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, IntPtr none); [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId(); [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint a, uint b, bool on); [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h); [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr h); }'
$want = $game.MainWindowHandle
for ($i = 0; $i -lt 5 -and [Front]::GetForegroundWindow() -ne $want; $i++) {
  $me = [Front]::GetCurrentThreadId(); $other = [Front]::GetWindowThreadProcessId([Front]::GetForegroundWindow(), [IntPtr]::Zero)
  $joined = $other -ne 0 -and $other -ne $me -and [Front]::AttachThreadInput($me, $other, $true)
  try { [void][Front]::BringWindowToTop($want); [void][Front]::SetForegroundWindow($want) } finally { if ($joined) { [void][Front]::AttachThreadInput($me, $other, $false) } }
  Start-Sleep -Milliseconds 300
}
if ([Front]::GetForegroundWindow() -ne $want) { 'the game is not in front'; exit 1 }
'the game is in front'
