
# Original procedural editorial illustrations for the fictional B04 destination.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$out = Join-Path $PSScriptRoot '../../../app/assets/b04'
[IO.Directory]::CreateDirectory($out) | Out-Null
function Ink([string]$hex) {
    [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($hex))
}
function Shape($canvas, [string]$color, [int[]]$coordinates) {
    $points = for($i=0; $i -lt $coordinates.Length; $i+=2) {
        [Drawing.Point]::new($coordinates[$i],$coordinates[$i+1])
    }
    $brush=Ink $color
    try { $canvas.FillPolygon($brush,[Drawing.Point[]]$points) } finally {$brush.Dispose()}
}
function Rect($canvas,[string]$color,[int]$x,[int]$y,[int]$w,[int]$h) {
    $brush=Ink $color
    try {$canvas.FillRectangle($brush,$x,$y,$w,$h)} finally {$brush.Dispose()}
}
function House($canvas,[int]$x,[int]$y,[int]$w,[int]$h,[string]$wall) {
    Rect $canvas $wall $x $y $w $h
    Shape $canvas '#ac583c' @(($x-5),$y,($x+$w/2),($y-13),($x+$w+5),$y)
    for($i=$x+8; $i -lt $x+$w-4; $i+=15){
        for($j=$y+11; $j -lt $y+$h-4; $j+=18){
            Rect $canvas '#465e5c' $i $j 5 8
        }
    }
}
foreach($name in 'harbor','terrace'){
    $bitmap=[Drawing.Bitmap]::new(960,520)
    $g=[Drawing.Graphics]::FromImage($bitmap)
    try {
        $g.SmoothingMode=[Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $sky=[Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Rectangle]::new(0,0,960,520),[Drawing.ColorTranslator]::FromHtml('#a8c5d0'),[Drawing.ColorTranslator]::FromHtml('#f5dbc0'),90)
        try {$g.FillRectangle($sky,0,0,960,520)}finally{$sky.Dispose()}
        $sun=Ink '#f5e4bd'
        try{$g.FillEllipse($sun,172,64,88,88)}finally{$sun.Dispose()}
        Shape $g '#819b9e' @(0,261,104,204,178,224,299,158,429,215,529,183,713,251,960,202,960,372,0,374)
        if($name -eq 'harbor'){
            Shape $g '#496f79' @(0,295,960,267,960,520,0,520)
            Shape $g '#648d90' @(0,342,481,320,960,300,960,336,389,361,0,383)
            Shape $g '#355967' @(0,465,471,399,960,376,960,520,0,520)
            Shape $g '#657065' @(473,333,570,270,658,227,713,192,960,139,960,399,851,379,719,372,585,362)
            Shape $g '#c5ad90' @(539,358,609,320,744,298,929,265,960,292,960,369,708,389)
            $heights=@(42,56,37,71,61,40,68,44,54)
            for($i=0;$i -lt 9;$i++){
                $x=530+$i*45; $y=311-$i*15
                House $g $x ($y-$heights[$i]) 45 $heights[$i] @('#f0cba6','#f4dabc','#db9f82')[$i%3]
                if($i -gt 3){House $g ($x+6) ($y+3) 41 52 @('#ebcfab','#f0bda1')[$i%2]}
            }
            for($i=0;$i -lt 22;$i++){Rect $g '#8ba5a2' (($i*137)%925) (348+($i*67)%153) (18+($i*13)%49) 2}
            Shape $g '#e9dfcb' @(246,419,286,420,278,427,255,428)
            Shape $g '#f4ebd9' @(265,393,265,418,247,418)
        } else {
            Shape $g '#496a67' @(0,313,200,274,414,301,631,202,960,244,960,520,0,520)
            Shape $g '#8a8165' @(0,421,150,351,294,364,532,325,772,268,960,282,960,520,0,520)
            Shape $g '#d1a886' @(0,520,161,436,475,420,771,337,960,363,960,520)
            Shape $g '#e4c1a0' @(316,520,539,453,697,412,870,394,960,442,960,520)
            for($i=0;$i -lt 9;$i++){
                House $g (64+$i*93) (290+($i*23)%43) 71 (78+($i*17)%53) @('#edd2af','#f1c5a1','#d69778')[$i%3]
            }
            Shape $g '#b48768' @(0,489,231,476,460,433,644,422,960,408,960,432,659,449,472,465,249,512,0,520)
            foreach($x in 95,245,704,840){
                Rect $g '#635846' $x 176 9 128
                Shape $g '#537058' @(($x-31),257,$x,142,($x+34),257)
                Shape $g '#6e8766' @(($x-26),237,$x,154,($x+20),234)
            }
        }
        $bitmap.Save((Join-Path $out ($name+'.png')),[Drawing.Imaging.ImageFormat]::Png)
    } finally {$g.Dispose();$bitmap.Dispose()}
}
