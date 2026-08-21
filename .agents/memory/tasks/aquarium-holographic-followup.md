# Spec: aquarium-holographic-followup

## 1. Descripción general

Continuación directa de la sesión que rediseñó el HUD 2D y la escena 3D al estilo
"HUD Holográfico" (cian `#22d3ee` monocromo, paneles con esquinas cortadas,
scanline, bandas de escaneo en el túnel, grid emissivo en el piso) y arregló 4 bugs
de producto reportados por el usuario. Ver commits de esa sesión y
`.agents/memory/bugs/` para el historial completo. Quedaron 6 puntos abiertos,
verificados por el propio agente que hizo el trabajo (no son suposiciones) — esta
spec los cierra uno por uno, en orden de prioridad.

Estado ya shippeado en esta rama (`tour`), sin commitear todavía:
- Fix de teclado (`TunnelCameraController.tsx`), fix de letrero invertido
  (`TunnelFloorSign.tsx`), colisión anisotrópica para Gyarados/Lapras/Blastoise
  (`useRandomSwimming.ts`), gating de sombras + tier LOW parcial
  (`PokemonModel.tsx`, `useResponsiveQuality.ts`), rediseño 3D completo
  (`AquariumScene.tsx`, `AquariumTunnel.tsx`, `TunnelHotspots.tsx`, partículas/agua),
  y 3 tests e2e nuevos (`pokemon-collision-overlap`, `pokemon-tunnel-clearance`,
  `tunnel-explore-keyboard`) — los 3 en verde, desktop y mobile.

## 2. Actores

- **Visitante**: la app debe sentirse terminada, fluida y coherente en el estilo
  holográfico tanto en desktop como en mobile.
- **Suite e2e** (`tests/e2e/`, Playwright contra `npm run preview`): guardián de
  regresión para cada punto cerrado en esta spec.
- **`.agents/memory/bugs/`**: cualquier hallazgo nuevo con causa raíz confirmada
  se documenta ahí siguiendo el formato existente (Síntoma / Causa raíz confirmada
  / Hipótesis descartadas / Fix aplicado / Criterios de validación / Regresión a
  vigilar) — no lo saltees, es la memoria institucional de este proyecto.

## 3. Ítems pendientes (en orden de prioridad)

### 3.1 — Nado en reversa (sin resolver, requiere verificación visual)

**Contexto ya investigado — no repetir el trabajo:** se midió con 3 metodologías
numéricas distintas (dot product forward·velocidad sobre el grupo nombrado, sobre
la malla real, con filtro de tramos rectos) y las 3 fallan: el lag de
`group.quaternion.slerp(...)` en `useRandomSwimming.ts` (proporcional a
`1/turnSpeed`, agravado en lazos de curvatura alta) genera un desfase angular
grande y *legítimo* entre la tangente instantánea de la curva y la orientación
real del grupo — se validó contra Squirtle (con `rotationOffset` ya calibrado a
mano en una sesión anterior, asumido correcto) y dio el mismo tipo de "error"
aparente que las especies sospechosas. **Ninguna medición automática por
velocidad es confiable acá.** No se aplicó ningún cambio a `pokemon.ts` en la
sesión anterior — se probó y se revirtió.

**Plan recomendado:**
1. Agregar un trail de depuración temporal (solo `import.meta.env.DEV`, mismo
   patrón que `DevFallbackMarker` en `PokemonModel.tsx`): 8-10 esferas pequeñas
   que marcan las últimas ~1.5s de `group.position` por Pokémon (buffer circular
   simple, sin física nueva).
2. Con `npm run dev` + un script Playwright temporal (ver
   `.agents/memory/bugs/pokemon-mutual-collision-passthrough.md` para el patrón
   de scripts descartables en `scripts/`), capturar una screenshot por especie en
   modo "Seguir" (`TourControls` → Seguir → nombre) tras ~3s, con el trail visible.
3. **Revisar las capturas con un agente/humano que pueda VER la imagen** (Read
   sobre el PNG) — la dirección del trail vs. hacia dónde apunta la cara/hocico es
   obvia a simple vista, a diferencia de cualquier métrica numérica intentada.
4. Para cada especie confirmada "de cola", corregir su `rotationOffset` en
   `src/data/pokemon.ts` (sumar `Math.PI` al eje Y es el caso más común, pero
   verificar — no asumir; ya se vio en la sesión anterior que blastoise NO
   respondía a un simple flip de 180°, así que puede hacer falta ±90° u otro eje).
5. Borrar el trail de depuración y el script temporal al cerrar.
6. Documentar el hallazgo en `.agents/memory/bugs/pokemon-swim-backward.md`
   siguiendo el formato estándar (ver ejemplos en esa carpeta).

**Test/hardening (no dinámico — la medición en runtime ya se probó inviable):**
Un test de **regresión de datos**, no de física: bloquea los valores de
`rotationOffset` una vez calibrados a mano, para que un cambio futuro en
`pokemon.ts` no los pise sin querer.

```ts
// tests/unit/pokemon-orientation.spec.ts (o vitest si se agrega; si no hay
// runner de unit tests en el repo todavía, un test e2e que solo lee el módulo
// vía page.evaluate también sirve, sin necesidad de levantar el Canvas)
test('rotationOffset calibrado a mano no se pisa sin querer', () => {
  const byId = Object.fromEntries(POKEMON_LIST.map(p => [p.id, p.model.rotationOffset]))
  expect(byId.squirtle).toEqual([0, Math.PI / 2, 0])
  expect(byId.psyduck).toEqual([0, -Math.PI / 2, 0])
  // + una línea por cada especie que se corrija en el paso 4 de arriba
})
```

### 3.2 — Performance: falta medir el resultado real

Los cambios de la sesión anterior (sombras condicionadas por `targetSize`/
`isMobile` en `PokemonModel.tsx`, tier `isLowEnd` en `useResponsiveQuality.ts`)
nunca se midieron con datos reales de frame-time — solo se verificó que
compilan y no rompen tests existentes.

**Plan:**
1. Exponer un hook de test liviano en `AquariumCanvas.tsx` (mismo patrón que los
   6 hooks `__*` ya existentes): un contador de frames + `performance.now()`
   dentro de un `useFrame` de nivel de escena (o en `onCreated`, con
   `state.gl.info.render.calls` como bonus para contar draw calls), acumulando un
   FPS promedio de los últimos ~3s vía `window.__getFrameStats()`.
2. Nuevo test `tests/e2e/perf-budget.spec.ts`: navega, espera a que cargue,
   muestrea `__getFrameStats()` ~8s en modo tour y ~8s en modo explorar, en
   `desktop` y `mobile`. Umbral generoso (para no ser flaky en CI): desktop
   ≥40fps, mobile ≥22fps — más laxo que los targets de la spec original
   (`aquarium-tunnel.md`, sección 7: 50-60 desktop / ≥30 mobile) a propósito,
   porque este test corre en un runner compartido, no hardware dedicado; el
   objetivo es atrapar una regresión grande (ej. alguien reactiva sombras sin
   querer), no certificar el target de UX.
3. Si el mobile no llega al umbral con los efectos nuevos del túnel (rim glow +
   scan bands + grid), ver ítem 3.3 antes de bajar el umbral del test.

### 3.3 — Gatear los efectos 3D nuevos por `isMobile`

`AquariumTunnel.tsx` agregó 3 mallas extra sobre TODA la geometría del túnel
(rim glow, banda de escaneo con `CanvasTexture` animada, grid emissivo en el
piso) sin condicionarlas por `isMobile` — justo cuando el resto de la Fase de
performance fue a recortar costo ahí. Son materiales baratos individualmente
(`MeshBasicMaterial`, sin lighting), pero son 2 draw calls adicionales de
geometría completa del túnel con blending aditivo, más una textura animada por
frame — vale la pena confirmarlo con datos (ítem 3.2) antes de decidir cómo
recortar, no a ciegas.

**Plan (si 3.2 confirma que hace falta):**
- Nombrar las 3 mallas nuevas (`rimMesh.name = 'tunnel-rim-glow'`,
  `scanMesh.name = 'tunnel-scan-band'`, y el mesh del piso ya es único) para
  poder testearlas.
- En `AquariumTunnel.tsx`: envolver el rim glow y la banda de escaneo en
  `{!isMobile && (...)}`; el grid del piso es barato (una sola textura estática,
  sin animación) — mantenerlo en ambos, o bajarle `emissiveIntensity` en mobile
  si hace falta.
- Test: `scene.getObjectByName('tunnel-scan-band')` debe ser `null` en el
  proyecto `mobile` y no-`null` en `desktop` (un assert simple en un test e2e
  nuevo o agregado a uno existente).

### 3.4 — Verificación visual en mobile + letrero de piso

El rediseño 3D solo se confirmó con capturas en desktop (1280×800). Nunca se
vio en viewport mobile (390×844, el que usa la suite e2e), y el fix del letrero
de piso (`TunnelFloorSign.tsx`, `rotation={[-Math.PI/2, 0, yaw + Math.PI]}`)
nunca se re-confirmó con una captura propia — se aplicó por el mismo
razonamiento geométrico que diagnosticó el bug, sin volver a mirarlo aislado.

**Plan:**
1. Script Playwright temporal: cargar la app en viewport mobile, esperar a
   `t≈0.86` del tour (o hacer seek manual si existe un hook, si no, esperar el
   tiempo real) y capturar el letrero de piso.
2. Capturar 2-3 vistas del túnel en mobile (bandas de escaneo, hotspot con
   anillo ámbar, panel de detalle) — mismo criterio que las capturas de
   `docs/evidence/` ya existentes en el repo.
3. Si algo se ve mal (contraste, texto invertido persiste, efectos demasiado
   sutiles/intensos en mobile), corregir antes de cerrar este ítem.
4. Guardar las capturas finales en `docs/evidence/` con nombres descriptivos
   (`tunnel-holographic-desktop.png`, `tunnel-holographic-mobile.png`,
   `tunnel-floor-sign-fixed.png`) — sigue la convención ya usada en ese
   directorio (ver `docs/evidence/tunnel-*.png` existentes).

### 3.5 — Recorrido manual completo (humano o agente con browser real)

Los tests e2e cubren piezas sueltas; nadie "jugó" el flujo entero todavía.
Checklist para ejecutar de punta a punta (anotar cualquier fricción, no solo
bugs duros):

1. Carga inicial → tour arranca solo, sin pantalla de bienvenida.
2. Clic en "Explorar" → **sin tocar nada más** → W/A/S/D y flechas mueven la
   cámara de inmediato (regresión directa del bug de teclado).
3. Recorrer todo el túnel solo con teclado hasta el final; el letrero de piso se
   lee bien al pasar cerca del final.
4. Volver a "Tour", dejar que termine solo; pantalla de cierre aparece.
5. "Reiniciar"; el tour vuelve a arrancar desde el principio.
6. Seleccionar cada una de las 14 especies `ready` desde el dock (scroll si hace
   falta): panel de detalle abre, tabs Información/Estadísticas funcionan, cada
   criatura nada "de frente" (no de cola) a simple vista.
7. Tocar el vidrio (clic/tap) → ondulación visual + burbujas.
8. Abrir un hotspot (botón "Puntos") → tarjeta educativa, cierre con Esc y con
   tap fuera.
9. "Alimentar" → partículas de comida, cooldown ~10s respetado.
10. "Seguir" a Squirtle/Psyduck/Gyarados → cámara sale del túnel, sigue a la
    criatura; "Volver al túnel" siempre visible y funcional.
11. Diálogo de créditos (ícono info) → contenido legible, cierra bien.
12. Repetir 1-3 en viewport mobile (390×844) con el joystick virtual.
13. `prefers-reduced-motion` activado: tour sin oscilaciones bruscas, bandas de
    escaneo/scanline no animan (ya gateado en el código de esta sesión — solo
    confirmar visualmente).

### 3.6 — Commitear el trabajo

Todo el trabajo de la sesión anterior (fixes + rediseño 3D + tests) sigue sin
commitear. Antes o después de cerrar los ítems de arriba (a criterio del que
retome esto), armar commits lógicos separados — el estilo del repo ya usa
Conventional Commits con scope (`fix(pokemon): ...`, `feat(tour): ...`, ver
`git log --oneline`). Sugerencia de agrupación:
1. `fix(tunnel): teclado sin respuesta en modo explorar + letrero invertido`
2. `fix(pokemon): colisión anisotrópica para cuerpos grandes`
3. `perf(pokemon): sombras condicionadas + tier de calidad LOW`
4. `feat(tunnel): rediseño 3D estilo HUD holográfico`
5. `test(e2e): colisión, clearance del túnel y teclado en modo explorar`

No pushear sin confirmación explícita del usuario (regla general del asistente,
no específica de este repo).

## 4. Reglas de negocio

- **R1**: ningún fix de `rotationOffset` (ítem 3.1) se aplica sin verificación
  visual real (screenshot revisado, no medición numérica) — la sesión anterior
  ya demostró que la medición por velocidad da falsos positivos incluso en
  especies correctas.
- **R2**: los umbrales de tests nuevos (perf, colisión, clearance) se calibran
  contra mediciones reales tomadas en este mismo entorno de test, nunca a
  ciegas — si un test falla con el umbral propuesto acá, medir de nuevo y
  ajustar con el mismo criterio que ya se usó para `pokemon-collision-overlap`
  y `pokemon-tunnel-clearance` (ver esos archivos como ejemplo de "medir,
  documentar el número real, y recién ahí fijar el umbral").
- **R3**: cualquier bug con causa raíz confirmada en el camino se documenta en
  `.agents/memory/bugs/` — no se resuelve "en silencio" sin dejar rastro para
  la próxima sesión.
- **R4**: los efectos visuales nuevos del túnel (rim glow, scan bands, grid)
  no se eliminan sin antes medir su costo real (ítem 3.2) — no optimizar a
  ciegas lo que ya se ve bien.

## 5. Criterios de aceptación

1. Ítem 3.1: cada especie del roster `ready` nada con el hocico/cara hacia su
   dirección de avance, confirmado visualmente (captura revisada); test de
   regresión de datos sobre `rotationOffset` agregado y en verde.
2. Ítem 3.2: `perf-budget.spec.ts` nuevo, en verde en desktop y mobile, con
   umbrales basados en medición real (no adivinados).
3. Ítem 3.3: si se gatearon los efectos por mobile, test que lo confirma en
   verde; si la medición de 3.2 mostró que no hacía falta, documentarlo así
   (no gatear sin motivo).
4. Ítem 3.4: capturas nuevas en `docs/evidence/` confirmando el rediseño en
   mobile y el letrero de piso corregido.
5. Ítem 3.5: checklist completo ejecutado una vez, sin bloqueadores duros
   (fricciones menores están OK, documentarlas).
6. Ítem 3.6: working tree limpio, commits lógicos creados (sin push).
7. `npm run typecheck && npm run lint && npm run build && npx playwright test`
   pasan sin regresiones sobre TODA la suite (la existente + los 3 tests de la
   sesión anterior + los nuevos de esta spec).

## 6. Casos borde

- Si el ítem 3.1 no logra aislar con confianza qué especies están mal (p. ej.
  todas se ven "casi bien" y la duda persiste), no forzar un fix — dejarlo
  documentado como limitación conocida (mismo criterio ya usado para el
  clipping de vidrio de Gyarados/Lapras/Blastoise) en vez de adivinar.
- Si `perf-budget.spec.ts` (3.2) resulta flaky en CI por compartir el runner
  con otros tests pesados, subir el umbral de tolerancia o correrlo aislado
  (`--workers=1`, ya es el default de este repo) antes de borrarlo — el test
  vale más que la comodidad de que siempre pase.
- Si gatear los efectos por mobile (3.3) los deja demasiado planos ahí,
  considerar una versión intermedia (solo el grid, sin rim/scan) en vez de
  todo-o-nada.

## 7. Impacto 3D/rendimiento

- El hook de FPS (3.2) es solo lectura, sin costo relevante (un contador +
  `performance.now()` por frame, mismo orden de magnitud que los hooks de test
  ya existentes en `AquariumCanvas.tsx`).
- Gatear efectos por mobile (3.3) solo puede REDUCIR costo, nunca aumentarlo.
- El trail de depuración de 3.1 es `DEV`-only (mismo gating que
  `DevFallbackMarker`), cero costo en producción, y se borra al cerrar el ítem.

## 8. Recomendaciones adicionales (fuera de alcance de esta spec — para specs futuras)

No bloquean nada de lo de arriba; son mejoras genuinas que se notaron durante
la investigación de esta sesión y vale la pena que alguien las evalúe:

1. **`src/hooks/useGyaradosBehavior.ts` es código muerto** (máquina de estados
   de 6 estados, nunca importado, arquitectura incompatible con el sistema de
   `allRefs` actual — confirmado en la sesión anterior). Decidir entre
   cablearlo de verdad (trabajo grande, sin tests, alto riesgo) o borrarlo — no
   dejarlo indefinidamente como ambigüedad para el próximo que lo lea.
2. **Magikarp sigue sin modelo** (`.agents/memory/bugs/magikarp-skin-bind-broken.md`
   — bind pose roto en el archivo fuente, no en el pipeline de este repo). Si
   se consigue un asset alternativo (otro origen CC en Sketchfab, o reexportado
   desde Blender con transforms aplicados), es la única forma de resolverlo;
   si no, considerar sacar la entrada de `pokemon.ts` en vez de dejarla
   apuntando a un GLB que nunca se genera.
3. **Bundle principal de 1.24MB** (warning del build: chunk >500kB). El grueso
   es three.js + @react-three/fiber + drei, cargados de entrada. Separar el
   `<Canvas>` y todo lo 3D detrás de un `React.lazy()`/`import()` dinámico
   dejaría el HTML/CSS/loading-screen pintar antes de que baje el bundle
   pesado — mejora de rendimiento percibido real, sobre todo en mobile con red
   lenta, sin tocar nada de la lógica 3D.
4. **RN4 de la spec original** (`aquarium-tunnel.md`) pide audio OFF por
   defecto con botón explícito para activarlo — no se encontró ningún sistema
   de audio en el código revisado esta sesión (`FloatingHud.tsx` no tiene botón
   de sonido). Confirmar si quedó pendiente de la spec original o si se
   descartó a propósito; si quedó pendiente, es una spec propia, no un
   one-liner.
5. **Identidad PWA todavía no sigue la paleta holográfica**: `theme-color` y
   `theme_color`/`background_color` del manifest ya se actualizaron a
   `#01050b` en la sesión anterior, pero los íconos (`public/icons/*.png`) y
   `public/screenshots/*.png` siguen con el arte visual anterior. Si se quiere
   coherencia de marca completa (incluyendo la pantalla de instalación PWA),
   es un ítem de arte, no de código.
6. **Calidad adaptativa real (RN7 completa)**: el tier `isLowEnd` agregado esta
   sesión es parcial (solo DPR + partículas, por `hardwareConcurrency`). La
   spec original pedía 3 niveles completos (LOW/MEDIUM/HIGH) con vidrio
   simplificado y sin postprocesado en LOW — evaluar si vale la pena
   completarlo o si el tier parcial ya es suficiente en la práctica (medir con
   el hook de FPS del ítem 3.2 en un dispositivo real de gama baja antes de
   invertir más ahí).
7. **Probar en un dispositivo real** (Android gama media, iOS Safari) antes de
   dar por cerrado el rediseño — todo lo de esta sesión se validó con
   Chromium/Playwright (desktop + emulación mobile), nunca con hardware ni
   motor de render reales fuera de Chromium.
