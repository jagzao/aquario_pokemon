# Bug: pokemon-bonesway-imperceptible-scale

## Síntoma
Usuario reporta que Squirtle y Psyduck (los únicos 2 Pokémon con esqueleto y `boneSway` configurado) "no hacen" el movimiento de cola que se les había agregado.

## Causa raíz confirmada
El mecanismo de `useBoneSway` (`src/hooks/useBoneSway.ts`) funciona correctamente — confirmado con los 10 tests de `tests/e2e/pokemon-tail-sway.spec.ts` (desktop+mobile, todos pasan): los huesos rotan frame a frame, la amplitud queda acotada, la frecuencia baja al seleccionar. Los nombres de hueso en `pokemon.ts` coinciden byte a byte con los reales del `.glb` (verificado con `gltf-transform` + `draco3d`; three.js sanitiza espacios a `_` al cargar el nodo).

La causa de que sea imperceptible: `targetSize` de Squirtle (`0.02165`) y Psyduck (`0.02035`) son ~100x más chicos que Gyarados (`3.52×2.43×4.00` world units medidos con `__getPokemonWorldBox`), producto de varias reducciones de tamaño pedidas explícitamente en esta sesión y la anterior (commit `3716abf`, más las de esta sesión). Un giro angular (radianes) de un hueso es independiente de la escala del cuerpo, pero el desplazamiento visible en pantalla es `longitud_segmento × sin(ángulo)` — con `longitud_segmento` reducida ~30-100x, la amplitud original (±0.1 a ±0.21 rad, calibrada en R4 de la spec original para un cuerpo más grande) resulta invisible a simple vista.

## Hipótesis descartadas
1. "Nombres de hueso no coinciden (mismatch espacio vs guion bajo)" — descartada: el nombre crudo del glTF trae espacio (`"024 Tail1_023"`, verificado en hex), pero three.js lo sanitiza a `_` al construir el `Object3D.name`, coincidiendo exactamente con la config de `pokemon.ts` (`024_Tail1_023`). Confirmado porque los 10 tests e2e ya pasaban sin tocar nada.
2. "Los huesos no rotan en absoluto (bug de ejecución)" — descartada: instrumentación vía `__getBoneRotation` (ya existente en `AquariumCanvas.tsx`) confirma variación de rotación en frames sucesivos, dentro del rango de amplitud declarado.

## Decisión del usuario
Ante la pregunta "restaurar tamaño visible vs. mantener tamaño actual", el usuario mantuvo el tamaño actual y pidió explícitamente **recalcular la amplitud del vaivén de huesos** para que sea perceptible sin tocar `targetSize`.

## Fix aplicado
- `src/data/pokemon.ts`: amplitudes de `boneSway` de Squirtle y Psyduck escaladas ~3.5-4x (dentro de lo que la geometría de la cola permite sin verse rota/clipeada), superando el tope original de la spec (±12° / 0.21 rad, R4 de `pokemon-tail-sway.md`) — cambio de regla de negocio explícitamente autorizado por el usuario para este caso de escala reducida.
- `tests/e2e/pokemon-tail-sway.spec.ts`: `maxAmplitude` actualizado a los nuevos topes por especie para que el test de acotamiento siga siendo representativo.

## Gyarados
No tiene esqueleto: su `.glb` (`public/models/pokemon/gyarados.glb`) solo contiene 5 nodos estáticos (`Object_2, Object_3, Object_4, Object_6, Object_10`), sin ningún hueso (`Bone`) ni `SkinnedMesh`. No es un bug — la spec original de `pokemon-tail-sway` ya excluía explícitamente a Gyarados por esta razón (R7). Sigue moviéndose solo por la curva de nado (`useRandomSwimming`), igual que los 12 Pokémon con fallback procedural. Animarlo requeriría re-riggear el modelo (agregar huesos), fuera del alcance de este fix puntual.

## Criterios de validación
- `npm run typecheck && npm run lint && npm run build` sin errores.
- `tests/e2e/pokemon-tail-sway.spec.ts` completo (10 tests, desktop+mobile) sigue en verde con los nuevos topes de amplitud.
- Inspección visual (Playwright headless, screenshot recortada sobre Squirtle/Psyduck en dos instantes) muestra desplazamiento de cola perceptible a simple vista.

## Regresión a vigilar
- Amplitudes muy grandes en huesos cercanos al cuerpo (`Tail1`) pueden causar clipping visual contra el caparazón/cuerpo si en el futuro se sube el `targetSize` de vuelta — revisar proporcionalidad si el tamaño cambia otra vez.
