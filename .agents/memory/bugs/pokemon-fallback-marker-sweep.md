# Bug: pokemon-fallback-marker-sweep

## Síntoma
Screenshot del usuario (npm run dev): barras rojas diagonales flotando en ángulos erráticos alrededor de varios Pokémon, y percepción de que "hay varios personajes por encima de la pecera". El usuario también reportó tamaños incorrectos (Psyduck gigante) en una vuelta anterior.

## Causa raíz confirmada
`DevFallbackMarker` (`src/components/pokemon/PokemonModel.tsx`) — un plano rojo de depuración visible solo en `import.meta.env.DEV` — se renderizaba como hijo del mismo `<group ref={groupRef} name={pokemon.id}>` que `useRandomSwimming` rota cada frame para encarar el rumbo de nado (`group.quaternion.slerp(...)`).

El marcador tenía offset local `[0, 1.3, 0]` y era un plano de `2.2 × 0.35`. Como la rotación del padre se aplica también al offset del hijo, cada giro de la criatura hacía que el marcador barriera un arco de hasta `1.3 + diagonal(2.2,0.35)/2 ≈ 2.4` unidades de radio alrededor del pivote — suficiente para atravesar visualmente paredes y piso, y coincidiendo en tamaño con las barras rojas diagonales de la captura.

Verificado con instrumentación temporal (`window.__getPokemonWorldBox`/`__getPokemonPartBoxes` expuestos desde `onCreated` del `<Canvas>`, consultados vía Playwright headless): el bounding box mundial de Toxapex saltaba de una extensión inferior de `~0.44` a `~1.7` en el mismo test, exactamente cuando el grupo padre pasaba por una rotación pronunciada — el salto coincidía con el offset+tamaño del marcador, no con la geometría real de la criatura.

## Hipótesis descartadas
1. "Cámara atascada cerca del terreno" — descartada: se expuso `window.__getCameraInfo()` y se confirmó que la cámara siempre estaba en la posición correcta (`(0, 1.2, 12)`, distancia ~12) en los momentos donde el encuadre se veía mal. El problema era el contenido, no la cámara.
2. "`<OrbitControls>` sin `makeDefault` peleando con `CameraRig`" — parcialmente real (bug genuino, corregido igual) pero no explicaba el síntoma reportado: tras agregar `makeDefault` el encuadre extraño persistió sin cambios.
3. "Fórmula de escala del fallback procedural sigue mal" — descartada tras medir en build de producción (`npm run preview`): 0 violaciones de contención en 12 muestras (~36s). El problema solo aparecía contra `npm run dev`.
4. "Tamaño real de la geometría del fallback (cápsula+cono) excede el margen calculado" — descartada al recalcular el punto más lejano al origen local del fallback (cono, `0.57×targetSize`), muy por debajo del margen de seguridad (`targetSize·√3/2 + 0.3`). La geometría de la criatura en sí siempre estuvo contenida.

## Fix aplicado
- `src/components/pokemon/PokemonModel.tsx`: `DevFallbackMarker` envuelto en `<Billboard>` de `@react-three/drei` (cancela la rotación heredada del padre) y offset/tamaño reducidos (`1.3→0.45`, `2.2×0.35→0.6×0.12`) para acotar también el radio de barrido residual que sí hereda de la posición del padre.
- `src/components/aquarium/AquariumScene.tsx`: `<OrbitControls makeDefault>` — bug real y separado (sin esto, `CameraRig` nunca deshabilita/sincroniza los OrbitControls durante sus transiciones), mantenido aunque no era la causa del síntoma reportado.

## Criterios de validación
- Test e2e existente `tests/e2e/pokemon-size-physics.spec.ts` (bounding box de los 15 Pokémon dentro de `AQUARIUM_BOUNDS` durante ~15s de nado) — pasa en desktop y mobile.
- Medición manual contra `npm run dev` (no solo `preview`): 0 violaciones en 6 muestras (~15s), vs. 30 violaciones antes del fix.
- Inspección visual (Playwright headless, screenshot): los marcadores rojos aparecen como etiquetas pequeñas, planas, siempre de frente a cámara — no como barras diagonales.

## Regresión a vigilar
- El marcador sigue siendo hijo del grupo rotante, así que su *posición* (no orientación) todavía se ve afectada por la rotación del padre a través del offset de 0.45u — si en el futuro se aumenta el tamaño de los Pokémon fallback muy por encima del rango actual, revisar si ese offset residual necesita reducirse más.
- `makeDefault` en OrbitControls cambia qué instancia queda registrada en `state.controls`; si en el futuro se agrega alguna otra lógica que dependa de controles de cámara, debe usar esta misma instancia (ya con `makeDefault`) en vez de crear una nueva.
