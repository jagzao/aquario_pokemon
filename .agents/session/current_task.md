# Spec: pokemon-honest-availability

## 1. Descripción general

Fase 1 de un rediseño más grande pedido por el usuario (túnel, IA por especie, gestor de población, PWA, arte — todo eso queda para specs posteriores). Esta fase resuelve tres problemas concretos y urgentes detectados en la app actual:

1. El contador principal siempre muestra "15/15" aunque solo 4 de los 15 Pokémon tienen un modelo 3D real cargado (Squirtle, Psyduck, Gyarados, Lapras); los otros 11 usan un fallback procedural genérico (cápsula azul) que hoy se cuenta como si fuera un Pokémon terminado.
2. Squirtle y Psyduck tienen un `targetSize` tan chico (~0.02, ~100x más pequeño que Gyarados) que a la distancia de cámara por defecto miden ~2-3px en pantalla — imposible clickearlos con precisión.
3. Falta verificar formalmente que el marcador de debug (`DevFallbackMarker`, barras rojas) esté ausente en producción real (`npm run preview`), no solo en desarrollo.

## 2. Actores

- **Visitante de la pecera**: ve un contador honesto y puede clickear cualquier criatura con modelo real.
- **`PokemonAvailability`** (tipo nuevo): `'ready' | 'placeholder' | 'missing' | 'broken'`, derivado por especie según si su GLB cargó sin caer al `ErrorBoundary`.
- **Contador principal** (header, hoy fijo en "15/15").
- **Roster / menú "Criaturas"**: sigue listando los 15 nombres, pero distingue disponibles de "Próximamente".

## 3. Flujos principales

1. Al cargar cada Pokémon, se clasifica: si el GLB real carga sin disparar `ErrorBoundary` → `ready`; si cae al fallback procedural → `placeholder`.
2. El contador principal muestra `N/15 disponibles`, donde N = cantidad en estado `ready` (hoy: 4).
3. El roster lista los 15 nombres; los no-`ready` se marcan "Próximamente" y **no** renderizan ningún modelo 3D en la pecera (ni el real fallido ni la cápsula fallback) — solo quedan como entrada de roster.
4. Squirtle y Psyduck reciben un `targetSize` mínimo que garantiza un footprint clickeable (~≥20px) a la distancia de cámara idle por defecto, en desktop y mobile.
5. Se agrega un test e2e contra `npm run preview` (build de producción real) que confirma que `DevFallbackMarker` no está presente en el DOM/escena.

## 4. Reglas de negocio

- **R1 — Definición de "ready"**: el GLB cargó sin disparar `ErrorBoundary`. No se audita contenido semántico (textura correcta, escala fina, orientación) — eso se resuelve modelo por modelo en trabajo futuro, no en esta fase.
- **R2 — El contador cuenta solo `ready`**: `placeholder` nunca incrementa el contador, aunque técnicamente "algo" se renderice hoy.
- **R3 — `ready` no depende de animación**: Gyarados y Lapras (sin esqueleto, sin `boneSway`) cuentan como `ready` igual que Squirtle/Psyduck (con esqueleto).
- **R4 — No-`ready` invisibles en la pecera**: los Pokémon en estado `placeholder`/`missing`/`broken` no se renderizan (ni modelo real ni cápsula procedural) dentro del `<Canvas>`; solo aparecen en el roster/menú marcados "Próximamente".
- **R5 — Debug solo fuera de producción**: `DevFallbackMarker` debe estar ausente en `npm run preview`; seguir visible en `npm run dev` es correcto y esperado (ya gateado por `import.meta.env.DEV`, esta fase solo agrega el test que lo confirma, no cambia el gating existente salvo que el test lo desmienta).
- **R6 — Tamaño mínimo clickeable**: el `targetSize` de cualquier Pokémon rigged pequeño (hoy Squirtle/Psyduck) se sube al mínimo necesario para superar el umbral de footprint clickeable — no se restaura a un valor histórico "bonito", se calcula/ajusta según el criterio de aceptación 3.

## 5. Criterios de aceptación

1. Test e2e: el contador coincide exactamente con el número de Pokémon en estado `ready` (hoy: 4 — Squirtle, Psyduck, Gyarados, Lapras).
2. Test e2e: los 11 Pokémon no-`ready` aparecen en el roster/menú marcados "Próximamente" y no tienen ningún objeto 3D presente en la escena (`scene.getObjectByName(id)` debe devolver `null` o un grupo sin geometría renderizable).
3. Test e2e: un click real de Playwright (coordenadas de pantalla calculadas desde `__getPokemonWorldBox`, no vía menú) sobre Squirtle y sobre Psyduck dispara la selección correctamente, en el proyecto `desktop` y en el proyecto `mobile`.
4. Test e2e contra `npm run preview`: cero elementos de debug (`DevFallbackMarker` o cualquier plano rojo semitransparente) presentes en la escena tras 5s de espera.
5. `npm run typecheck && npm run lint && npm run build && npm run test:e2e` pasan sin regresiones sobre la suite existente (incl. `pokemon-size-physics.spec.ts`, `pokemon-tail-sway.spec.ts`, `pokemon-swim-jitter.spec.ts`).

## 6. Casos borde

- Si en algún momento futuro 0 modelos son `ready` (todos fallan), el contador muestra "0/15 disponibles" sin crashear ni dividir por cero.
- Si se agrega/arregla un modelo (ej. Magikarp una vez resuelto su bind pose, ver `.agents/memory/bugs/magikarp-skin-bind-broken.md`), se reclasifica a `ready` automáticamente la próxima vez que cargue, sin tocar el código del contador ni del roster.
- El umbral de footprint clickeable se valida en viewport mobile también (FOV/tamaño de pantalla distintos al desktop) — el `targetSize` mínimo debe cubrir ambos casos con el mismo valor de dato (no hay dos `targetSize` por breakpoint).
- Un Pokémon que empieza `ready` pero cuyo GLB se corrompe en un deploy posterior (ej. archivo vacío) debe caer a `broken`/`placeholder` y dejar de contar, sin requerir cambio de código — la clasificación es dinámica en cada carga, no un flag estático hardcodeado.

## 7. Impacto 3D/rendimiento

- Ocultar los 11 Pokémon no-`ready` (R4) **reduce** el costo de escena actual (menos `ProceduralPokemonFallback` renderizados simultáneamente) — no hay presupuesto nuevo que cubrir, es una simplificación.
- Subir el `targetSize` de Squirtle/Psyduck no agrega geometría ni draw calls nuevos, solo cambia el factor de escala ya existente en `normalizeGltfModel` — impacto de rendimiento nulo.
- El test de debug-en-producción corre contra `npm run preview` (ya parte del flujo de CI/validación existente vía Playwright), sin infraestructura nueva.
