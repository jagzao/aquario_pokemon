# Bug: pokemon-decor-passthrough

## Síntoma

Pokémon atraviesan la decoración estática: captura de auditoría
(`audit-08/09-follow-gyarados`) con la cola de Gyarados metida dentro del
naufragio `wreck-main`.

## Causa raíz confirmada

`useRandomSwimming.ts` no conocía la decoración: la única exclusión geométrica
era el túnel (`pushOutOfTunnelXZ`/`pushBodyOutOfTunnel`) y las paredes (clamp a
bounds). `environmentAssets.ts` era solo data de render, sin campos de
colisión. Agravante descubierto al medir: el push del túnel empuja a los
Pokémon HACIA el naufragio — el wreck quedó a ~2.0 del eje del túnel tras su
propio push-out en `EnvironmentAssetModel`, y el corredor (radio 1.4+margen)
desemboca directo en su volumen.

Medición de caja mundial real (hook nuevo `__getDecorWorldBox`): wreck AABB
4.63×2.84×5.71 (¡alto: top y=-0.21!), chest 0.5×0.2×0.48. La posición real del
wreck (-3.89,-1.36) difiere de la del data (-4.2,-2.6) por ese push-out —
cualquier exclusión calculada desde el data crudo daba un centro equivocado.

## Fix aplicado

1. `src/data/environmentAssets.ts`: campo opcional `collisionRadius`
   (cilindro XZ) en `wreck-main` (2.9) y `chest-near-wreck` (0.5), calibrado
   contra el AABB medido. Corals/anémona/plantas sin radio a propósito (R2).
   Fix de paso: id duplicado `'coral-right-01'` en el bloque comentado de
   reefs → renombrado `'reef-right-03'`; reefs deshabilitados reciben
   collisionRadius para cuando se activen.
2. `src/hooks/useRandomSwimming.ts`:
   - `DECOR_EXCLUSIONS` a nivel de módulo, replicando el desplazamiento
     `pushOutOfTunnelXZ(pos, 0.6)` que `EnvironmentAssetModel` aplica al
     renderizar (sino el centro de zona queda mal).
   - `pushOutOfDecor(pos, pokemon, forward)` por frame: push radial XZ fuera
     de cada cilindro con margen anisotrópico (`effectiveRadius`: girth
     lateral para los cuerpos largos), mini-loop de 3 iteraciones (las zonas
     wreck/chest se solapan). **Conflicto túnel-decor resuelto**: si el
     destino radial invade el corredor del túnel, se desliza al punto de
     intersección de ambos círculos (sin esto, medido: oshawott a -0.54 del
     vidrio).
   - `computeSpacedCenters` (ítem 1) extendido: los centros de lazo también
     se excluyen del túnel y del decor (`pushCenterOutOfStaticVolumes`,
     alternando exclusión↔espaciado en 3 rondas), con rescate angular
     (`rescueTrappedCenter`) para centros atrapados — el caso borde que el
     spec anticipó: oshawott tenía su lazo ENTERO dentro de la zona del
     wreck (push radial oscilaba contra la pared sin escapar; medido -1.26
     de penetración de túnel). Los 3 cuerpos largos se saltan la exclusión
     de centro del túnel (su margen los exiliaría; sus sondas por frame
     ya manejan el corredor).
3. `src/components/aquarium/AquariumCanvas.tsx`: hook `__getDecorWorldBox(id)`
   para tests (mismo patrón que `__getPokemonWorldBox`).
4. `src/components/aquarium/EnvironmentAssetModel.tsx`: `name = asset.id` en
   el clon para que el lookup por nombre funcione.

## Criterios de validación

- `npm run typecheck && npm run lint && npm run build` — ✅.
- `tests/e2e/pokemon-decor-clearance.spec.ts` nuevo (desktop+mobile) — ✅:
  distancia XZ centro-a-centro ≥ collisionRadius - 0.6 en 6 muestras × 14
  especies × 2 decors.
- `pokemon-tunnel-clearance` (la regresión que este fix podía introducir) — ✅
  desktop+mobile tras el slide-de-intersección y la exclusión de centros.
- `pokemon-distribution`, `pokemon-collision-overlap`, `pokemon-size-physics`
  — ✅ sin regresiones.
- Proxy cuantitativo AC visual: 0/10 muestras con solape AABB
  Gyarados↔wreck, gap XZ mínimo 2.62u. Captura:
  `docs/evidence/collision-naturalness-item2-gyarados-wreck-postfix.png`.

## Regresión a vigilar

- Gyarados queda efectivamente excluido del cuadrante del wreck (su z-range
  colapsado pasa por el borde de la zona): nada de espacio entre wreck y
  pared oeste (0.8u) para un cuerpo de ese tamaño — correcto geométricamente,
  pero su lazo vive en la mitad este/centro.
- El slide-de-intersección usa el círculo del corredor alrededor del punto
  del eje más cercano al destino radial; en geometrías extremas (zona
  abrazando el corredor por ambos lados) el punto elegido puede seguir dentro
  del corredor — residual absorbido por la tolerancia documentada de
  `pokemon-tunnel-clearance.spec.ts`. No observado en la corrida actual.
- Si se agrega decor con collisionRadius cerca del corredor, re-correr
  `pokemon-tunnel-clearance` + `pokemon-decor-clearance` juntos: el par de
  restricciones es el punto caliente.
