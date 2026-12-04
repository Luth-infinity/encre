$b = "C:\Program Files (x86)\Steam 2\steamapps\common\Blender\blender.exe"
$d = "C:\Users\thoma\Documents\Apps\encre\design\argile-variantes"
Wait-Process -Id 11136
Start-Process -FilePath $b -ArgumentList "-b", "$d\momo.blend", "--python", "$d\anime.py", "--", "momo", "rendu" -WorkingDirectory $d -RedirectStandardOutput "$d\rendu-momo.log" -RedirectStandardError "$d\rendu-momo.err" -WindowStyle Hidden -Wait
