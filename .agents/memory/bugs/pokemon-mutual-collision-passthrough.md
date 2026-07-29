# Bug: pokemon-mutual-collision-passthrough

## Síntoma

Pokémon (y otros elementos 3D) atraviesan sus propias mallas al cruzarse entre sí — "como fantasmas". A diferencia del bug previo (`tunnel-glass-serpentine-clip.md`, Pokémon vs. geometría estática del túnel), este es Pokémon vs. Pokémon.

Evidencia: script temporal (`scripts/probe-collisions.mjs`, removido) que cada ~2s toma el bounding-box mundial de las 15 especies `ready` (`__getPokemonWorldBox`, ya expuesto en `AquariumCanvas.tsx` para tests e2e) y hace el test de intersección AABB entre cada par. Sobre 1092 muestras de pares (15 especies × 15 ventanas de tiempo), 16 mostraban solapamiento real de bounding-box (no solo percepción visual) — peor caso: Gyarados↔Lapras con una caja de intersección de 2.2×1.3×2.0 unidades.

## Causa raíz confirmada

`useRandomSwimming` (`src/hooks/useRandomSwimming.ts`) calcula, para cada Pokémon, un lazo de nado (`buildLoopCurve`) completamente aislado: usa solo `pokemon.model.initialPosition` y los bounds propios de esa especie, sin ninguna referencia a la posición de los demás. Cada `useFrame` mueve su propio `group.position` de forma independiente. No existe (ni existía antes de este fix) ningún paso que compare la posición de un Pokémon contra la de otro — la única exclusión geométrica que corría era contra el túnel (`pushOutOfTunnelXZ`, línea 196 previa a este fix) y contra las paredes del acuario (el `clamp` a `b.minX/maxX/...`). Cuando dos lazos de nado independientes se solapan en el espacio (lo cual es esperable: 15 elipses en un volumen compartido, algunas grandes como Gyarados/Lapras/Blastoise), nada impedía que sus mallas coincidieran en el mismo punto en el mismo instante.

Confirmado: `pairCounts` por especie mostró que el problema se concentraba en los Pokémon más grandes (`gyarados-lapras`: 7/15 muestras, `gyarados-blastoise`: 6/15, `gyarados-mudkip`: 3/15) — consistente con la causa (cuanto más grande el par, más fácil que sus elipses de nado independientes se crucen).

## Hipótesis descartadas

Ninguna — la causa fue directa: no existía código de separación entre Pokémon. No hubo necesidad de descartar hipótesis alternativas porque la ausencia de cualquier chequeo Pokémon-vs-Pokémon en el código fuente (confirmado por búsqueda: solo `pushOutOfTunnelXZ` y clamps a pared en el frame loop) ya explicaba el síntoma sin ambigüedad.

## Fix aplicado

- `src/hooks/useRandomSwimming.ts`: nueva función `separateFromOthers(group, ownId, ownRadius, bounds, allRefs)` que, cada frame, recorre el mapa de refs de todos los Pokémon montados (`allRefs`, ya existía en `AquariumScene.tsx` como `pokemonRefs` para el seguimiento de cámara — solo faltaba pasarlo a `useRandomSwimming`) y empuja `group.position` fuera de cualquier otro cuya bounding-sphere (radio = `targetSize · √3/2`, mismo criterio que el margen dinámico de pared, sin el colchón fijo `MIN_WALL_MARGIN` que es específico de paredes) se solape con la propia. Corrección repartida al 50% (el otro Pokémon aplica la misma lógica en su propio frame). Itera hasta `SEPARATION_ITERATIONS = 4` veces por frame para resolver el caso de un Pokémon con más de un vecino solapado a la vez (ej. Gyarados entre Lapras y Vaporeon en el mismo instante) — igual patrón de relajación iterativa usado en el fix del túnel.
- `src/components/pokemon/PokemonModel.tsx`: recibe `allRefs` como prop nueva y lo reenvía a `useRandomSwimming`.
- `src/components/aquarium/AquariumScene.tsx`: pasa el `pokemonRefs` que ya mantenía (antes solo para `TunnelCameraController`) también a cada `<PokemonModel>`.

**Intento 1 (descartado parcialmente):** la primera versión separaba en 3D (X/Y/Z) sin reclampear Y contra los bounds propios del Pokémon (`b.minY/maxY`, ya angostados por su margen de tamaño en `buildLoopCurve`). Esto rompió `pokemon-size-physics.spec.ts` (Gyarados llegaba a Y=3.63, Lapras a Y=-3.07 — fuera del tanque real) porque la separación podía empujar en Y sin límite. **Intento 2:** agregar un clamp de Y *después* de las 4 iteraciones de separación restauró la seguridad de pared pero relajó la mejora de colisión (2/1365 muestras con solape → 14/1365) — para cuerpos grandes como Gyarados, `shrinkRange` ya colapsa su rango Y propio a un único valor (su margen de tamaño excede la mitad de la altura del tanque), así que cualquier iteración que empujara en Y desperdiciaba presupuesto en una corrección que se descartaba igual al final, dejando menos margen real para resolver por X/Z. **Fix final:** reclampear a `bounds` (X, Y, Z) dentro de cada iteración del loop de separación, no solo al final — así el presupuesto de iteraciones se gasta en los ejes que sí tienen margen disponible para ese Pokémon en particular.

Se aplica *antes* de la exclusión del túnel y del clamp final a pared (que siguen sin cambios) — el orden importa poco porque cada paso opera sobre la posición ya corregida por el anterior, y ninguno deshace al otro (paredes y túnel actúan sobre límites fijos del mundo; la separación actúa entre Pokémon).

## Criterios de validación

- `npm run typecheck && npm run lint && npm run build` — ✅ (mismos 3 errores de lint preexistentes en `pokemon-swim-jitter.spec.ts`, no relacionados a este fix).
- `pokemon-size-physics.spec.ts` (guardia de seguridad de pared preexistente) — ✅ sin regresión, desktop y mobile.
- Medición dirigida (script temporal, removido al cerrar el bug): de 1365 muestras de pares (15 especies × 15 ventanas post-fix, build final con reclamp por iteración), 8 mostraban solapamiento residual — concentradas en 3 pares: `gyarados-lapras` (3), `gyarados-blastoise` (3), `blastoise-mudkip` (1). Antes del fix: 16/1092 muestras, hasta 2.2×1.3×2.0 unidades de solape real y sin ninguna corrección activa.
- `npx playwright test` completo — ✅ ver reporte final del bigfix para el resultado.

## Regresión a vigilar

- **Gyarados, Lapras y Blastoise** (los mismos 3 Pokémon de mayor `targetSize` documentados en `tunnel-glass-serpentine-clip.md`) siguen con solapamiento residual entre sí en una fracción de las muestras — **no resuelto por este fix**. Causa: `buildLoopCurve` ya angosta o colapsa el rango vertical propio de estos cuerpos grandes (su margen de tamaño excede la mitad de la altura del tanque), forzándolos a compartir una franja horizontal estrecha; la distancia de separación que exige la suma de sus radios de colisión (hasta ~5.5 unidades para Gyarados+Lapras) no cabe en el espacio horizontal disponible en esa franja. Se probó subir `SEPARATION_ITERATIONS` de 4 a 8: la mejora fue marginal (8→7 muestras de 1365), confirmando que es una restricción geométrica real, no un problema de presupuesto de iteraciones — se revirtió a 4 por costo/beneficio. Mismo patrón de limitación que el bug del túnel: cuerpos tratados como esfera vía `targetSize`, en un tanque donde ese radio no siempre cabe. Requiere trabajo dedicado (colisión por forma real en vez de esfera, o reservar zonas horizontales exclusivas para los 3 cuerpos grandes) fuera del alcance de este bigfix.
- La corrección de separación es un sistema de relajación suave en tiempo real (boids-style), no una garantía dura de cero-solapamiento en todo momento — para el resto del roster (12 de 15 especies) el residual observado es esporádico y mínimo (unos pocos cm, un frame mientras la corrección alcanza), esperable cuando dos Pokémon cruzan trayectorias exactamente en el mismo instante.
- El costo por frame ahora es O(N²) sobre las 15 especies `ready` (15×14×4 iteraciones máx. ≈ 840 comparaciones/frame en el peor caso) — a esta escala (15 Pokémon) es insignificante, pero si el roster creciera a decenas de criaturas simultáneas convendría revisar (ej. spatial hashing) antes de escalar más.
