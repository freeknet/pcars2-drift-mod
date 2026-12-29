# Draws every piece of writing for the RX-7's small textures into text.png, white on black, with fonts of this PC.
# All numbers below belong to a picture of 2048 x 1024. $sharp draws it that many times finer, so 8192 x 4096: twice what the sheets
# need, make-textures.js takes the average and gets clean edges. It finds the size out by itself. Only needed again when a text changes:
#   powershell -NoProfile -ExecutionPolicy Bypass -File kit/rx7/textures/draw-text.ps1
Add-Type -AssemblyName System.Drawing
$sharp = 4
$b = New-Object Drawing.Bitmap (2048 * $sharp), (1024 * $sharp), ([Drawing.Imaging.PixelFormat]::Format24bppRgb); $g = [Drawing.Graphics]::FromImage($b); $g.Clear([Drawing.Color]::Black); $g.ScaleTransform($sharp, $sharp)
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
# Small words along a circle, letters as far apart as the font wants them. Same meaning of the numbers as above. They stand between the lip of
# the rim, which hides the foot of the sidewall, and the first step in the rubber: 17 to 27 units over the bead.
$type = New-Object Drawing.StringFormat ([Drawing.StringFormat]::GenericTypographic); $type.FormatFlags = $type.FormatFlags -bor [Drawing.StringFormatFlags]::MeasureTrailingSpaces
function Small([string]$text, [double]$size, [double]$cx, [double]$cy, [double]$r, [double]$from, [double]$wide = 1) {
  $f = New-Object Drawing.Font 'Arial', $size, ([Drawing.FontStyle]::Bold), ([Drawing.GraphicsUnit]::Pixel); $w = @(); foreach ($c in $text.ToCharArray()) { $w += $g.MeasureString([string]$c, $f, 1000, $type).Width * 1.12 }
  $x = -($w | Measure-Object -Sum).Sum / 2; for ($i = 0; $i -lt $text.Length; $i++) { $a = $from + ($x + $w[$i] / 2) * $wide / $r * 180 / [Math]::PI; $x += $w[$i]; $s = $g.Save(); $g.TranslateTransform($cx, $cy); $g.RotateTransform($a); $g.TranslateTransform(0, -$r); $g.ScaleTransform($wide, 1.45); $g.DrawString([string]$text[$i], $f, $white, 0, 0, $mid); $g.Restore($s) }
}
foreach ($q in @(@(406.6, 1), @(273.5, $k))) { $n = 0; foreach ($t in 'DRIFT YARD', 'STEEL BELT RADIAL', 'SEVEN SWINGS', 'TUBELESS', 'DRIFT YARD', 'THIS SIDE OUT', 'SEVEN SWINGS', 'TUBELESS') { Small $t 8 512 512 $q[0] (22.5 + 45 * $n) $q[1]; $n++ } }
# Lines of text at the right.
Fit '#SEWONSTUDIO35' 'Arial Black' 'Regular' 1032 8 900 76
Fit 'INDEPENDENT' 'Arial Black' 'Regular' 1032 116 420 44
Fit 'RX-7' 'Arial Black' 'Italic' 1480 116 300 90
Fit 'efini' 'Georgia' 'Bold' 1800 116 200 90
# Words for buttons, knobs and screen. Each stands in the middle of a box of 120 x 40, the boxes lie 124 and 44 apart.
function Word([string]$text, [int]$column, [int]$row, [double]$size, [int]$wide = 1) { $f = New-Object Drawing.Font 'Arial', $size, ([Drawing.FontStyle]::Bold), ([Drawing.GraphicsUnit]::Pixel); $g.DrawString($text, $f, $white, [single](1032 + 124 * $column + (124 * $wide - 4) / 2), [single](470 + 44 * $row + 20), $mid) }
$n = 0; foreach ($t in 'MENU', 'MAP', 'LAP', 'EQ', 'DIM', 'SET', '1', '2', '3', '4', '5', '6') { Word $t ($n % 6) ([Math]::Floor($n / 6)) 26; $n++ }
$n = 0; foreach ($t in 'VOL', 'TEMP', 'FAN') { Word $t $n 2 26; $n++ }
Word 'DRIFT YARD' 0 3 30 2; Word 'LAP 7   0:48.35' 2 3 30 2
# Instruments: five dials, marks and numbers. Each is 192 pixels wide. Ten steps from number to number, the fifth a little longer.
$dials = @(@(9, 0, 9), @(9, 0, 180), @(5, 0, 100), @(4, 0, 8), @(4, 40, 120))
$unit = 'x1000 r/min', 'km/h', 'FUEL %', 'OIL bar', 'WATER C'
for ($d = 0; $d -lt 5; $d++) {
  $cx = 1128 + $d * 196; $cy = 340; $n = $dials[$d][0]; $f = New-Object Drawing.Font 'Arial', 20, ([Drawing.FontStyle]::Bold), ([Drawing.GraphicsUnit]::Pixel); $f3 = New-Object Drawing.Font 'Arial', 17, ([Drawing.FontStyle]::Bold), ([Drawing.GraphicsUnit]::Pixel); $f2 = New-Object Drawing.Font 'Arial', $(if ($d) { 13 } else { 9 }), ([Drawing.FontStyle]::Bold), ([Drawing.GraphicsUnit]::Pixel)
  for ($i = 0; $i -le $n * 10; $i++) { $a = (-225 + 270 * $i / ($n * 10)) * [Math]::PI / 180; $q = $(if ($i % 10 -eq 0) { 0 } elseif ($i % 5 -eq 0) { 1 } else { 2 }); $l = (15, 10, 6)[$q]; $pen = New-Object Drawing.Pen ([Drawing.Color]::White), (3.4, 1.8, $(if ($d) { 1.3 } else { 0.9 }))[$q]; $c = [Math]::Cos($a); $s = [Math]::Sin($a); $g.DrawLine($pen, [single]($cx + 90 * $c), [single]($cy + 90 * $s), [single]($cx + (90 - $l) * $c), [single]($cy + (90 - $l) * $s))
    if (-not ($i % 10)) { $v = $dials[$d][1] + ($dials[$d][2] - $dials[$d][1]) * $i / ($n * 10); if ($d -lt 3 -or $i % 20 -eq 0) { $big = $v -ge 100; $r = $(if ($big) { 57 } else { 60 }); $g.DrawString([string][int]$v, $(if ($big) { $f3 } else { $f }), $white, [single]($cx + $r * $c), [single]($cy + $r * $s), $mid) } } }
  $g.DrawArc((New-Object Drawing.Pen ([Drawing.Color]::White), 0.8), [single]($cx - 91), [single]($cy - 91), 182, 182, 135, 270); $g.DrawString($unit[$d], $f2, $white, [single]$cx, [single]($cy + $(if ($d -lt 2) { 50 } else { -30 })), $mid)
}
$b.Save((Join-Path $PSScriptRoot 'text.png'), [Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $b.Dispose()
