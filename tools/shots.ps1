# Pictures of the running game, and simple work on them. Run with: powershell -NoProfile -ExecutionPolicy Bypass -File tools\shots.ps1 ...
#   -Burst <folder> [-Count 40] [-Every 1000] [-Width 1280]    grabs the screen every so many milliseconds. Stops when the game is not in front
#   -Index <folder> -Out <file.jpg>                            all pictures of a folder small on one sheet, each with its number
#   -Crop <file> -Out <file.jpg> [-X 0 -Y 0 -W 0 -H 0] [-Width 1280]     cuts a piece out; W or H 0 = to the edge
# Two pictures side by side with labels: tools/compare.ps1. For a sheet of a few chosen pictures copy them to a folder and use -Index -Columns 2 -Width 900.
param([string]$Burst, [string]$Index, [string]$Crop, [string]$Out, [int]$Count = 40, [int]$Every = 1000, [int]$Width = 0, [int]$Columns = 12,
  [int]$X = 0, [int]$Y = 0, [int]$W = 0, [int]$H = 0)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
function Save-Jpeg($bitmap, [string]$file) {
  $codec = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
  $p = New-Object Drawing.Imaging.EncoderParameters 1; $p.Param[0] = New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality), ([long]88)
  $bitmap.Save($file, $codec, $p)
}
function Resize-Picture($image, [int]$x, [int]$y, [int]$w, [int]$h, [int]$wide) {
  $high = [int]($wide * $h / $w); $b = New-Object Drawing.Bitmap $wide, $high; $g = [Drawing.Graphics]::FromImage($b); $g.InterpolationMode = 'HighQualityBicubic'
  $g.DrawImage($image, (New-Object Drawing.Rectangle 0, 0, $wide, $high), (New-Object Drawing.Rectangle $x, $y, $w, $h), 'Pixel'); $g.Dispose(); $b
}
if ($Burst) {
  Add-Type 'using System; using System.Runtime.InteropServices; public class Shot { [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p); [DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); [DllImport("user32.dll")] public static extern int GetSystemMetrics(int i); }'
  [void][Shot]::SetProcessDPIAware(); $sw = [Shot]::GetSystemMetrics(0); $sh = [Shot]::GetSystemMetrics(1); if (-not $Width) { $Width = 1280 }
  New-Item -ItemType Directory -Force $Burst | Out-Null; $dir = (Resolve-Path -LiteralPath $Burst).ProviderPath
  for ($i = 0; $i -lt $Count; $i++) {
    $t = [Diagnostics.Stopwatch]::StartNew(); $id = 0; [void][Shot]::GetWindowThreadProcessId([Shot]::GetForegroundWindow(), [ref]$id)
    if ((Get-Process -Id $id).ProcessName -notlike 'pCARS2*') { "stopped after $i pictures: the game is not in front"; exit 1 }
    $b = New-Object Drawing.Bitmap $sw, $sh; $g = [Drawing.Graphics]::FromImage($b); $g.CopyFromScreen(0, 0, 0, 0, $b.Size); $g.Dispose()
    $s = Resize-Picture $b 0 0 $sw $sh $Width; Save-Jpeg $s (Join-Path $dir ('{0:000}.jpg' -f $i)); $b.Dispose(); $s.Dispose()
    $rest = $Every - $t.ElapsedMilliseconds; if ($rest -gt 0) { Start-Sleep -Milliseconds $rest }
  }
  "$Count pictures in $dir"
} elseif ($Index) {
  if (-not $Out) { throw '-Out <file.jpg> is missing' }
  $files = @(Get-ChildItem -LiteralPath $Index -File | Where-Object { $_.Extension -match '^\.(jpg|jpeg|png)$' } | Sort-Object Name); if (-not $files) { throw "no pictures in $Index" }
  if (-not $Width) { $Width = 150 }; $high = [int]($Width * 9 / 16); $cols = [math]::Min($Columns, $files.Count); $rows = [int][math]::Ceiling($files.Count / $cols)
  $b = New-Object Drawing.Bitmap ($cols * $Width), ($rows * $high); $g = [Drawing.Graphics]::FromImage($b); $g.InterpolationMode = 'HighQualityBicubic'; $font = New-Object Drawing.Font 'Arial', 11; $i = 0
  foreach ($f in $files) {
    $im = [Drawing.Image]::FromFile($f.FullName); $px = ($i % $cols) * $Width; $py = [int][math]::Floor($i / $cols) * $high
    $g.DrawImage($im, $px, $py, $Width, $high); $g.DrawString($f.BaseName, $font, [Drawing.Brushes]::Yellow, $px, $py); $im.Dispose(); $i++
  }
  $g.Dispose(); Save-Jpeg $b $Out; "$($files.Count) pictures on $Out"
} elseif ($Crop) {
  if (-not $Out) { throw '-Out <file.jpg> is missing' }
  $im = [Drawing.Image]::FromFile((Resolve-Path -LiteralPath $Crop).ProviderPath); if (-not $W) { $W = $im.Width - $X }; if (-not $H) { $H = $im.Height - $Y }; if (-not $Width) { $Width = 1280 }
  $b = Resize-Picture $im $X $Y $W $H $Width; $im.Dispose(); Save-Jpeg $b $Out; "$Out  $($b.Width) x $($b.Height)"
} else { Get-Content -LiteralPath $PSCommandPath -TotalCount 6 }
