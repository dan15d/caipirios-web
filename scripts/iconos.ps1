# Genera los iconos de la web a partir del icono de la app Android (ic_launcher-playstore.png).
# Uso: npm run iconos  (solo hace falta si cambia el icono de la app)
Add-Type -AssemblyName System.Drawing
$origen = Join-Path $PSScriptRoot "..\..\app\src\main\ic_launcher-playstore.png"
$destino = Join-Path $PSScriptRoot "..\icons"
$img = [System.Drawing.Image]::FromFile((Resolve-Path $origen))
foreach ($tam in 180, 192, 512) {
  $bmp = New-Object System.Drawing.Bitmap $tam, $tam
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.DrawImage($img, 0, 0, $tam, $tam)
  $bmp.Save((Join-Path $destino "icon-$tam.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}
$img.Dispose()
Write-Output "Iconos generados en $destino"
