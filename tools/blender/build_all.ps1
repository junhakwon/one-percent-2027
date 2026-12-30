# Rebuilds every office prop GLB into ..\..\models (Draco-compressed). Usage: powershell -File build_all.ps1
$B = "$env:LOCALAPPDATA\Programs\blender-5.3.1-windows-x64\blender.exe"
$T = $PSScriptRoot; $M = Join-Path $T "..\..\models"
function Run($script, [string[]]$rest) { & $B -b --factory-startup -P (Join-Path $T $script) -- @rest 2>&1 | Select-String -Pattern "EXPORTED|Error|Traceback" }
foreach ($n in @(@('plant.py','plant'),@('chair.py','chair'),@('table.py','table'),@('bin.py','bin'),@('bowl.py','bowl'),@('bone.py','bone'),@('cooler.py','cooler'),@('coffee.py','coffee'))) { Run $n[0] @((Join-Path $M ($n[1] + '.glb'))) }
Run 'officechair.py' @((Join-Path $M 'wchair'), '-', '#2d3748')
Run 'officechair.py' @((Join-Path $M 'ichair'), '-', '#7c3aed')
Remove-Item (Join-Path $M 'ichair_base.glb') -ErrorAction SilentlyContinue   # the intern chair reuses wchair_base
Run 'desk.py' @((Join-Path $M 'desk_worker.glb'), '-', 'worker')
Run 'desk.py' @((Join-Path $M 'desk_intern.glb'), '-', 'intern')
Run 'people.py' @((Join-Path $M 'worker.glb'), '-', 'worker')
Run 'people.py' @((Join-Path $M 'intern.glb'), '-', 'intern')
Run 'vending.py' @((Join-Path $M 'vend_snack.glb'), '-', 'snack')
Run 'vending.py' @((Join-Path $M 'vend_soda.glb'), '-', 'soda')
Run 'microwave.py' @((Join-Path $M 'microwave.glb'))
Run 'sleepbag.py' @((Join-Path $M 'sleepbag.glb'), (Join-Path $M 'bagroll.glb'))
Run 'props.py' @((Join-Path $M 'props.glb'))
# the realistic corner: exported plain, then shrunk by glTF Transform (needs Node.js; downloads the tool on first use)
$env:NO_DRACO = '1'; $tmp = Join-Path $env:TEMP 'onepct-models'; New-Item -ItemType Directory -Force $tmp | Out-Null
Run 'dog_skin.py' @((Join-Path $tmp 'dog_skin.glb'))
Run 'corner.py' @((Join-Path $tmp 'corner.glb'), '2048')   # Cycles bake, takes a couple of minutes
foreach ($n in 'dog_skin','corner') { npx --yes @gltf-transform/cli optimize (Join-Path $tmp "$n.glb") (Join-Path $M "$n.glb") --compress draco --texture-compress webp --texture-size 2048 --simplify false --join false --flatten false --instance false --palette false --prune-attributes false }
Copy-Item (Join-Path $tmp 'corner_floor.png') $M; Remove-Item Env:NO_DRACO
