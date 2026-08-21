# Bug: tunnel-end-void

## Síntoma

En modo Explorar, al llegar al final del recorrido (`t` ≈ `TOUR_T_MAX` = 0.97)
y mirar alrededor con drag, el entorno se veía casi negro total ("vacío sin
terminar") — solo el piso ondulando como referencia (capturas pre-fix en
`docs/evidence/audit-item3/`, grilla t×dirección).

## Causa raíz confirmada

Diagnóstico sistemático (grilla t = 0.85..0.97 × 4 direcciones de mirada,
20 capturas + luminancia media por captura + conteo de meshes a <8u de cámara):

1. **Causa dominante**: mirar "al frente" desde el extremo atraviesa el vidrio
   este/norte del tanque hacia background puro (`#01050b`) — el gradiente
   submarino (`UnderwaterBackdrop`) solo existía en -Z. Luminancia "front"
   27-37 con 30-46% de píxeles casi negros; "right" (única dirección con
   contenido detrás del vidrio) 88-101.
2. **Agravante niebla**: fog `#062334` (casi negro tras ACES tone mapping)
   fundía la media distancia a negro en vez de a un azul de agua.
3. **No era falta de geometría**: 42 grupos de meshes a <8u de la cámara en el
   extremo — el vacío era visual (oscuridad tras el vidrio), no de contenido.
   Nota de diagnóstico: todos los `t` ≥ 0.93 clampean a 0.970 (`TOUR_T_MAX`) —
   el "final" es un único estado de cámara, no un rango.

## Fix aplicado (combo multi-causa, válido según casos borde del spec)

1. `UnderwaterBackdrop.tsx`: +2 quads del mismo gradiente ya cacheado (geo/
   material compartidos) en este y norte (+2 draw calls, material basic).
2. `AquariumScene.tsx`: fog `#062334` → `#0e4a70`; +`pointLight` cian
   `#35c4e8` en la esquina final `[6.2, 0.4, 2.4]`.
3. `WaterSurface.tsx`: `emissiveIntensity` 0.4 → 0.65 (la vista "up" es la
   superficie a ~5u, fuera del rango de niebla — su emisivo era lo visible).
4. `environmentAssets.ts`: +3 assets de remate junto al final de la curva
   (2 plantas altas escala 0.52/0.44 que llenan la columna media + anémona),
   reusando GLBs ya cacheados. Verificado por `__getDecorWorldBox` que sus
   AABB quedan dentro del tanque tras el push-out del corredor.

Post-fix (misma grilla, misma t): "front" 42.3 (0% píxeles <8), "up" 69.2
(6%), "left" 58.8 (3%).

## Criterios de validación

- `npm run typecheck && npm run lint && npm run build` — ✅.
- `tests/e2e/tunnel-end-decor.spec.ts` nuevo (test de datos puro, como pide el
  spec para el fix 3): al menos un asset a ≤2.5u de `TUNNEL_CURVE.getPointAt`
  de ambos extremos (`TOUR_T_MIN` cubierto por el wreck a ~1u) — ✅.
- Grilla de capturas pre/post en `docs/evidence/audit-item3/`
  (incluye `postfix-t-end-{front,up,left}.png`).
- `perf-budget.spec.ts`: umbral desktop tour 200 → 215 recalibrado por
  medición (+5 draw calls de los quads/assets nuevos), resto de la suite
  completa sin regresiones (53 passed + 16 skipped preexistentes).

## Regresión a vigilar

- Los quads este/norte del backdrop usan `fog: false` (material basic
  compartido con el plano -Z original): a full-screen en Explorar no
  participan de la niebla — correcto (son "cielo submarino"), pero si algún
  día se ve un corte entre gradiente y niebla a media distancia, revisar el
  color del fog vs la parada `mid` del gradiente.
- Las plantas de remate no tienen `collisionRadius` (R2 del spec: plantas
  excluidas a propósito); un Pokémon puede atravesarlas — aceptado, mismo
  criterio que las plantas del foreground original.
