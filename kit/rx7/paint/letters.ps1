# Turns the words on the car into outlines, with fonts of this PC, and writes letters.json. Only needed again when a word or font changes:
#   powershell -NoProfile -ExecutionPolicy Bypass -File kit/rx7/paint/letters.ps1
# letters.json: name -> { aspect: width / height of the ink, rings: [[x, y, x, y, ...], ...] }, x and y from 0 to 1 over the ink, y down.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$words = @(
  # name, text, font, style, extra space between the letters (part of the height), slant
  @('ten', '10', 'Impact', 'Regular', 0.02, 0.10), @('tenbig', '10', 'Impact', 'Regular', 0.02, 0),
  @('speed', 'SPEED', 'Arial Black', 'Bold', -0.06, 0.20), @('hunters', 'HUNTERS', 'Arial Black', 'Bold', -0.06, 0.20), @('nfs', 'NFS', 'Arial Black', 'Italic', 0, 0),
  @('recaro', 'RECARO', 'Bahnschrift SemiLight', 'Regular', -0.02, 0), @('recarobig', 'RECARO', 'Bahnschrift', 'Regular', -0.02, 0.28), @('ngk', 'NGK', 'Arial Black', 'Regular', -0.04, 0), @('piaa', 'PIAA', 'Arial Black', 'Regular', -0.02, 0),
  @('takata', 'TAKATA', 'Bahnschrift SemiBold', 'Regular', 0.28, 0), @('rays', 'RAYS', 'Segoe UI Black', 'Regular', -0.03, 0.12), @('stance', 'stance', 'Segoe UI Black', 'Regular', -0.06, 0),
  @('kmn', 'KMN', 'Bahnschrift Condensed', 'Bold', 0.05, 0), @('street', 'STREET', 'Impact', 'Regular', 0.06, 0), @('end', 'END', 'Segoe UI Black', 'Regular', -0.04, 0), @('field', 'FIELD', 'Segoe UI Black', 'Regular', -0.04, 0),
  @('efini', ([char]0x1EBD + 'fini'), 'Cambria', 'Bold', -0.02, 0), @('rx7', 'RX-7', 'Cambria', 'Bold', -0.03, 0), @('typer', 'TypeR', 'Cambria', 'Bold', 0, 0), @('rx7rear', 'RX-7', 'Bahnschrift SemiBold', 'Regular', 0.02, 0.1),
  @('mazdaplain', 'mazda', 'Segoe UI Black', 'Regular', 0.0, 0), @('adidas', 'adidas', 'Segoe UI Black', 'Regular', -0.05, 0), @('nitro', 'nitro', 'Arial Black', 'Regular', -0.05, 0.08), @('dude', 'DUDE', 'Bahnschrift SemiBold', 'Regular', 0.08, 0), @('wipes', 'WIPES', 'Bahnschrift SemiBold', 'Regular', 0.08, 0),
  @('tenka', 'TENKAGOKEN', 'Bahnschrift', 'Regular', 0.75, 0), @('typerear', 'Type R', 'Bahnschrift', 'Regular', 0.04, 0), @('sewon', '#SEWONSTUDIO35', 'Bahnschrift SemiBold', 'Regular', 0.08, 0)
)
$n = [Globalization.CultureInfo]::InvariantCulture; $out = @()
foreach ($w in $words) {
  $family = [Drawing.FontFamily]::new($w[2]); $style = [Drawing.FontStyle]$w[3]; if (-not $family.IsStyleAvailable($style)) { throw "$($w[2]) has no style $($w[3])" }
  $size = 200.0; $all = [Drawing.Drawing2D.GraphicsPath]::new(); $format = [Drawing.StringFormat]::GenericTypographic; $x = 0.0
  foreach ($c in $w[1].ToCharArray()) { # one letter after the other, so that the distance can be set
    $one = [Drawing.Drawing2D.GraphicsPath]::new(); $one.AddString([string]$c, $family, [int]$style, $size, [Drawing.PointF]::new(0, 0), $format)
    if ($one.PointCount) { $b = $one.GetBounds(); $m = [Drawing.Drawing2D.Matrix]::new(); $m.Translate($x - $b.X, 0); $one.Transform($m); $all.AddPath($one, $false); $x += $b.Width + $size * (0.09 + $w[4]) } else { $x += $size * 0.3 }
  }
  if ($w[5]) { $m = [Drawing.Drawing2D.Matrix]::new(1, 0, -$w[5], 1, 0, 0); $all.Transform($m) }
  $all.Flatten([Drawing.Drawing2D.Matrix]::new(), 0.35); $b = $all.GetBounds(); $p = $all.PathPoints; $t = $all.PathTypes; $rings = @(); $ring = $null
  for ($i = 0; $i -lt $p.Length; $i++) { if (($t[$i] -band 7) -eq 0) { if ($ring) { $rings += , $ring }; $ring = @() }; $ring += [Math]::Round(($p[$i].X - $b.X) / $b.Width, 4).ToString($n), [Math]::Round(($p[$i].Y - $b.Y) / $b.Height, 4).ToString($n) }
  $rings += , $ring
  $out += '  "' + $w[0] + '": { "aspect": ' + [Math]::Round($b.Width / $b.Height, 4).ToString($n) + ', "rings": [' + (($rings | ForEach-Object { '[' + ($_ -join ',') + ']' }) -join ',') + '] }'
}
[IO.File]::WriteAllText("$PSScriptRoot\letters.json", "{`n" + ($out -join ",`n") + "`n}`n")
"$($words.Count) words"
