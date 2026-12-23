Add-Type -AssemblyName System.Drawing

$out = Join-Path $PSScriptRoot ""

function New-IconPng([int]$size, [string]$file) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    $pad = [double]$size * 0.04
    $w = [double]$size - 2 * $pad
    $r = [double]$size * 0.24

    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $path.AddArc($pad, $pad, $r * 2, $r * 2, 180, 90)
    $path.AddArc($pad + $w - $r * 2, $pad, $r * 2, $r * 2, 270, 90)
    $path.AddArc($pad + $w - $r * 2, $pad + $w - $r * 2, $r * 2, $r * 2, 0, 90)
    $path.AddArc($pad, $pad + $w - $r * 2, $r * 2, $r * 2, 90, 90)
    $path.CloseFigure()

    $rect = New-Object System.Drawing.RectangleF($pad, $pad, $w, $w)
    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.Color]::FromArgb(255, 99, 102, 241), [System.Drawing.Color]::FromArgb(255, 34, 211, 238), 45)
    $g.FillPath($brush, $path)

    $penW = [Math]::Max(2, [double]$size * 0.085)
    $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::White, $penW)
    $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round

    $a = [double]$size * 0.26
    $b = [double]$size * 0.74
    $c = [double]$size * 0.37
    $d = [double]$size * 0.63

    $g.DrawLine($pen, $a, $c, $a, $b)
    $g.DrawLine($pen, $a, $b, $d, $b)
    $g.DrawLine($pen, $b, $a, $b, $d)
    $g.DrawLine($pen, $b, $a, $c, $a)

    $g.Dispose()
    $bmp.Save((Join-Path $out $file), [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
}

function New-IcoFromPngs([string[]]$pngFiles, [string]$icoPath) {
    $entries = @()
    foreach ($f in $pngFiles) {
        $bytes = [System.IO.File]::ReadAllBytes($f)
        $img = [System.Drawing.Image]::FromFile($f)
        $size = $img.Width
        $img.Dispose()
        $entries += [PSCustomObject]@{ Size = $size; Bytes = $bytes }
    }
    $ms = New-Object System.IO.MemoryStream
    $bw = New-Object System.IO.BinaryWriter($ms)
    $bw.Write([UInt16]0)
    $bw.Write([UInt16]1)
    $bw.Write([UInt16]$entries.Count)
    $offset = 6 + 16 * $entries.Count
    foreach ($e in $entries) {
        $dim = 0
        if ($e.Size -lt 256) { $dim = [Byte]$e.Size }
        $bw.Write([Byte]$dim)
        $bw.Write([Byte]$dim)
        $bw.Write([Byte]0)
        $bw.Write([Byte]0)
        $bw.Write([UInt16]1)
        $bw.Write([UInt16]32)
        $bw.Write([UInt32]$e.Bytes.Length)
        $bw.Write([UInt32]$offset)
        $offset += $e.Bytes.Length
    }
    foreach ($e in $entries) {
        $bw.Write($e.Bytes)
    }
    $bw.Flush()
    [System.IO.File]::WriteAllBytes($icoPath, $ms.ToArray())
    $bw.Dispose()
    $ms.Dispose()
}

$sizes = 16, 24, 32, 48, 64, 128, 256
$pngList = @()
foreach ($s in $sizes) {
    $name = "icon-$s.png"
    New-IconPng $s $name
    $pngList += (Join-Path $out $name)
}
New-IconPng 256 "icon.png"
New-IconPng 32 "tray-32.png"
New-IconPng 64 "tray.png"
Copy-Item (Join-Path $out "icon-256.png") (Join-Path $out "icon.png") -Force
New-IcoFromPngs $pngList (Join-Path $out "icon.ico")
Write-Output "icons done"
