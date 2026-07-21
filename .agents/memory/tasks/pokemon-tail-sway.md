# Spec: pokemon-tail-sway

## 1. Descripción general

Squirtle y Psyduck cargan un GLB con esqueleto completo (47 y 61 huesos respectivamente) pero sin ningún clip de animación grabado — hoy nadan como un cuerpo rígido que solo se traslada por la curva de nado (`useRandomSwimming`), sin ningún movimiento interno. Esta spec agrega un vaivén procedural de cola (por fórmula, vía `useFrame`, sin clips importados) para que se lean como criaturas vivas nadando, no como un modelo estático deslizándose.

La solución se construye como un hook genérico y reutilizable (no hardcodeado a estas 2 especies), para que cualquier GLB rigged que se agregue en el futuro pueda sumarse solo declarando su configuración de huesos.

## 2. Actores

- **Visitante de la pecera**: ve a Squirtle y Psyduck con la cola moviéndose mientras nadan, en vez de un cuerpo rígido trasladándose.
- **`useBoneSway` (hook nuevo, `src/hooks/`)**: dado un `THREE.Group` con un `SkinnedMesh` interno y una config de huesos, aplica una rotación sinusoidal por hueso cada frame.
- **`PokemonModel` / `NormalizedPokemonModel`**: pasa la config de huesos de cada especie (si tiene) al nuevo hook.
- **`pokemon.ts`**: cada `PokemonData` gana un campo opcional `boneSway` con la config de huesos a animar (ausente para especies sin esqueleto, como Gyarados, o sin config declarada aún).

## 3. Flujos principales

1. Al montar `NormalizedPokemonModel` para una especie con `boneSway` configurado, el hook busca los huesos declarados por nombre dentro del `SkinnedMesh.skeleton` **una sola vez** (no cada frame) y cachea las referencias.
2. Si algún hueso declarado no se encuentra (nombre no coincide con el GLB real), ese hueso específico se omite silenciosamente — el resto de la animación sigue funcionando, no se lanza excepción ni se rompe el render.
3. Cada frame, por cada hueso encontrado, se aplica una rotación `Math.sin(time * frecuencia + fase_por_segmento) * amplitud` sobre el eje configurado, encadenando una fase creciente por segmento (índice 0, 1, 2...) para que la cola ondule como un látigo suave en vez de moverse toda junta.
4. `frecuencia` se deriva de `pokemon.movement.speed` (nada más rápido → cola oscila más rápido) y del mismo `speedFactor` (0.35x cuando `selected`) que ya usa `useRandomSwimming` — se pasa como parámetro al hook, no se recalcula por separado.
5. El `rotation.z` de bamboleo de cuerpo completo que ya aplica `useRandomSwimming` al `group` exterior no cambia — el vaivén de cola es una rotación adicional aplicada a los huesos internos del esqueleto, en un espacio de transformación distinto (local al hueso, no al group exterior).

## 4. Reglas de negocio

- **R1 — Alcance de huesos**: en esta primera versión solo se anima la cadena de huesos de **cola** (`Tail1→Tail2→Tail3` en Squirtle, `Tail1→Tail2` en Psyduck). Brazos, piernas, cabeza y mandíbula quedan estáticos.
- **R2 — Procedural, no clips**: la animación es 100% fórmula (seno) vía `useFrame`, coherente con que ningún GLB (actual o en `modelos3d/`) trae `animations` grabadas.
- **R3 — Acoplado a la velocidad de nado**: la frecuencia de oscilación de cola es proporcional a `pokemon.movement.speed * speedFactor` (mismo `speedFactor` que ya reduce la velocidad corporal cuando el Pokémon está `selected`), para que la cola no seleccionada al 0.35x visualmente "coincida" con el cuerpo casi detenido.
- **R4 — Amplitud acotada**: cada segmento de cola rota como máximo ±12° (0.21 rad) respecto a su pose de reposo — suficiente para leerse como aleteo natural sin verse como un látigo exagerado.
- **R5 — Fase progresiva por segmento**: el segmento más cercano al cuerpo se mueve con una fase distinta (retrasada) respecto al segmento de la punta, para simular la propagación de una onda a lo largo de la cola (no todos los segmentos rotan en fase exacta).
- **R6 — Reutilizable por config, no hardcodeado**: `useBoneSway` recibe una lista de `{ boneName, axis, amplitude, phaseOffset }` desde `pokemon.ts` (campo `boneSway`), no tiene ningún `if (pokemon.id === 'squirtle')` embebido en el hook.
- **R7 — Degradación silenciosa**: si `pokemon.boneSway` no está definido (caso por defecto, incl. Gyarados y todos los fallback procedurales), el hook no se invoca — cero costo. Si está definido pero el `SkinnedMesh` no expone esos huesos (nombre no coincide), se omiten sin romper el render de los demás huesos ni de la app.
- **R8 — No reemplaza el bamboleo existente**: el `rotation.z` de cuerpo completo en `useRandomSwimming` sigue aplicándose exactamente igual; el vaivén de cola es aditivo, en un objeto distinto (hueso, no group exterior).

## 5. Criterios de aceptación

1. Con Squirtle o Psyduck nadando (no seleccionados), los huesos `Tail1/Tail2(/Tail3)` cambian de rotación a lo largo del tiempo (verificable leyendo `bone.rotation[axis]` en frames sucesivos vía un hook de test expuesto en `window`, similar a `__getPokemonWorldBox`).
2. La rotación de cada hueso de cola nunca excede ±0.21 rad (±12°) respecto a su rotación de reposo original.
3. Gyarados y los 12 Pokémon con fallback procedural (sin `SkinnedMesh`) no lanzan ningún error de consola por la ausencia de `boneSway` o de esqueleto.
4. Si se declara un `boneSway` con un nombre de hueso que no existe en el GLB (caso simulado en test), la app no crashea y el resto de los huesos declarados sigue animando con normalidad.
5. Cuando `selected=true` (Pokémon enfocado por cámara), la frecuencia de oscilación de cola es visiblemente menor que cuando no está seleccionado (proporcional al mismo `speedFactor` 0.35x).
6. `npm run typecheck`, `npm run lint`, `npm run build` y `npm run test:e2e` (suite completa, incl. `pokemon-size-physics.spec.ts`) pasan sin regresiones.

## 6. Casos borde

- Pokémon con `boneSway` configurado pero cuyo `SkinnedMesh` tarda en cargar (Suspense) — el hook debe esperar a que el mesh esté montado antes de intentar buscar huesos (no debe ejecutarse contra `null`).
- Cambio de especie en caliente (HMR en dev) — el cacheo de referencias de huesos debe invalidarse si el `SkinnedMesh` cambia (nueva carga de GLB), no debe quedar apuntando a huesos de un mesh anterior ya desmontado.
- `movement.speed` muy bajo (Pokémon casi detenido esperando su próximo tramo de curva) — la cola no debe quedar completamente congelada; se define un piso mínimo de frecuencia para que siga habiendo un ligero movimiento incluso en pausa.
- Especies futuras con esqueleto pero SIN cadena de huesos "Tail" (ej. si se agrega un Magikarp real sin cola articulada) — simplemente no declaran `boneSway`, sin necesidad de cambios en el hook.

## 7. Impacto 3D/rendimiento

- Costo por frame: un `Math.sin` + `bone.rotation.set/setFromAxisAngle` por hueso configurado (máx. 3 huesos por especie, solo 2 especies hoy) — despreciable, muy por debajo del costo ya existente de `useRandomSwimming` por los 15 Pokémon.
- Sin geometría, materiales ni draw calls nuevos — reutiliza el `SkinnedMesh` que el GLB ya trae.
- Sin impacto en mobile: no depende de `quality.dpr` ni de sombras/postprocesado; es puramente CPU-side (rotación de huesos), ya cubierto por el presupuesto de `useFrame` existente.
