# Desenha o ícone próprio do programa (relógio com ponteiro em arco).
Add-Type -AssemblyName System.Drawing
$s=256; $b=New-Object Drawing.Bitmap $s,$s; $g=[Drawing.Graphics]::FromImage($b); $g.SmoothingMode='AntiAlias'
$p=New-Object Drawing.Drawing2D.GraphicsPath; $r=112
$p.AddArc(0,0,$r,$r,180,90);$p.AddArc($s-$r-1,0,$r,$r,270,90);$p.AddArc($s-$r-1,$s-$r-1,$r,$r,0,90);$p.AddArc(0,$s-$r-1,$r,$r,90,90);$p.CloseFigure()
$g.FillPath((New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(232,72,72))),$p)
$w1=New-Object Drawing.Pen ([Drawing.Color]::FromArgb(90,255,255,255)),20; $g.DrawEllipse($w1,54,54,148,148)
$w=New-Object Drawing.Pen ([Drawing.Color]::White),20; $w.StartCap='Round';$w.EndCap='Round'
$g.DrawArc($w,54,54,148,148,-90,250); $g.DrawLine($w,128,128,128,92); $g.DrawLine($w,128,128,152,142)
$m=New-Object IO.MemoryStream; $b.Save($m,[Drawing.Imaging.ImageFormat]::Png); $d=$m.ToArray()
$o=New-Object IO.BinaryWriter ([IO.File]::Create("$PSScriptRoot\icone.ico"))
$o.Write([uint16]0);$o.Write([uint16]1);$o.Write([uint16]1);$o.Write([byte]0);$o.Write([byte]0);$o.Write([byte]0);$o.Write([byte]0);$o.Write([uint16]1);$o.Write([uint16]32);$o.Write([uint32]$d.Length);$o.Write([uint32]22);$o.Write($d);$o.Close()
