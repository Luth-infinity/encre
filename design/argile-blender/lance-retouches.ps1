$env:TAKO_HUMEURS='ecoute,reflechit,bosse,note'; $env:TAKO_ENTREES='ecoute,reflechit,bosse,note'
Set-Location 'C:\Users\thoma\Documents\Apps\encre\design\argile-blender'
& 'C:\Program Files (x86)\Steam 2\steamapps\common\Blender\blender.exe' -b tako.blend -P rendu_humeurs.py
Set-Location 'C:\Users\thoma\Documents\Apps\encre\design\argile-variantes'
& 'C:\Program Files (x86)\Steam 2\steamapps\common\Blender\blender.exe' -b nori.blend --python anime.py -- nori rendu ecoute,reflechit,bosse,note
& 'C:\Program Files (x86)\Steam 2\steamapps\common\Blender\blender.exe' -b momo.blend --python anime.py -- momo rendu ecoute,reflechit,bosse,note
'TERMINE'
