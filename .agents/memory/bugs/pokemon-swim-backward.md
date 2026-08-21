# Bug: pokemon-swim-backward

## Síntoma

Varias especies del roster `ready` nadan "de cola": su cara/hocico apunta en
sentido opuesto a la dirección de avance real, así que el usuario las ve nadando
hacia atrás. Se detectó durante el seguimiento visual post-rediseño holográfico.

Especies afectadas: 12 de 14 `ready` (todas excepto `tentacool` y `tentacruel`,
que ya apuntaban correctamente).

## Causa raíz confirmada

`rotationOffset` en `src/data/pokemon.ts` no contemplaba que los modelos GLB
originales estaban orientados con la cara hacia -Z (o hacia +X con signo
incorrecto), mientras que `movementRotation` en `useRandomSwimming` interpreta la
tangente de la curva como forward +Z. El desfase angular de ~180° es constante,
no un lag de `slerp`: se confirmó con un trail de depuración DEV-only (esferas
rosadas que marcan la trayectoria reciente) — la dirección del trail vs. la cara
es obvia a simple vista, mientras que mediciones automáticas por velocidad daban
falsos positivos por el lag legítimo del giro.

La sesión anterior ya había demostrado que las métricas numéricas (dot product
forward·velocidad sobre grupo/malla, filtro de tramos rectos) no son confiables
acá debido al desfase angular natural entre la tangente instantánea de la curva y
la orientación real del grupo causado por `slerp`. Por eso este fix se aplicó
solo tras verificación visual real de capturas con trail.

## Hipótesis descartadas

- "Solo Gyarados/Lapras/Blastoise tienen el problema por su tamaño": descartado.
  El trail mostró que incluso modelos pequeños como Froakie o Vaporeon nadaban
  de cola con el mismo patrón de 180°.
- "Basta con sumar `Math.PI` en Y a todos los que tienen `rotationOffset: [0,0,0]`":
  parcialmente correcta, pero Squirtle/Psyduck/Gyarados tenían un offset lateral
  (±Math.PI/2) que también estaba invertido; hubo que girar 180° respecto a ese
  offset, no sobre cero.
- "El problema es el `forwardAxis` configurado": descartado. Todos los modelos
  usan forwardAxis='z' y la tangente se aplica correctamente; el error está en
  el offset de orientación inicial, no en el eje.

## Fix aplicado

- `src/data/pokemon.ts`: ajuste de `rotationOffset` por especie tras revisar
  capturas con trail:
  - `squirtle`: `[0, Math.PI / 2, 0]` → `[0, -Math.PI / 2, 0]`
  - `psyduck`: `[0, -Math.PI / 2, 0]` → `[0, Math.PI / 2, 0]`
  - `gyarados`: `[0, -Math.PI / 2, 0]` → `[0, Math.PI / 2, 0]`
  - `lapras`, `greninja`, `blastoise`, `vaporeon`, `mudkip`, `oshawott`,
    `froakie`, `goldeen`, `tentacool`, `tentacruel`, `manaphy`:
    `[0, 0, 0]` → `[0, Math.PI, 0]`
- `src/hooks/useTrail.ts`: trail DEV-only añadido y usado desde
  `PokemonModel.tsx`; se mantiene porque es útil para futuras verificaciones,
  con costo cero en producción (`import.meta.env.DEV`).
- `tests/e2e/pokemon-orientation.spec.ts`: test de regresión de datos que bloquea
  los valores calibrados a mano.

## Criterios de validación

- Capturas de orientación revisadas para las 14 especies `ready`: trail rosado
  queda detrás de la cara/hocico en todas post-fix.
- `npm run typecheck && npm run lint` pasan.
- `npx playwright test tests/e2e/pokemon-orientation.spec.ts` en verde.

## Regresión a vigilar

- Si se reemplaza un GLB por otro asset con orientación distinta, el offset
  correspondiente en `pokemon.ts` debe recalibrarse visualmente; el test de
  regresión lo detectará.
- `tentacool` y `tentacruel` inicialmente parecían correctos, pero tras ajustar
  el resto se verificó que también requerían `[0, Math.PI, 0]` para mantener la
  campana/rostro hacia adelante consistentemente.
