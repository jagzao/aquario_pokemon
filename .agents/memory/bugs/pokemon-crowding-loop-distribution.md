# Bug: pokemon-crowding-loop-distribution

## Síntoma

En modo "Seguir a Gyarados" se veían 5-6 cuerpos grandes amontonados en una
misma esquina del tanque en un mismo instante (capturas `audit-08/09` del spec
`aquarium-collision-naturalness.md`, ítem 1). No era solape de mallas (eso ya
lo cubre `pokemon-mutual-collision-passthrough.md`): era un problema de
**distribución** — demasiados centros de lazo de nado numéricamente cercanos.

## Causa raíz confirmada

`buildLoopCurve()` (`src/hooks/useRandomSwimming.ts`) calculaba el centro del
lazo de cada Pokémon desde su propio `initialPosition` clampeado a bounds,
sin ninguna coordinación entre especies. Medición offline (réplica exacta del
cálculo sobre `pokemon.ts`): **17 de 105 pares de centros quedaban a <3.2
unidades** (peor: mudkip↔froakie 1.28, greninja↔vaporeon 1.70). Medición en
vivo (distancia al vecino más cercano entre centros de AABB mundial, 15
muestras cada 2s contra preview): pares sistemáticamente a <0.5 (peor 0.05) y
muestras con 3+ especies apiñadas — los mismos pares que predijo el análisis
de centros (greninja↔vaporeon, manaphy↔oshawott, mudkip↔froakie).

Causa secundaria confirmada: `radiusX` sin cap global llegaba a ~4.6 con
bounds anchos (`halfX * 0.7`) — cada lazo cubría medio tanque, así que aún con
centros bien espaciados las elipses se cruzaban lejos de sus centros. En los
caminadores de arena (bounds Y colapsado: squirtle/psyduck/oshawott/froakie/
manaphy) el problema era máximo: comparten un único plano sin separación
vertical posible.

## Fix aplicado

`src/hooks/useRandomSwimming.ts`:

1. `computeSpacedCenters()`: espaciado determinístico greedy de centros,
   calculado UNA vez a nivel de módulo (`SPACED_CENTERS`), en orden de
   `pokemon.number`: empuja cada candidato lejos de los ya colocados hasta
   `MIN_CENTER_DISTANCE = 3.2`, con pre-clamp del `initialPosition` (+
   `Z_BAND_OFFSET`) al rango donde vivirá el centro y clamp a ese mismo rango
   DENTRO de cada iteración (mismo criterio que `separateFromOthers`: sin
   clamp interno, el push radial se gasta en ejes que el bounds igual
   revierte — hallazgo de la simulación offline: sin clamp interno, pares
   como goldeen↔tentacool quedaban clavados en 1.38 para cualquier
   MIN_CENTER_DISTANCE).
2. `buildLoopCurve()` usa `SPACED_CENTERS.get(id)` como centro, preservando
   el clamp de bounds propio (R1 del spec: `initialPosition` en `pokemon.ts`
   intacto).
3. Caps de radio de lazo: `MAX_LOOP_RADIUS_X = 2.2` general,
   `WALKER_MAX_LOOP_RADIUS_X = 1.4` para bounds con Y colapsado (<0.5 de
   rango). Los radios por seed (`2.2 + (seed%5)*0.8`) quedan como piso.

Post-fix en vivo: media global NN 2.19→2.40 (peor muestra 1.60→1.88), pares
<0.5 esporádicos (0-2 por corrida) en vez de sistemáticos, máximo 4 criaturas
a <3u de Gyarados (antes 5-6 sostenidos). La media global nunca fue la señal:
el valor esperado NN con 14 cuerpos al azar-uniforme en este tanque es ~2.1 y
ronda ese valor pre y post fix — la mejora real está en la cola de la
distribución.

## Criterios de validación

- `npm run typecheck && npm run lint && npm run build` — ✅.
- `tests/e2e/pokemon-distribution.spec.ts` nuevo (desktop + mobile) — ✅ dos
  corridas consecutivas verdes. Asserts de cola calibrados con medición real:
  máximo 2 especies con NN<1.0 simultáneas por muestra, máximo 4 pares-muestra
  con NN<0.5 por corrida.
- Captura `docs/evidence/collision-naturalness-item1-follow-gyarados-postfix.png`
  + proxy cuantitativo (conteo a <3u de Gyarados: 0-4, típico 0-2).

## Regresión a vigilar

- El espaciado es mejora estadística, no garantía dura (mismo espíritu que
  `separateFromOthers`) — cruces esporádicos entre dos lazos siguen siendo
  posibles y los absorbe la separación por frame.
- Caminadores con lazo más chico (1.4) recorren menos fondo; compensado con
  bob/waits/boneSway activos. Si se percibe "menos vivo", subir de a poco y
  re-correr `pokemon-distribution.spec.ts`.
- `MAX_LOOP_RADIUS_X = 2.2` reduce el rango de los nadadores grandes; si el
  tanque se siente vacío en bordes, ese es el primer parámetro a relajar.
