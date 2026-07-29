# Bug: tunnel-glass-serpentine-clip

## Síntoma

Pokémon (y en menor medida decoración) atraviesan visualmente el vidrio del túnel/domo, como si fueran fantasmas. Reportado por el usuario durante el recorrido (`mode: 'tour'`), visible sobre todo cerca de las curvas del túnel.

Evidencia: instrumentación temporal (`window.__tunnelDebug`, removida al cerrar el bug) midiendo la distancia real de las 8 esquinas del bounding-box mundial de cada Pokémon (`__getPokemonWorldBox`) contra el eje del túnel (`closestAxisPoint` de `src/behaviors/tunnelPath.ts`). Antes del fix, 9 de 15 especies mostraban esquinas con distancia < `TUNNEL_CLEAR_RADIUS` (1.4) en la mayoría de las muestras — la malla realmente atraviesa la geometría del vidrio (`AquariumTunnel.tsx`), no es solo percepción.

## Causa raíz confirmada

`pushOutOfTunnel` / `pushOutOfTunnelXZ` (`src/behaviors/tunnelPath.ts`) hacían **una sola** extrusión radial desde el punto-eje más cercano (`closestAxisPoint`) antes de la corrección. `TUNNEL_CURVE` es una curva serpenteante (zigzaguea en Z entre control points como `(-2.8,·,2.8)` → `(-0.4,·,-2.4)` → `(2.2,·,2.6)`...): tras mover la posición radialmente lejos del tramo A del túnel, con frecuencia queda más cerca de un tramo B distinto de la misma curva (verificado con `scripts/probe-manual2.mjs`, ver `after.axis` cambiando de tramo tras un solo empuje). Consecuencia: la posición "corregida" seguía dentro de la cápsula de exclusión, solo que respecto a otro tramo — el Pokémon seguía renderizándose atravesando el vidrio.

Confirmado con datos reales: posición de Froakie en `(2.86, -1.75, 0.57)`, dist inicial a la curva = 0.565 (necesita ≥1.715). Una sola extrusión radial la lleva a dist=0.857 (sigue penetrando); iterando la misma extrusión converge geométricamente a dist≈1.71 recién en ~20 iteraciones (ver rastro completo en el historial de la sesión).

## Hipótesis descartadas

1. **El push nunca se ejecuta / está mal cableado** — descartada: instrumentación en vivo (`console.log` por frame) confirmó que `pushOutOfTunnelXZ` se llama cada frame y sí modifica `group.position`.
2. **El offset de centro del modelo (`centerOffset`) descalibra el margen en XZ** — descartada: todos los `centerOffset` de la data (`src/data/pokemon.ts`) sólo tienen componente Y; el pivote y el centro de malla coinciden en X/Z.
3. **El reclamp final a los bounds de patrulla (`b.minX/maxX/minZ/maxZ`) deshace el empuje** — parcialmente confirmada para los 3 Pokémon más grandes (Gyarados, Lapras, Blastoise): su `dynamicMargin` (basado en `targetSize`, hasta 4.07 para Gyarados) exige un despeje de túnel mayor al que cabe entre su lazo de patrulla y el vidrio cerca de los extremos del túnel. Se intentó relajar ese reclamp final (usar un margen fijo en vez del margen dinámico por tamaño) pero **regresionó** el test ya existente `pokemon-size-physics.spec.ts` (Blastoise y Mudkip terminaban fuera del tanque real, X hasta 7.72 con AQUARIUM_BOUNDS.x=7) — revertido. Ver "Regresión a vigilar".

## Fix aplicado

`src/behaviors/tunnelPath.ts`: `pushOutOfTunnel`, `pushOutOfTunnelXZ` y `pushBodyOutOfTunnel` ahora iteran la misma extrusión radial hasta `MAX_PUSH_ITERATIONS = 24` veces (o hasta que la distancia converge por encima del margen), en vez de una única pasada. Esto resuelve el problema de raíz (capsule-chain relaxation contra una curva que se pliega sobre sí misma) sin tocar el reclamp de paredes existente en `useRandomSwimming.ts` (que ya estaba validado por `pokemon-size-physics.spec.ts` y no se modificó).

No se tocó `useRandomSwimming.ts` ni ningún otro archivo de comportamiento — el fix quedó contenido enteramente en `tunnelPath.ts`.

## Criterios de validación

- `npm run typecheck && npm run lint && npm run build` — ✅.
- `npx playwright test` completo — ✅ (26 passed, 16 skipped — mismos skips preexistentes a esta sesión, no relacionados).
- Medición dirigida (script temporal, removido): de 15 especies, 12 quedan con distancia mínima de esquina ≥ 1.4 (fuera del vidrio) en el 100% de ~10 muestras cada una tras el fix (antes: 9/15 penetraban en la mayoría de las muestras).

## Regresión a vigilar

**Gyarados, Lapras y Blastoise** (los 3 Pokémon de mayor `targetSize`) siguen penetrando el vidrio del túnel en una fracción de las muestras (peor caso observado: Gyarados dist≈0.56, Blastoise dist≈0.38) — **no resuelto por este fix**. Causa: para un cuerpo tratado como esfera de radio `targetSize·√3/2` (hasta ~3.8 para Gyarados), el despeje de túnel exigido (≥5.2 unidades) es geométricamente inalcanzable cerca de los extremos del túnel sin salir del tanque real. La solución correcta (usar el ancho real del cuerpo, no su longitud, y/o activar el comportamiento ya escrito pero nunca cableado `src/hooks/useGyaradosBehavior.ts` — que sí usa `pushBodyOutOfTunnel` pensado para cuerpos largos vía sondas de cabeza/cola) requiere más superficie de prueba (máquina de estados con 6 estados, nunca ejercitada en la app real) de la que un fix acotado puede validar con confianza. Se dejó fuera de este bigfix; documentado para un follow-up dedicado.
