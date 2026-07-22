# Bug: magikarp-skin-bind-broken

## Síntoma
Al integrar `modelos3d/magikarp/scene.gltf` (agregado por el usuario, Sketchfab CC-BY-4.0), el modelo renderiza como una malla gigante distorsionada en forma de corona/estrella que cubre casi toda la pantalla, en vez del pez Magikarp esperado.

## Causa raíz confirmada
El archivo fuente tiene el bind pose del esqueleto roto — la malla se deforma masivamente cuando three.js aplica las matrices de skinning. Confirmado que **no es un problema de la conversión/optimización**: el mismo resultado distorsionado aparece con `npx gltf-transform copy` (copia sin pérdida, sin ninguna transformación), con `--simplify false`, con `--compress false`, y con `--join false --flatten false --instance false --palette false --weld false` (probado exhaustivamente, uno por uno). El problema está en el propio `scene.gltf`, no en el pipeline de conversión de este repo.

Estructura sospechosa: a diferencia de Squirtle/Psyduck (mismo origen "pmXXXX", con `_rootJoint` directo en la raíz de la escena), Magikarp trae un envoltorio extra `Sketchfab_model → MagikarpF.FBX → RootNode → ...` antes de llegar al esqueleto — típico de una conversión FBX→glTF que puede dejar mal compuestas las matrices inversas de bind si ese nodo intermedio lleva una transformación (escala/rotación) no capturada correctamente en el `skin.inverseBindMatrices`.

## Hipótesis descartadas
1. "Es el pipeline de `gltf-transform optimize` (simplify/join/weld/compress) el que corrompe la malla" — descartada: se probó cada combinación de flags deshabilitando individualmente `simplify`, `compress`, `join`, `flatten`, `instance`, `palette`, `weld`, y el resultado visual fue idéntico en todos los casos.
2. "Es un problema de posicionamiento/centrado en `normalizeGltfModel.ts`" — descartada: el bug real encontrado ahí (offset sin escalar del centro, ver [[pokemon-bonesway-imperceptible-scale]] / fix en el mismo commit) afectaba a Lapras (pivote lejos del origen) y se corrigió; Lapras renderiza correctamente tras el fix. Magikarp sigue roto incluso con ese fix aplicado y con una copia cruda sin ningún procesamiento.

## Fix aplicado
Ninguno posible desde este repo — requiere corregir el rig/bind pose del archivo fuente (ej. reexportar desde Blender con `Ctrl+A → All Transforms` aplicado antes de la skin, o conseguir un modelo de Magikarp distinto). Se descartó la integración de Magikarp por ahora: `public/models/pokemon/magikarp.glb` no se generó, `pokemon.ts` sigue apuntando a esa ruta (cae a fallback procedural, igual que antes de esta sesión), y las entradas de licencia (`modelLicenses.ts`, `models.json`, `ATTRIBUTIONS.md`) se revirtieron para no atribuir un asset que no se está sirviendo.

## Criterios de validación (si se retoma en el futuro)
- Abrir `modelos3d/magikarp/scene.gltf` en Blender; si el mesh se ve distorsionado ahí también, confirma que el archivo fuente está roto (no es un problema de three.js/gltf-transform).
- Si se corrige/reemplaza el archivo, repetir la prueba de aislamiento: `npx gltf-transform copy` a un `.glb` temporal y cargarlo solo (sin optimizar) para confirmar que la malla se ve correcta antes de integrar el pipeline completo de optimización.

## Regresión a vigilar
Ninguna — no se tocó código de producción para este hallazgo, solo se revirtieron las entradas de licencia especulativas.
