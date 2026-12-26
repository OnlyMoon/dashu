param([string]$Destination)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root=Split-Path $PSScriptRoot
$dir=Join-Path $root 'art\court-layers'
$entries=Get-Content "$dir\positions.json" -Raw | ConvertFrom-Json
$canvas=[Drawing.Bitmap]::new(1208,1240)
$ctx=[Drawing.Graphics]::FromImage($canvas)
if(!$Destination){$Destination="$dir\GoldenCourt-fit.ora"}
$archive=[IO.Compression.ZipFile]::Open($Destination,'Create')
# Match the CSS cap cuts. Coordinates are in source pixels, not screen pixels.
$caps=@{best=198,110;current=198,110;round=105,105;pill=58,58;energy=42,42}
function Get-FittedLayer($id,$original,[int]$w,[int]$h){
  $sw=$original.Width
  $sh=$original.Height
  $result=[Drawing.Bitmap]::new($w,$h)
  $g=[Drawing.Graphics]::FromImage($result)
  $g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode=[Drawing.Drawing2D.PixelOffsetMode]::Half
  try {
    if($caps.ContainsKey($id)){
      $l,$r=$caps[$id]
      $sx=0,$l,($sw-$r),$sw
      $dx=0,[int]($l*$h/$sh),($w-[int]($r*$h/$sh)),$w
      $sy=0,$sh
      $dy=0,$h
    } elseif($id -eq 'board'){
      $sx=0,96,($sw-96),$sw
      $sy=0,96,($sh-96),$sh
      $dx=0,121,($w-121),$w
      $dy=0,121,($h-121),$h
    } else {
      $sx=0,$sw
      $sy=0,$sh
      $scale=[math]::Min($w/$sw,$h/$sh)
      $align=0.5
      if($id -eq 'background'){
        $scale=[math]::Max($w/$sw,$h/$sh)
        $align=0.69
      }
      $x0=[int](($w-$scale*$sw)/2)
      $y0=[int](($h-$scale*$sh)*$align)
      $dx=$x0,($x0+[int]($sw*$scale))
      $dy=$y0,($y0+[int]($sh*$scale))
    }
    for($a=1;$a -lt $sx.Count;$a++){
      for($b=1;$b -lt $sy.Count;$b++){
        $dest=[Drawing.Rectangle]::new($dx[$a-1],$dy[$b-1],($dx[$a]-$dx[$a-1]),($dy[$b]-$dy[$b-1]))
        $src=[Drawing.Rectangle]::new($sx[$a-1],$sy[$b-1],($sx[$a]-$sx[$a-1]),($sy[$b]-$sy[$b-1]))
        $g.DrawImage($original,$dest,$src,[Drawing.GraphicsUnit]::Pixel)
      }
    }
    return $result
  } finally { $g.Dispose() }
}
function Add-ContentBytes([string]$name,[byte[]]$bytes){
  $entry=$archive.CreateEntry($name,[IO.Compression.CompressionLevel]::NoCompression)
  $stream=$entry.Open()
  try {$stream.Write($bytes,0,$bytes.Length)} finally {$stream.Dispose()}
}
function Add-PngLayer($name,$bitmap){
  $buffer=[IO.MemoryStream]::new()
  try { $bitmap.Save($buffer,[Drawing.Imaging.ImageFormat]::Png); Add-ContentBytes $name $buffer.ToArray() } finally { $buffer.Dispose() }
}
try {
  Add-ContentBytes 'mimetype' ([Text.Encoding]::ASCII.GetBytes('image/openraster'))
  $stack=''
  $i=0
  foreach($row in $entries){
    $id,$x,$y,$width,$height=$row
    $source=if($id -eq 'background'){"$dir\background.png"}else{"$root\assets\court\$id.png"}
    $original=[Drawing.Image]::FromFile($source)
    $resized=Get-FittedLayer $id $original ($width*2) ($height*2)
    $i++
    try {
      Add-PngLayer "data/$i.png" $resized
      $ctx.DrawImageUnscaled($resized,[int]($x*2),[int]($y*2))
      $stack=('<layer name="{0:D2} {1}" src="data/{0}.png" x="{2}" y="{3}" opacity="1.0" visibility="visible" composite-op="svg:src-over"/>' -f $i,$id,($x*2),($y*2))+$stack
    } finally {$resized.Dispose();$original.Dispose()}
  }
  Add-ContentBytes 'stack.xml' ([Text.Encoding]::UTF8.GetBytes('<image w="1208" h="1240" version="0.0.3" name="Golden Court"><stack>'+$stack+'</stack></image>'))
  Add-PngLayer 'mergedimage.png' $canvas
  $preview=[Drawing.Bitmap]::new($canvas,604,620)
  $preview.Save("$dir\layout.png",[Drawing.Imaging.ImageFormat]::Png)
  $preview.Dispose()
  $thumb=[Drawing.Bitmap]::new($canvas,249,256)
  Add-PngLayer 'Thumbnails/thumbnail.png' $thumb
  $thumb.Dispose()
  Write-Output "$i layers"
} finally {$ctx.Dispose();$canvas.Dispose();$archive.Dispose()}
