# Draws every piece of writing for the RX-7's small textures into text.png, white on black, 2048 x 1024, with fonts of this PC.
# make-textures.js picks the pieces out. Only needed again when a text changes:
#   powershell -NoProfile -ExecutionPolicy Bypass -File kit/rx7/textures/draw-text.ps1
Add-Type -AssemblyName System.Drawing
$b = New-Object Drawing.Bitmap 2048, 1024; $g = [Drawing.Graphics]::FromImage($b); $g.Clear([Drawing.Color]::Black)
$g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'AntiAliasGridFit'; $white = [Drawing.Brushes]::White
$mid = New-Object Drawing.StringFormat; $mid.Alignment = 'Center'; $mid.LineAlignment = 'Center'; $mid.FormatFlags = 'NoWrap'

# A text squeezed or stretched into a box.
function Fit([string]$text, [string]$font, [string]$style, [int]$x, [int]$y, [int]$w, [int]$h) {
  $p = New-Object Drawing.Drawing2D.GraphicsPath; $p.AddString($text, (New-Object Drawing.FontFamily $font), [int][Drawing.FontStyle]$style, 100, (New-Object Drawing.PointF 0, 0), [Drawing.StringFormat]::GenericTypographic)
  $r = $p.GetBounds(); $m = New-Object Drawing.Drawing2D.Matrix; $m.Translate($x, $y); $m.Scale($w / $r.Width, $h / $r.Height); $m.Translate(-$r.X, -$r.Y); $p.Transform($m); $g.FillPath($white, $p)
}
# A text along a circle, letters upright towards the outside. from: angle of its middle, 0 is up, clockwise.
# The sidewall is lower than its ring on the picture, so the letters are drawn 1.45 times too tall.
# On the inner ring they are made narrower by as much as that circle is shorter, so both tyres show the same letters.
function Ring([string]$text, [string]$font, [string]$style, [double]$size, [double]$cx, [double]$cy, [double]$r, [double]$from, [double]$step, [double]$wide = 1) {
  $f = New-Object Drawing.Font $font, $size, ([Drawing.FontStyle]$style), ([Drawing.GraphicsUnit]::Pixel); $n = $text.Length
  for ($i = 0; $i -lt $n; $i++) { $a = $from + ($i - ($n - 1) / 2) * $step; $s = $g.Save(); $g.TranslateTransform($cx, $cy); $g.RotateTransform($a); $g.TranslateTransform(0, -$r); $g.ScaleTransform($wide, 1.45); $g.DrawString($text[$i], $f, $white, 0, 0, $mid); $g.Restore($s) }
}
# The sidewalls, 1024 x 1024: plain marks of our own. Rear tyre on the outer ring, front tyre on the inner one. The sizes fit stance.json:
# 275 mm wide and 640 mm high behind, 245 and 630 in front, both on 18 inch rims.
Ring 'DRIFT SPORT' 'Arial Black' 'Regular' 40 512 512 442 0 6.4
Ring 'DRIFT SPORT' 'Arial Black' 'Regular' 40 512 512 442 180 6.4
foreach ($a in 90, 270) { Ring '275/35 R18' 'Arial' 'Bold' 26 512 512 442 $a 4.0 }
$k = 309 / 442
foreach ($a in 0, 180) { Ring 'DRIFT SPORT' 'Arial Black' 'Regular' 40 512 512 309 $a 6.4 $k }
foreach ($a in 90, 270) { Ring '245/35 R18' 'Arial' 'Bold' 26 512 512 309 $a 4.0 $k }
# Lines of text at the right.
Fit '#SEWONSTUDIO35' 'Arial Black' 'Regular' 1032 8 900 76
Fit 'INDEPENDENT' 'Arial Black' 'Regular' 1032 116 420 44
Fit 'RX-7' 'Arial Black' 'Italic' 1480 116 300 90
Fit 'efini' 'Georgia' 'Bold' 1800 116 200 90
# Instruments: five dials, marks and numbers. Each is 192 pixels wide.
$dials = @(@(9, 0, 9), @(9, 0, 180), @(5, 0, 100), @(5, 0, 8), @(5, 40, 120))
for ($d = 0; $d -lt 5; $d++) {
  $cx = 1128 + $d * 196; $cy = 340; $n = $dials[$d][0]; $f = New-Object Drawing.Font 'Arial', 20, ([Drawing.FontStyle]::Bold), ([Drawing.GraphicsUnit]::Pixel)
  for ($i = 0; $i -le $n * 5; $i++) { $a = (-225 + 270 * $i / ($n * 5)) * [Math]::PI / 180; $l = $(if ($i % 5) { 7 } else { 15 }); $pen = New-Object Drawing.Pen ([Drawing.Color]::White), $(if ($i % 5) { 1.6 } else { 3.4 }); $c = [Math]::Cos($a); $s = [Math]::Sin($a); $g.DrawLine($pen, [single]($cx + 90 * $c), [single]($cy + 90 * $s), [single]($cx + (90 - $l) * $c), [single]($cy + (90 - $l) * $s))
    if (-not ($i % 5)) { $v = $dials[$d][1] + ($dials[$d][2] - $dials[$d][1]) * $i / ($n * 5); if ($d -lt 3 -or $i % 10 -eq 0) { $g.DrawString([string][int]$v, $f, $white, [single]($cx + 60 * $c), [single]($cy + 60 * $s), $mid) } } }
}
$b.Save((Join-Path $PSScriptRoot 'text.png'), [Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $b.Dispose()
