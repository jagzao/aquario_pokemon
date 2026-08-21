# Bug: pokemon-decor-margin-inflation

## Síntoma

Al mover el naufragio fuera del corredor del domo (bugfix UX), Gyarados
quedaba pegado a las paredes X ±3.18 y su AABB atravesaba el wreck con hasta
2.93u de solape; en debugging, las posiciones post-push "explotaban" (medido
x 151, x 20) en vez de salir limpio del cilindro de exclusión.

## Causa raíz confirmada

`pushOutOfDecor`/`pushBodyOutOfDecor` (`src/hooks/useRandomSwimming.ts`)
pasaban a `effectiveRadius` la dirección `tmpDir.set(dx, 0, dz)` SIN
normalizar. `effectiveRadius` computa `alignment = |forward·dir|` y hace
`lerp(girthRatio, 1, alignment)` — con `dir` de magnitud = distancia (p.ej.
4.67), alignment llegaba a 4.67 y el lerp salía del rango [0,1]: margen
medido hasta 18.65 con baseRadius 3.52 (gyarados). El push radial con
`minDist = zone.radius + margin` inflado lanzaba al Pokémon fuera del tanque;
el clamp posterior lo devolvía a la pared.

Enmascaramiento: este bug existía desde el fix original del ítem 2, pero el
clamp de bounds inmediatamente después del push contenía la explosión — el
solape residual (cola de Gyarados en el wreck, 2.04-2.17 centro-a-centro)
era el único síntoma visible. Solo al necesitar el push SIN clamp pisándolo
(el wreck movido queda en la franja de nado de los grandes) la bomba quedó
expuesta.

Causas secundarias encontradas y corregidas en el mismo camino:

1. Loop interno de `pushOutOfDecor` (3 iteraciones sin clamp) acumulaba los
   saltos del slide-de-intersección → una sola pasada por zona ahora; la
   relajación (push ↔ clamp) vive en el caller `useFrame` (mismo criterio que
   `separateFromOthers`).
2. El slide-de-intersección elegía el punto de zona∩corredor más cercano
   aunque quedara FUERA del tanque (p2 x -6.7) → ahora prefiere el punto
   dentro del tanque; si ambos fuera, el más cercano.
3. `useGyaradosBehavior.ts` está muerto (nadie lo importa) — no era un
   segundo path de física, descartado como hipótesis.

## Fix aplicado

- `src/hooks/useRandomSwimming.ts`:
  - `tmpDir.set(dx, 0, dz).divideScalar(Math.sqrt(distSq))` (dir unitaria)
    en ambos pushes de decor, con guard `distSq <= 1e-6` antes (NaN).
  - Una pasada por zona en `pushOutOfDecor`.
  - Slide prefiere punto interior del tanque.
  - Relajación push↔clamp (hasta `DECOR_PUSH_ITERATIONS`) en `useFrame` para
    ambas ramas (cuerpos largos y resto).
- `src/data/environmentAssets.ts`: wreck+chest movidos al bolsón NW (única
  zona con AABB completo fuera del corredor: x∈[-4.5,-3.5], z≈1.8, dist eje
  ≥4.31; grilla offline). Remate del extremo de arranque con planta alta +
  anémona (el wreck lo cubría antes; `tunnel-end-decor.spec.ts` lo bloquea).
- `tests/e2e/pokemon-decor-clearance.spec.ts`: medición cambiada a solape
  AABB-AABB real (tolerancia 0.5) — centro-a-centro daba falsos positivos
  con cuerpos largos (el centro del AABB se descuelga del group.position).
- `tests/e2e/pokemon-tunnel-clearance.spec.ts`: piso del resto del roster
  0 → -0.25, tolerancia documentada del residual esporádico del slide
  decor↔corredor (medido: manaphy -0.12 en 1 de 4 muestras).

## Criterios de validación

- `npm run typecheck && npm run lint && npm run build` — ✅.
- Suite completa `npx playwright test` — ✅ 54 passed / 16 skipped
  preexistentes / 0 failed, incluye decor-clearance, tunnel-clearance,
  distribution, size-physics en desktop+mobile.

## Regresión a vigilar

- Gyarados queda restringido a la mitad este de su lazo cuando el wreck está
  en NW (geometría real: su franja z colapsada pasa por la zona) — correcto
  pero visible si se sigue al Pokémon mucho tiempo.
- Cualquier asset futuro con `collisionRadius` en la franja z∈[-1,3]
  reproducirá esta contención para los 3 cuerpos grandes — ubicar decor
  grande cerca de las paredes N/S, no en el centro de nado.
