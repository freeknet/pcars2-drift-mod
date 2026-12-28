[CmdletBinding(PositionalBinding = $false)]
param(
    [string]$Before,
    [string]$After,
    [string]$Out,
    [string]$Mode = 'split',
    [int]$X, [int]$Y, [int]$W, [int]$H,
    [string]$LabelBefore = 'Before',
    [string]$LabelAfter = 'After',
    [int]$Width = 1600,
    [string]$Html
)

$ErrorActionPreference = 'Stop'

function Resolve-FilePath([string]$Path, [string]$Name) {
    if ([string]::IsNullOrWhiteSpace($Path)) { throw "Specify -$Name with a file path." }
    $full = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Path)
    if ([IO.Directory]::Exists($full)) { throw "-$Name points to a directory: $full" }
    if ($Name -in 'Before','After' -and -not [IO.File]::Exists($full)) {
        throw "Input file not found: $full"
    }
    if (-not [IO.Directory]::Exists([IO.Path]::GetDirectoryName($full))) {
        throw "Output directory not found for -${Name}: $full"
    }
    return $full
}

function Draw-Picture($Graphics, $Image, $Destination, $Region, [bool]$Sharp = $false) {
    $Graphics.PixelOffsetMode = 'Half'
    if ($Sharp) { $Graphics.InterpolationMode = 'NearestNeighbor' }
    else { $Graphics.InterpolationMode = 'HighQualityBicubic' }
    $attributes = [Drawing.Imaging.ImageAttributes]::new()
    try {
        $attributes.SetWrapMode([Drawing.Drawing2D.WrapMode]::TileFlipXY)
        $Graphics.DrawImage($Image, $Destination, $Region.X, $Region.Y,
            $Region.Width, $Region.Height, [Drawing.GraphicsUnit]::Pixel, $attributes)
    } finally { $attributes.Dispose() }
}

function Resize-Picture($Image, [int]$NewWidth, [int]$NewHeight) {
    $bitmap = [Drawing.Bitmap]::new($NewWidth, $NewHeight, [Drawing.Imaging.PixelFormat]::Format24bppRgb)
    try {
        $graphics = [Drawing.Graphics]::FromImage($bitmap)
        try {
            $graphics.Clear([Drawing.Color]::Black)
            $dest = [Drawing.Rectangle]::new(0,0,$NewWidth,$NewHeight)
            $src = [Drawing.Rectangle]::new(0,0,$Image.Width,$Image.Height)
            Draw-Picture $graphics $Image $dest $src
        } finally { $graphics.Dispose() }
        return $bitmap
    } catch {
        $bitmap.Dispose()
        throw
    }
}

function Read-Picture([string]$Path, $Reference) {
    try {
        $source = [Drawing.Image]::FromFile($Path)
        try {
            if ($null -eq $Reference) { $Reference = $source }
            return Resize-Picture $source $Reference.Width $Reference.Height
        } finally { $source.Dispose() }
    } catch {
        if ($_.Exception.GetBaseException() -is [OutOfMemoryException]) {
            throw "Cannot decode '$Path'. Check that it is a valid, supported image and fits in memory."
        }
        throw "Cannot read image '$Path': $($_.Exception.Message)"
    }
}

function Show-Statistics($Image, [string]$Name) {
    $scale = [Math]::Min(1.0, 256.0 / [Math]::Max($Image.Width, $Image.Height))
    $sw = [Math]::Max(1,[int]($Image.Width * $scale))
    $sh = [Math]::Max(1,[int]($Image.Height * $scale))
    $sample = Resize-Picture $Image $sw $sh
    try {
        $sum = $squares = $saturation = 0.0
        for ($row = 0; $row -lt $sh; $row++) {
            for ($col = 0; $col -lt $sw; $col++) {
                $pixel = $sample.GetPixel($col, $row)
                $light = 0.2126 * $pixel.R + 0.7152 * $pixel.G + 0.0722 * $pixel.B
                $sum += $light
                $squares += $light * $light
                $saturation += $pixel.GetSaturation()
            }
        }
        $count = $sw * $sh
        $mean = $sum / $count
        $contrast = [Math]::Sqrt([Math]::Max(0.0, $squares / $count - $mean * $mean))
        $line = '{0}  Mean brightness {1:F2}/255  Contrast (SD) {2:F2}  Mean saturation (HSL) {3:P2}'
        Write-Host ($line -f $Name, $mean, $contrast, ($saturation / $count))
    } finally { $sample.Dispose() }
}

function Draw-Label($Graphics, [string]$Caption, $Panel) {
    if (!$Caption -or $Panel.Width -lt 4 -or $Panel.Height -lt 4) { return }
    $size = [Math]::Min(24, [Math]::Max(12, [int]($Graphics.VisibleClipBounds.Width / 85)))
    $size = [Math]::Min($size, [int]($Panel.Height / 2))
    $pad = [Math]::Max(1, [int]($size / 4))
    $font = $shade = $format = $null
    try {
        $font = [Drawing.Font]::new('Segoe UI', $size, 'Bold', 'Pixel')
        $shade = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(175,0,0,0))
        $format = [Drawing.StringFormat]::new()
        $format.FormatFlags = 'NoWrap'
        $format.Trimming = 'EllipsisCharacter'
        $format.LineAlignment = 'Center'
        $textSize = $Graphics.MeasureString($Caption, $font)
        $boxWidth = [Math]::Min($Panel.Width - 2*$pad, [int][Math]::Ceiling($textSize.Width) + 2*$pad)
        $boxHeight = [Math]::Min($Panel.Height - 2*$pad, [int][Math]::Ceiling($textSize.Height) + $pad)
        if ($boxWidth -le 2*$pad -or $boxHeight -le 0) { return }
        $left = $Panel.X + $pad
        $Graphics.FillRectangle($shade, $left, $pad, $boxWidth, $boxHeight)
        $bounds = [Drawing.RectangleF]::new($left + $pad, $pad, $boxWidth - 2*$pad, $boxHeight)
        $Graphics.DrawString($Caption, $font, [Drawing.Brushes]::White, $bounds, $format)
    } finally {
        foreach ($item in $font,$shade,$format) { if ($null -ne $item) { $item.Dispose() } }
    }
}

function Write-Comparison($First, $Second, $Region, [string]$Path) {
    $split = $Mode -eq 'split'
    $half = [int][Math]::Floor($Width / 2)
    $panelWidth = if ($split) { $Width } else { $half }
    $height = [Math]::Max(1, [int][Math]::Round($panelWidth * [double]$Region.Height / $Region.Width))
    if ($height -gt 65500) { throw 'Output is too tall for JPEG. Reduce -Width or choose a wider crop.' }
    $left = [Drawing.Rectangle]::new(0,0,$half,$height)
    $right = [Drawing.Rectangle]::new($half,0,$Width - $half,$height)
    $canvas = $graphics = $options = $null
    try {
        $canvas = [Drawing.Bitmap]::new($Width, $height, [Drawing.Imaging.PixelFormat]::Format24bppRgb)
        $graphics = [Drawing.Graphics]::FromImage($canvas)
        if ($split) {
            $full = [Drawing.Rectangle]::new(0,0,$Width,$height)
            $graphics.SetClip($left)
            Draw-Picture $graphics $First $full $Region
            $graphics.SetClip($right)
            Draw-Picture $graphics $Second $full $Region
            $graphics.ResetClip()
            $graphics.FillRectangle([Drawing.Brushes]::White, $half, 0, 1, $height)
        } else {
            Draw-Picture $graphics $First $left $Region ($Mode -eq 'crop')
            Draw-Picture $graphics $Second $right $Region ($Mode -eq 'crop')
        }
        Draw-Label $graphics $LabelBefore $left
        Draw-Label $graphics $LabelAfter $right
        $graphics.Dispose()
        $graphics = $null
        $codec = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
        $options = [Drawing.Imaging.EncoderParameters]::new(1)
        $options.Param[0] = [Drawing.Imaging.EncoderParameter]::new([Drawing.Imaging.Encoder]::Quality, [long]92)
        $canvas.Save($Path, $codec, $options)
    } catch { throw "Cannot write JPEG '$Path': $($_.Exception.Message)" }
    finally {
        foreach ($item in $graphics,$options,$canvas) { if ($null -ne $item) { $item.Dispose() } }
    }
}

function Get-EmbeddedPicture($Image) {
    $stream = [IO.MemoryStream]::new()
    try {
        $Image.Save($stream, [Drawing.Imaging.ImageFormat]::Png)
        return [Convert]::ToBase64String($stream.ToArray())
    } finally { $stream.Dispose() }
}

function Write-Page($First, $Second, [string]$Path) {
    $a = [Net.WebUtility]::HtmlEncode($LabelBefore)
    $b = [Net.WebUtility]::HtmlEncode($LabelAfter)
    $page = @"
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>$a / $b</title>
<style>
body { margin:0; background:#151515; color:white; font:16px system-ui,sans-serif; }
main { position:relative; margin:auto; max-width:${Width}px; --cut:50%;
       cursor:ew-resize; touch-action:none; user-select:none; }
img { display:block; width:100%; pointer-events:none; }
#first { position:absolute; inset:0; clip-path:inset(0 calc(100% - var(--cut)) 0 0); }
span { position:absolute; top:8px; padding:4px 8px; background:#000b; max-width:40%;
       overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.left { left:8px; } .right { right:8px; }
#line { position:absolute; top:0; bottom:0; left:var(--cut); width:2px;
        background:white; transform:translateX(-50%); box-shadow:0 0 3px #000; }
#line::after { content:"\2194"; position:absolute; top:50%; transform:translate(-50%,-50%);
              text-align:center; line-height:40px; width:40px; border-radius:50%; background:#111c; }
input { position:absolute; inset:0; margin:0; width:100%; height:100%; opacity:0; pointer-events:none; }
main:focus-within #line::after { outline:3px solid #67ceff; }
</style>
<main>
<img alt="$b" src="data:image/png;base64,$(Get-EmbeddedPicture $Second)">
<img id="first" alt="$a" src="data:image/png;base64,$(Get-EmbeddedPicture $First)">
<span class="left">$a</span><span class="right">$b</span>
<div id="line"></div>
<input type="range" min="0" max="100" step="1" value="50" aria-label="Percentage of $a shown" autofocus>
</main>
<script>
const slider = document.querySelector('input');
const viewer = slider.parentElement;
const update = () => viewer.style.setProperty('--cut', slider.value + '%');
slider.addEventListener('input', update);
function move(event) {
  const box = viewer.getBoundingClientRect();
  slider.value = Math.round(100 * (event.clientX - box.left) / box.width);
  update();
}
viewer.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  slider.focus();
  viewer.setPointerCapture(event.pointerId);
  move(event);
});
viewer.addEventListener('pointermove', event => {
  if (viewer.hasPointerCapture(event.pointerId)) move(event);
});
</script>
</html>
"@
    try { [IO.File]::WriteAllText($Path, $page, [Text.UTF8Encoding]::new($false)) }
    catch { throw "Cannot write HTML '$Path': $($_.Exception.Message)" }
}

$first = $second = $htmlPath = $null
try {
    Add-Type -AssemblyName System.Drawing
    if ($Mode -notin 'split','side','crop') { throw 'Use -Mode split, side or crop.' }
    if ($Width -lt 2 -or $Width -gt 65500) { throw '-Width must be between 2 and 65500 pixels.' }
    $beforePath = Resolve-FilePath $Before 'Before'
    $afterPath = Resolve-FilePath $After 'After'
    $outPath = Resolve-FilePath $Out 'Out'
    if ($outPath -in $beforePath,$afterPath) { throw '-Out must differ from the input paths.' }
    if ($PSBoundParameters.ContainsKey('Html')) {
        $htmlPath = Resolve-FilePath $Html 'Html'
        if ($htmlPath -in $beforePath,$afterPath,$outPath) { throw '-Html must have a separate path.' }
    }
    $first = Read-Picture $beforePath $null
    $region = [Drawing.Rectangle]::new(0,0,$first.Width,$first.Height)
    if ($Mode -eq 'crop') {
        foreach ($key in 'X','Y','W','H') {
            if (!$PSBoundParameters.ContainsKey($key)) { throw 'Crop mode requires -X, -Y, -W and -H.' }
        }
        if ($X -lt 0 -or $Y -lt 0 -or $W -le 0 -or $H -le 0 -or
            $W -gt $first.Width - $X -or $H -gt $first.Height - $Y) {
            throw "Crop must fit inside the $($first.Width) x $($first.Height) first image with positive width and height."
        }
        $region = [Drawing.Rectangle]::new($X,$Y,$W,$H)
    }
    $second = Read-Picture $afterPath $first
    Show-Statistics $first $LabelBefore
    Show-Statistics $second $LabelAfter
    Write-Comparison $first $second $region $outPath
    if ($htmlPath) { Write-Page $first $second $htmlPath }
} catch {
    [Console]::Error.WriteLine("compare.ps1: $($_.Exception.Message)")
    exit 1
} finally {
    if ($null -ne $first) { $first.Dispose() }
    if ($null -ne $second) { $second.Dispose() }
}
