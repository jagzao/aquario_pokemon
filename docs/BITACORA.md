# Bitácora — Acuario Virtual de Pokémon

## 1. Qué estamos construyendo

Una PWA mobile-first: acuario 3D interactivo con criaturas acuáticas de Pokémon.
- 3 personajes viven en escena y nadan solos.
- Al tocar uno se abre ficha con datos (stats, tipo, descripción).
- Proyecto escolar, sin fines comerciales.

## 2. Tecnologías usadas

| Capa | Herramienta |
|---|---|
| UI | React 19 + TypeScript |
| Build | Vite |
| 3D | Three.js + React Three Fiber + Drei |
| PWA | vite-plugin-pwa |
| Iconos | lucide-react |
| Tests e2e | Playwright |

## 3. Estado actual

| Funcionalidad | Estado | Nota |
|---|---|---|
| Proyecto base | ✅ Listo | Vite + React + TS configurados |
| Acuario 3D | ✅ Listo | Agua, burbujas, iluminación, cámara fija |
| Movimiento autónomo | ✅ Listo | Cada Pokémon nada con velocidad y espera propias |
| Squirtle | ✅ Modelo real | GLB CC-BY-4.0, 81 KB |
| Psyduck | ⚠️ Fallback procedural | Falta GLB real |
| Gyarados | ⚠️ Fallback procedural | Falta GLB real |
| Selección táctil/clic | ✅ Listo | Bottom sheet en móvil, panel en desktop |
| Ficha de detalle | ✅ Listo | Stats, tipo, descripción |
| Responsive | ✅ Validado | Desktop 1440×900 y Pixel 7 |
| PWA | ✅ Validado | Manifest + service worker + offline |
| Build | ✅ Listo | `npm run check` pasa |
| Deploy | ❌ Pendiente | Repo listo para conectar a Vercel |

## 4. Cómo se ve

- Desktop: criaturas en el centro, ficha a un costado.
- Móvil: criaturas a pantalla completa, ficha se desliza desde abajo.
- Si WebGL falla: mensaje claro, app no se rompe.
- En móviles baja calidad automática para fluidez.

## 5. Próximos pasos

1. Conectar repositorio a Vercel para deploy.
2. Conseguir/bajar GLB reales de Psyduck y Gyarados.
3. (Opcional) Agregar sonido o más Pokémon.

## 6. Evidencias

Ver capturas en `docs/evidence/`:
- `desktop-1440x900.png`
- `desktop-squirtle-seleccionado.png`
- `desktop-psyduck-seleccionado.png`
- `desktop-gyarados-seleccionado.png`
- `mobile-390x844.png`
- `mobile-squirtle-seleccionado.png`
- `manifest-capturado.json`
- `creditos.png`

---

*Última actualización: 17 de julio de 2026.*
*Repositorio: `aquarium_pokemon`.*
