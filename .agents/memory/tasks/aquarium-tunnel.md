# Spec: aquarium-tunnel — Túnel submarino inmersivo

## 1. Descripción general

Transformar el acuario observado desde fuera en un recorrido inmersivo dentro de un túnel transparente que atraviesa una pecera gigante. El usuario está dentro del túnel; los Pokémon (Squirtle, Psyduck, Gyarados) nadan alrededor, encima y a los lados. La vista exterior anterior se elimina: el túnel ES la experiencia.

Se conserva: datos de Pokémon, créditos, licencias, modelos actuales, panel de detalle, PWA, compatibilidad Vercel, TS estricto, manejo de errores, fallbacks, tests útiles.

Restricciones: no deploy Vercel, no push antes de validaciones, no descargar modelos nuevos, no assets sin licencia, no declarar nada funcionando sin ejecutarlo.

## 2. Actores

- **Visitante**: usuario en desktop/laptop/tablet/Android/PWA instalada.
- **Pokémon**: Squirtle (zona media, curioso del cristal), Psyduck (superficie, inmersiones breves), Gyarados (serpentina, gran escala, rodea el túnel). Greninja: comportamiento preparado pero NO renderizado (sin modelo en repo).
- **Sistema**: tour automático, calidad adaptativa, PWA/offline.

## 3. Flujos principales

### F1. Carga e inicio
1. Loading inmersivo: "Preparando el recorrido submarino…" (fase inicial: túnel, cámara, suelo, fondo, Pokémon, UI; fase secundaria: naufragio, corales, plantas, hotspots, audio).
2. App arranca en TOUR GUIADO automáticamente, sin pantalla de bienvenida.

### F2. Tour guiado
- Cámara avanza sola por la curva del túnel, velocidad lenta con easing.
- Usuario puede mirar alrededor (drag/touch) mientras avanza.
- Pausar / reanudar / reiniciar.
- Recorrido en "S" suave, lineal (inicio → fin), no circuito. Al final: tour se detiene y ofrece reiniciar.
- Cambio a Explorar solo con botón explícito (WASD no cambia modo).

### F3. Exploración libre
- Desktop: WASD/flechas avance, mouse drag mirar, Shift velocidad ligera, Esc libera pointer lock.
- Mobile: joystick virtual izquierdo, drag para mirar, botones pausa y "volver al tour".
- Movimiento limitado al interior del túnel (avance por curva + offset lateral pequeño). No vuelo libre.

### F4. Interacciones
- **Tocar cristal**: onda visual + burbujas; Pokémon cercano mira al punto; se acerca o aleja según personalidad.
- **Alimentar**: botón contextual solo cerca de 2-3 puntos de alimentación fijos; cooldown ~10s; comida genérica.
- **Seleccionar Pokémon**: reacciona, mira a cámara, reduce velocidad, abre panel de detalle (pausa avance del tour); sin teleport de cámara.
- **Hotspots**: 4 (naufragio, coral, superficie, zona profunda), tarjeta educativa breve en español; cierre con Esc o tap fuera.
- **Modo seguimiento**: seguir a Squirtle/Psyduck/Gyarados desde fuera del túnel (excepción única a "cámara dentro"); botón "Volver al túnel" siempre visible.

### F5. Panel de detalle
- Se conserva el actual (tabs). Móvil portrait: bottom sheet. Abrir panel pausa tour.

### F6. PWA
- Instalable; botón Instalar solo con `beforeinstallprompt`. iOS Safari: instrucciones "Añadir a pantalla de inicio" (solo no instalada, no repetir).
- Update: aviso no invasivo + botón Actualizar, sin recarga forzada.
- Offline: precache app shell + 3 GLB de Pokémon; ambientales CacheFirst con límite (~50MB, expiración 30 días).
- Manifest: name "Acuario Virtual", short_name "Acuario 3D", lang es-MX, standalone, iconos 192/512 + maskable + apple-touch, screenshots, iconografía genérica (túnel/burbujas/ola/pez abstracto).

## 4. Reglas de negocio

- RN1: cámara siempre dentro del túnel salvo modo seguimiento.
- RN2: Pokémon nunca atraviesan túnel, naufragio, rocas grandes ni entre sí (bounding spheres/cápsulas + soft avoidance + volumen de exclusión del túnel; margen mayor para Gyarados).
- RN3: Gyarados nunca vertical, mantiene distancia de seguridad, transmite escala.
- RN4: audio OFF por defecto; solo con botón de sonido; sonidos sintetizados/CC0, nunca oficiales.
- RN5: un solo naufragio; distribución en capas y grupos, no filas ni uniforme.
- RN6: sin logos/assets oficiales de Pokémon en iconografía PWA.
- RN7: calidad adaptativa automática (LOW/MEDIUM/HIGH por DPR/partículas/vidrio), sin selector manual.
- RN8: respetar prefers-reduced-motion; Tour como modo accesible.
- RN9: auditoría de modelos obligatoria antes de estrategia de animación; clasificación LEVEL_A/B/C/D en `src/data/pokemonCapabilities.ts`; Blender solo si disponible en CLI, si no procedural + documentar clips pendientes.
- RN10: toda UI/textos en español (es-MX).
- RN11: instrucciones de controles se ocultan tras usarse.

## 5. Criterios de aceptación (verificables)

- CA1: túnel transparente transitable visible; cámara dentro (e2e: canvas + estado modo).
- CA2: tour inicia solo, se pausa, reanuda y reinicia (e2e botones).
- CA3: cambio a exploración libre y regreso al tour (e2e).
- CA4: selección de Pokémon abre panel; panel cierra con Esc/botón (e2e).
- CA5: click en cristal produce reacción visual (e2e: elemento/estado).
- CA6: hotspot muestra tarjeta y cierra (e2e).
- CA7: manifest válido accesible; SW registrado; instalable cuando corresponde (e2e).
- CA8: vista móvil 390×844 funciona con joystick; sin scroll accidental (e2e).
- CA9: sin fallbacks activos en Pokémon finales; sin errores críticos de consola; sin 404 de modelos/texturas (e2e).
- CA10: `npm run typecheck`, `lint`, `build`, `test:e2e`, `check` pasan.
- CA11: `docs/POKEMON_MODEL_AUDIT.md` generado por `scripts/audit-pokemon-models.mjs` con tabla completa.
- CA12: evidencias reales en docs/evidence/ (tunnel-desktop, tunnel-mobile, tunnel-inside, tunnel-gyarados-above, tunnel-psyduck-surface, tunnel-squirtle-glass, tunnel-hotspot, pwa-manifest).
- CA13: e2e en chromium desktop + viewport móvil 390×844 (los 20 casos de la spec original).

## 6. Casos borde

- Modelo roto/faltante (LEVEL_D): fallback + warning dev + documentado, no oculto.
- Blender ausente: procedural bones, clips pendientes documentados.
- WebGL no soportado: fallback HTML existente.
- prefers-reduced-motion: tour sin oscilaciones, sensibilidad reducida.
- Final del túnel en exploración libre: bloqueo suave, sin salir.
- Offline sin cache completo: app shell funciona, ambientales degradan.
- iOS: sin beforeinstallprompt → instrucciones manuales una sola vez.
- Panel abierto + tour: avance pausado, reanuda al cerrar.
- Pointer lock denegado: fallback a drag normal.

## 7. Impacto 3D / rendimiento

- Túnel: CatmullRomCurve3 + geometría de arco (piso plano + arco superior), NO tubo cerrado; marcos estructurales instanciados. Presupuesto túnel < 20k tris.
- Vidrio: desktop MeshPhysicalMaterial (transmission moderada), móvil MeshStandardMaterial transparente sin refracción.
- Targets: desktop 50-60 FPS, móvil gama media ≥30 FPS.
- LOW: DPR 0.8, menos partículas/plantas, vidrio simple, sin postpro. MEDIUM: DPR 1. HIGH: DPR 1.5.
- InstancedMesh para corales/plantas/rocas/marcos; materiales y geometrías compartidos; Suspense + carga progresiva; frustum culling.
- Colisiones simplificadas (esferas/cápsulas/distancia a curva), sin motor de físicas.

## Estructura sugerida (no vinculante)

- src/components/tunnel/: AquariumTunnel, TunnelPath, TunnelGlass, TunnelFloor, TunnelLights, TunnelHotspots, TunnelCameraController.
- src/behaviors/: CreatureStateMachine, useSquirtleBehavior, usePsyduckBehavior, useGyaradosBehavior, useGreninjaBehavior (preparado, sin render), avoidance, tunnelAwareness. Migrar hooks existentes de src/hooks/.
- scripts/audit-pokemon-models.mjs → docs/POKEMON_MODEL_AUDIT.md.
- scripts/blender/ solo si Blender disponible.
- src/data/pokemonCapabilities.ts.
