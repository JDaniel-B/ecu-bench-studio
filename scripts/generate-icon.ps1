Add-Type -AssemblyName System.Drawing

$iconDirectory = Join-Path (Split-Path -Parent $PSScriptRoot) 'apps\desktop\src-tauri\icons'
New-Item -ItemType Directory -Force -Path $iconDirectory | Out-Null

$bitmap = New-Object System.Drawing.Bitmap(256, 256)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.Clear([System.Drawing.Color]::FromArgb(8, 14, 28))

$teal = [System.Drawing.Color]::FromArgb(90, 240, 207)
$darkTeal = [System.Drawing.Color]::FromArgb(31, 104, 111)
$ringPen = New-Object System.Drawing.Pen($darkTeal, 8)
$signalPen = New-Object System.Drawing.Pen($teal, 15)
$signalPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$signalPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$signalPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round

$graphics.DrawEllipse($ringPen, 24, 24, 208, 208)
$graphics.DrawEllipse($ringPen, 42, 42, 172, 172)
$graphics.DrawLine($signalPen, 49, 145, 83, 145)
$graphics.DrawLine($signalPen, 83, 145, 83, 99)
$graphics.DrawLine($signalPen, 83, 99, 122, 99)
$graphics.DrawLine($signalPen, 122, 99, 122, 162)
$graphics.DrawLine($signalPen, 122, 162, 161, 162)
$graphics.DrawLine($signalPen, 161, 162, 161, 119)
$graphics.DrawLine($signalPen, 161, 119, 205, 119)

$pngStream = New-Object System.IO.MemoryStream
$bitmap.Save($pngStream, [System.Drawing.Imaging.ImageFormat]::Png)
$pngBytes = $pngStream.ToArray()
[System.IO.File]::WriteAllBytes((Join-Path $iconDirectory 'icon.png'), $pngBytes)

$icoStream = [System.IO.File]::Create((Join-Path $iconDirectory 'icon.ico'))
$writer = New-Object System.IO.BinaryWriter($icoStream)
$writer.Write([UInt16]0)
$writer.Write([UInt16]1)
$writer.Write([UInt16]1)
$writer.Write([Byte]0)
$writer.Write([Byte]0)
$writer.Write([Byte]0)
$writer.Write([Byte]0)
$writer.Write([UInt16]1)
$writer.Write([UInt16]32)
$writer.Write([UInt32]$pngBytes.Length)
$writer.Write([UInt32]22)
$writer.Write($pngBytes)
$writer.Dispose()

$pngStream.Dispose()
$graphics.Dispose()
$ringPen.Dispose()
$signalPen.Dispose()
$bitmap.Dispose()
