# Spec: aquarium-collision-naturalness

## 1. Descripción general

Auditoría visual real (capturas Playwright contra `npm run dev`, no
suposiciones) hecha después de cerrar `aquarium-holographic-followup.md`.
Encontró 3 problemas nuevos, no documentados antes, todos con causa raíz
localizada en código:

1. **Amontonamiento de Pokémon** ("Seguir a Gyarados" mostró 5-6 cuerpos
   grandes apretados en una sola esquina del tanque en un mismo instante) —
   no es (solo) solape de mallas, es un problema de **distribución** de los
   centros de lazo de nado.
2. **Pokémon atraviesan decoración estática** (cola de Gyarados metida en el
   naufragio `wreck-main`) — confirmado en código: `useRandomSwimming.ts`
   nunca considera rocas/coral/naufragio/cofre, solo túnel y otros Pokémon.
3. **Vacío negro abrupto al final del recorrido en modo Explorar** — la
   cámara puede llegar hasta `TOUR_T_MAX` (0.97, casi el final real de
   `TUNNEL_CURVE`), y ahí el entorno se siente sin terminar: niebla igual al
   color de fondo (funde a negro puro en vez de a un gradiente de agua),
   decoración solo a nivel de piso y escasa cerca de ese extremo, nada llena
   la columna de agua media/alta.

Capturas de evidencia de esta auditoría (agregarlas a `docs/evidence/` al
cerrar cada ítem, mismo criterio que `tunnel-holographic-desktop.png` etc.):
`audit-06-mid-lookaround.png` (Pokémon nadando bien orientados, para
contraste), `audit-08-follow-gyarados-2.png` y `-09` (el amontonamiento +
clipping contra el naufragio, la evidencia más clara), `audit-04/05`
(el vacío al final del túnel). No quedaron guardadas en el repo — quien
retome esto debe re-capturarlas (instrucciones exactas en cada sección).

## 2. Actores

- **Visitante en modo Explorar**: puede llegar a cualquier `t` entre
  `TOUR_T_MIN` y `TOUR_T_MAX` — a diferencia del tour guiado, no hay
  garantía de que el entorno esté "terminado" en todo ese rango.
- **`useRandomSwimming.ts`**: dueño de toda la física de nado por Pokémon —
  hoy solo conoce el túnel (`tunnelPath.ts`) y a los demás Pokémon
  (`allRefs`). No conoce la decoración estática.
- **`src/data/environmentAssets.ts`**: catálogo de props estáticos
  (naufragio, cofre, coral, anémona, plantas, reef) — hoy es solo data de
  render, sin ningún campo de colisión.
- **`.agents/memory/bugs/pokemon-mutual-collision-passthrough.md`**: el
  bug ya documentado de solape de mallas — **este spec NO lo reabre**, ataca
  un problema relacionado pero distinto (distribución, no solape).

## 3. Ítem 1 — Amontonamiento: los Pokémon convergen en la misma zona

### Diagnóstico ya hecho

`buildLoopCurve()` (`useRandomSwimming.ts`) calcula el centro del lazo de
cada Pokémon a partir de su propio `pokemon.model.initialPosition`
(clampeado a bounds) — **sin ninguna coordinación entre especies**. Mirando
los 14 `initialPosition` en `pokemon.ts`, están numéricamente repartidos por
el tanque (X entre -6.3 y 6.3, Z entre -3.8 y 3.9), así que el problema no es
"todos arrancan en el mismo punto" — es más sutil: combinado con
`pushOutOfTunnelXZ`/`pushBodyOutOfTunnel` (que empuja a TODOS los Pokémon
fuera del corredor del túnel, un volumen grande que atraviesa el centro del
tanque en diagonal) y con `separateFromOthers` (que solo actúa cuando ya hay
solape real), es plausible que varios lazos terminen orbitando en las mismas
franjas "libres" cerca del túnel sin que nada los empuje a distribuirse de
forma pareja por el resto del volumen.

### Diagnóstico adicional necesario (hacer ANTES de tocar código)

1. Script Playwright temporal (mismo patrón que
   `pokemon-collision-overlap.spec.ts`): muestrear `__getPokemonWorldBox` de
   las 14 especies cada ~1s durante ~30s, calcular para cada muestra la
   distancia al vecino más cercano de cada Pokémon, y graficar/loggear la
   distribución. Si el promedio de "distancia al vecino más cercano" es
   consistentemente bajo (mucho menor que lo esperable repartiendo 14
   cuerpos en un tanque de `AQUARIUM_BOUNDS = {x:7, y:3.2, z:4.5}`), confirma
   el problema cuantitativamente, no solo por una captura.
2. Loggear también, por especie, el `center` que calcula `buildLoopCurve()`
   (agregar un `console.log` temporal o exponerlo vía hook) para ver si
   varias especies terminan con centros de lazo numéricamente cercanos entre
   sí pese a tener `initialPosition` distintos (que confirmaría que el
   push-out del túnel los está agrupando).

### Fix recomendado

**Opción elegida: espaciado determinístico de centros, calculado una sola
vez a nivel de módulo — no una fuerza continua nueva en el frame loop**
(mismo criterio de costo/beneficio que ya se usó para el fix de colisión de
cuerpos grandes: preferir una corrección barata y acotada sobre un sistema
de fuerzas nuevo).

En `useRandomSwimming.ts` (o un nuevo `src/behaviors/spacing.ts` si se
prefiere separar la responsabilidad):

```ts
// Se computa UNA vez a nivel de módulo (no por Pokémon, no por frame):
// ajusta los centros de lazo de las 14 especies para que ninguna quede a
// menos de MIN_CENTER_DISTANCE de otra, preservando lo más posible su
// initialPosition original (algoritmo greedy: procesa en orden de
// `pokemon.number`, empuja cada centro nuevo lejos de los ya colocados).
const MIN_CENTER_DISTANCE = 3.2 // ajustar según AQUARIUM_BOUNDS y radiusX típico

function computeSpacedCenters(list: PokemonData[]): Map<string, THREE.Vector3> {
  const placed: { id: string; pos: THREE.Vector3 }[] = []
  const result = new Map<string, THREE.Vector3>()
  for (const p of [...list].sort((a, b) => a.number - b.number)) {
    const raw = new THREE.Vector3(...p.model.initialPosition)
    let candidate = raw.clone()
    // Empuja el candidato lejos de cualquier centro ya colocado que esté
    // más cerca que MIN_CENTER_DISTANCE — iterativo, mismo patrón que
    // separateFromOthers pero UNA sola vez, no por frame.
    for (let iter = 0; iter < 8; iter++) {
      let moved = false
      for (const { pos } of placed) {
        const d = candidate.distanceTo(pos)
        if (d > 0.001 && d < MIN_CENTER_DISTANCE) {
          const push = candidate.clone().sub(pos).normalize().multiplyScalar(MIN_CENTER_DISTANCE - d)
          candidate.add(push)
          moved = true
        }
      }
      if (!moved) break
    }
    placed.push({ id: p.id, pos: candidate })
    result.set(p.id, candidate)
  }
  return result
}

const SPACED_CENTERS = computeSpacedCenters(POKEMON_LIST) // módulo, una vez
```

En `buildLoopCurve()`, reemplazar el cálculo actual de `center` (basado
directo en `ip = pokemon.model.initialPosition`) por
`SPACED_CENTERS.get(pokemon.id) ?? new THREE.Vector3(...ip)`, manteniendo
igual todo el resto (el clamp a `[minX+halfX*0.25, ...]` sigue aplicando
sobre el resultado espaciado, para que nunca se salga de los bounds
propios). **Ojo**: para las especies "caminadoras" (Squirtle, Psyduck,
Oshawott, Froakie, Manaphy — las que tienen `movement.bounds` angosto en Y
porque van por la arena), el espaciado debe respetar que su rango de
movimiento es mucho más chico que el de los nadadores — no forzar un centro
espaciado que quede fuera de SU bounds angosto; aplicar el clamp de bounds
propio DESPUÉS del espaciado (como ya está descrito arriba) resuelve esto
solo si `MIN_CENTER_DISTANCE` no es descabellado comparado con el tamaño de
esos bounds — verificarlo con el diagnóstico del punto anterior antes de
fijar el valor final.

### Test / hardening

Nuevo `tests/e2e/pokemon-distribution.spec.ts`: muestrea
`__getPokemonWorldBox` de las 14 especies varias veces a lo largo de ~20s,
calcula la distancia al vecino más cercano de cada Pokémon en cada muestra,
y falla si el promedio general cae por debajo de un umbral mínimo razonable
(calibrar con datos reales del diagnóstico — no adivinar, mismo criterio ya
aplicado en toda esta sesión). Complementa a `pokemon-collision-overlap`
(que mide solape real) sin duplicarlo — este mide "qué tan apretados" están
aunque no lleguen a solaparse.

## 4. Ítem 2 — Pokémon atraviesan la decoración estática

### Diagnóstico ya hecho

Confirmado por grep: `useRandomSwimming.ts` no importa ni referencia
`environmentAssets.ts` en ningún lado. Los 9 props definidos ahí
(`wreck-main`, `chest-near-wreck`, `anemone-01`, `coral-small-01`,
`coral-right-01` ×2 — **ojo, hay un `id` duplicado, `'coral-right-01'`
aparece 2 veces en el archivo, línea 67 y 138 — corregirlo de paso, es un
bug de datos aparte, no crítico pero rompe cualquier lookup por id**,
`coral-small-02`, `plant-foreground-left`, `plant-foreground-right`,
`reef-right-main`, `reef-right-back`) no tienen ningún campo de colisión ni
participan en ningún push-out. La captura `audit-08/09-follow-gyarados`
muestra la cola de Gyarados directamente sobre el naufragio (`wreck-main`,
posición `[-4.2, -2.55, -2.6]`).

### Fix recomendado

1. **`src/data/environmentAssets.ts`**: agregar campo opcional
   `collisionRadius?: number` al tipo `EnvironmentAsset`, y asignarlo solo a
   los props grandes/altos donde el clipping se nota (candidatos, por
   volumen aproximado del modelo × `scale`): `wreck-main`, `chest-near-wreck`,
   `reef-right-main`, `reef-right-back`. Dejar sin `collisionRadius` (u
   omitido = sin exclusión) a los props chicos/planos donde un Pokémon
   pasando cerca no se nota (coral chico, anémona, plantas) — no vale la
   pena la complejidad ahí. Corregir el `id` duplicado de paso.
2. **`useRandomSwimming.ts`**: nueva función `pushOutOfDecor(pos, margin)`,
   mismo patrón exacto que `pushOutOfTunnelXZ` pero iterando sobre una lista
   de esferas de exclusión estáticas en vez de una curva:

   ```ts
   const DECOR_EXCLUSIONS = ENVIRONMENT_ASSETS
     .filter((a) => a.collisionRadius)
     .map((a) => ({ pos: new THREE.Vector3(...a.position), radius: a.collisionRadius! }))

   function pushOutOfDecor(pos: THREE.Vector3, margin: number): void {
     for (const zone of DECOR_EXCLUSIONS) {
       const dist = pos.distanceTo(zone.pos)
       const minDist = zone.radius + margin
       if (dist > 0.001 && dist < minDist) {
         pos.add(pos.clone().sub(zone.pos).normalize().multiplyScalar(minDist - dist))
       }
     }
   }
   ```

   Llamarla en el mismo punto del `useFrame` donde ya se llama
   `pushOutOfTunnelXZ`/`pushBodyOutOfTunnel` (después de la separación entre
   Pokémon, antes del reclamp final a bounds) — reclampear a `b` después,
   igual que los otros pasos.
3. **Presupuesto de iteraciones**: a diferencia del túnel (una curva
   continua que puede "encerrar" una posición desde varios tramos a la vez,
   de ahí las hasta 24 iteraciones), acá son unas pocas esferas estáticas
   fijas — un solo paso por zona alcanza, no hace falta iterar como en
   `pushOutOfTunnel`. Verificar igual con el test de abajo que no queden
   casos residuales (un Pokémon empujado de una zona hacia otra) — si pasa,
   sí hace falta un mini-loop de 2-3 iteraciones sobre el conjunto completo
   de zonas, mismo criterio que `separateFromOthers`.

### Test / hardening

Nuevo `tests/e2e/pokemon-decor-clearance.spec.ts`: necesita un hook nuevo en
`AquariumCanvas.tsx` (`__getDecorWorldBox(id)`, mismo patrón que
`__getPokemonWorldBox` pero buscando por el `id` del asset — para esto los
componentes que renderizan `ENVIRONMENT_ASSETS` deben nombrar sus grupos con
`name={asset.id}`, revisar `EnvironmentModels.tsx`/`EnvironmentAssetModel.tsx`
si no lo hacen ya). Con eso: para cada Pokémon `ready` y cada decor con
`collisionRadius` definido, medir distancia centro-a-centro (o AABB vs AABB,
más preciso) en varias muestras a lo largo de ~15s, assert que se mantiene
`>= collisionRadius` con margen.

## 5. Ítem 3 — Vacío negro al final del recorrido en modo Explorar

### Diagnóstico ya hecho (parcial — no se aisló la causa dominante, ver plan)

Capturado navegando en Explorar hasta `t≈TOUR_T_MAX` (0.97) y mirando
alrededor con drag: el entorno se vuelve casi negro total, con un plano de
agua/piso ondulando como única referencia visual. Candidatos identificados,
**ninguno confirmado como LA causa dominante todavía**:

- `TUNNEL_CURVE` termina en `(5.8, TUNNEL_FLOOR_Y, 2.95)` — más allá de ese
  punto no hay geometría de túnel (vidrio/piso/costillas) en absoluto, así
  que a `t` cercano a 1 la cámara mira hacia una zona sin ninguna malla de
  túnel.
- La niebla (`AquariumScene.tsx`, `<fog attach="fog" args={['#062334', 6,
  26]} />`) funde a un color casi idéntico al fondo (`#01050b`) — a
  cualquier distancia media/larga, todo se ve negro/casi-negro, no un
  gradiente de "agua profunda" reconocible.
- La decoración de `environmentAssets.ts` más cercana al extremo del túnel
  es `plant-foreground-right` en `[5.3, -2.58, 2.2]` (~0.9 unidades del
  punto final) — existe, pero es un solo prop chico a nivel de piso; nada
  llena la columna de agua media/alta que sí es visible al mirar
  alrededor/arriba con drag.
- Partículas (`BubbleParticles`, `SuspendedParticles`, `UnderwaterLightRays`)
  puede que no tengan suficiente densidad/alcance en esa zona específica del
  tanque para leerse como "ambiente", aunque técnicamente estén activas en
  toda la escena.

### Plan de diagnóstico adicional (hacer esto ANTES de elegir un fix)

1. Capturar una grilla sistemática: en `t` = 0.85, 0.90, 0.93, 0.95, 0.97
   (`TOUR_T_MAX`), con la cámara mirando en 4 direcciones (frente, arriba,
   izquierda, derecha vía drag), Playwright screenshot cada combinación
   (20 capturas). Esto aísla en qué `t` exacto empieza a sentirse vacío y
   desde qué ángulo — hoy solo se probó el extremo con un solo drag.
2. Con `window.__aquariumScene`, en la posición de cámara de cada captura,
   contar cuántos objetos de la escena caen dentro de, digamos, un radio de
   8 unidades (`scene.children` + traverse, filtrando por distancia) — un
   número bajo confirma cuantitativamente "no hay nada cerca acá", no solo
   a simple vista.

### Fixes candidatos (elegir según lo que confirme el diagnóstico — no
aplicar los 4 a ciegas)

1. **Si el problema es la niebla fundiendo a negro sin gradiente**: cambiar
   el fog a un degradé más generoso o agregar una segunda niebla/gradiente
   de "profundidad" con un tono azul más vivo en vez de fundir directo al
   `--background-deep`. Cambio de una línea en `AquariumScene.tsx`, bajo
   riesgo.
2. **Si el problema es la falta de geometría más allá del final del
   túnel**: extender levemente `TUNNEL_CURVE` (agregar un punto de control
   más allá de `(5.8, ..., 2.95)`) o, más barato, agregar un "cap" visual en
   ambos extremos del túnel — un domo/arco de cierre o una pared de coral
   holográfico — para que el recorrido termine en un remate diseñado en vez
   de en el borde crudo de la geometría. Tocar `AquariumTunnel.tsx` (nueva
   malla de cierre) y posiblemente `tunnelPath.ts` si se extiende la curva
   (**ojo**: extender la curva mueve `TOUR_T_MAX`/`TUNNEL_LENGTH` y puede
   afectar timing del tour guiado — medir con cuidado, no es un cambio
   aislado).
3. **Si el problema es falta de decoración/partículas cerca del extremo**:
   agregar 2-3 props de `environmentAssets.ts` posicionados cerca de
   `TUNNEL_CURVE.getPointAt(TOUR_T_MAX)` (calcular el punto real, no
   asumir que es igual al último control point) y/o subir la densidad de
   `SuspendedParticles`/`BubbleParticles` específicamente en esa región
   (si esos componentes soportan distribución no uniforme — revisar antes
   de asumir que sí).
4. **Fix más barato y de bajo riesgo, aplicable en paralelo a cualquiera de
   los anteriores**: acotar el rango real alcanzable en modo Explorar
   (`TOUR_T_MAX` efectivo para `mode==='explore'` en
   `TunnelCameraController.tsx`) a un valor un poco menor que el usado hoy
   para tour guiado — por ejemplo 0.90 en vez de 0.97 — si el diagnóstico
   muestra que el vacío empieza recién muy cerca del extremo real. Esto NO
   resuelve el problema de fondo (el entorno sigue sin estar terminado ahí),
   pero evita que el usuario lo vea mientras se decide si vale la pena
   invertir en 1-3.

### Test / hardening

No es un problema fácil de capturar con un assert numérico simple. Umbral
sugerido si se toma el fix 3 (decoración cerca del extremo): test de datos
puro (no e2e) que verifique que existe al menos un `EnvironmentAsset` a
menos de N unidades de `TUNNEL_CURVE.getPointAt(TOUR_T_MIN)` y de
`TUNNEL_CURVE.getPointAt(TOUR_T_MAX)` — mismo espíritu que el test de
`rotationOffset` (bloquea una propiedad de los datos, no física en vivo).
Si se toma el fix 1/2, verificación visual (capturas) es más apropiada que
un assert automático — no forzar un test numérico donde no aporta señal
real.

## 6. Reglas de negocio

- **R1**: el fix del Ítem 1 (espaciado) no debe alterar el `initialPosition`
  original en `pokemon.ts` — el espaciado se calcula aparte
  (`SPACED_CENTERS`), dejando la data fuente intacta para no perder el
  criterio de diseño original de cada spawn.
- **R2**: el Ítem 2 solo aplica `collisionRadius` a props donde el clipping
  es visualmente relevante (grandes/altos) — no instrumentar cada coral
  chico, es trabajo sin beneficio visible.
- **R3**: el Ítem 3 se resuelve con el fix que confirme el diagnóstico
  adicional, no a ciegas — si el diagnóstico no logra aislar una causa
  dominante clara, aplicar el fix 4 (acotar rango) como mitigación mínima y
  documentar el resto como limitación conocida, mismo criterio ya usado para
  el clipping de vidrio de los 3 cuerpos grandes.
- **R4**: cualquier causa raíz confirmada en el camino se documenta en
  `.agents/memory/bugs/` siguiendo el formato estándar del proyecto.

## 7. Criterios de aceptación

1. Ítem 1: `pokemon-distribution.spec.ts` nuevo, en verde, con umbral basado
   en medición real (no adivinado); revisión visual (captura "Seguir a
   Gyarados" u otro cuerpo grande) confirma que ya no se ven 5+ criaturas
   amontonadas en la misma esquina en un mismo instante.
2. Ítem 2: `pokemon-decor-clearance.spec.ts` nuevo, en verde; captura de
   Gyarados cerca del naufragio confirma que ya no atraviesa la malla.
3. Ítem 3: según qué fix se aplicó — o bien capturas de la grilla sistemática
   (paso 1 del diagnóstico) repetidas post-fix mostrando el extremo del
   túnel ya no se ve vacío, o bien el rango de Explorar quedó acotado y
   documentado como mitigación (no solución de fondo).
4. `npm run typecheck && npm run lint && npm run build && npx playwright test`
   pasan sin regresiones sobre TODA la suite existente (incluye los tests de
   `aquarium-holographic-followup.md` ya cerrados).
5. Working tree limpio, commits lógicos separados por ítem (mismo estilo
   Conventional Commits ya usado: `fix(pokemon): espaciado de lazos de nado`,
   `fix(pokemon): exclusión contra decoración estática`, `feat(tunnel): ...`
   según qué fix se elija para el ítem 3).

## 8. Casos borde

- Ítem 1: si `MIN_CENTER_DISTANCE` resulta demasiado grande para que las 14
  especies quepan sin violar sus propios `bounds` angostos (caminadoras),
  el algoritmo greedy puede no converger a una solución "linda" — en ese
  caso bajar `MIN_CENTER_DISTANCE` en vez de forzarlo, y aceptar que el
  espaciado es una mejora estadística, no una garantía dura (mismo espíritu
  que `separateFromOthers`, que tampoco es garantía dura de cero-solape).
- Ítem 2: si un Pokémon caminador (bounds de piso angosto) tiene su franja
  de movimiento completa dentro del radio de exclusión de un decor grande
  (ej. el naufragio ocupa toda su zona de paseo), el push-out puede dejarlo
  sin margen real para moverse — revisar caso por caso si `pushOutOfDecor`
  dejaría a alguna especie "atrapada" contra su propio bounds antes de
  activarlo en producción.
- Ítem 3: si el diagnóstico adicional muestra que el vacío es multi-causa
  (varios factores contribuyendo, ninguno dominante), aplicar varios fixes
  chicos en combinación es válido — no hace falta elegir uno solo.

## 9. Impacto 3D/rendimiento

- Ítem 1: el espaciado se calcula UNA vez a nivel de módulo, no por frame —
  costo nulo en runtime.
- Ítem 2: `pushOutOfDecor` corre por frame por Pokémon contra ~4 zonas
  (solo los props grandes) — costo despreciable, mismo orden de magnitud
  que `pushOutOfTunnelXZ` sin su parte iterativa.
- Ítem 3: depende del fix elegido — agregar 2-3 props de decoración es
  costo bajo (siempre que reutilicen geometría/material ya cacheados, mismo
  criterio que el resto del entorno); extender la niebla o acotar el rango
  de Explorar tienen costo nulo; agregar geometría de "cap" al túnel es una
  malla más, costo similar a los ribs existentes.
