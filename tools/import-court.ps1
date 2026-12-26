# Repackage the two OpenAI Images layers locally. No model calls.
[CmdletBinding(SupportsShouldProcess)]
param([string]$Source)
$ErrorActionPreference = 'Stop'
if (!$Source) { $Source = Join-Path $PSScriptRoot '..\art\court-layers' }
Add-Type -AssemblyName System.Drawing
$out = Join-Path $PSScriptRoot '..\assets\court'
$target = Join-Path $out 'palace.jpg'
$scene = [Drawing.Image]::FromFile((Resolve-Path -LiteralPath (Join-Path $Source 'background.png')).Path)
try {
  if ($scene.Width -ge $scene.Height) { throw 'Expected a portrait scene' }
  if ($PSCmdlet.ShouldProcess($target, "Encode $($scene.Width)x$($scene.Height) at quality 91")) {
    $jpeg = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
    $options = [Drawing.Imaging.EncoderParameters]::new(1)
    $options.Param[0] = [Drawing.Imaging.EncoderParameter]::new([Drawing.Imaging.Encoder]::Quality,[long]91)
    try { $scene.Save($target,$jpeg,$options) } finally { $options.Dispose() }
  }
} finally { $scene.Dispose() }

# Coordinates in the original 1122x1402 transparent sheet. Leave the alpha
# around the light trails in the crop, rather than flattening against black.
$parts = [ordered]@{
  board     = 0,39,573,423
  'red-book'= 573,107,302,311
  slot      = 877,167,232,215
  portrait  = 13,473,301,323
  platform  = 314,462,388,335
  dragon    = 702,464,420,347
  best      = 0,803,551,198
  current   = 551,815,571,186
  back      = 48,1032,156,154
  settings  = 240,1032,155,154
  bolt      = 437,1030,115,158
  shield    = 585,1034,131,147
  hand      = 759,1035,116,145
  book      = 916,1050,156,110
  round     = 0,1220,378,156
  pill      = 379,1247,296,102
  energy    = 678,1260,436,76
}
$sheet = [Drawing.Bitmap]::FromFile((Resolve-Path -LiteralPath (Join-Path $Source 'sheet.png')).Path)
try {
  if ($sheet.Width -ne 1122 -or $sheet.Height -ne 1402 -or ![Drawing.Image]::IsAlphaPixelFormat($sheet.PixelFormat)) {
    throw 'This crop map requires the original 1122x1402 RGBA sheet.'
  }
  foreach ($part in $parts.GetEnumerator()) {
    $x,$y,$w,$h = $part.Value
    $path = Join-Path $out ($part.Key + '.png')
    if ($PSCmdlet.ShouldProcess($path, "Extract $w x $h at ($x,$y)")) {
      $crop = $sheet.Clone([Drawing.Rectangle]::new($x,$y,$w,$h),$sheet.PixelFormat)
      try { $crop.Save($path,[Drawing.Imaging.ImageFormat]::Png) } finally { $crop.Dispose() }
    }
  }
} finally { $sheet.Dispose() }
