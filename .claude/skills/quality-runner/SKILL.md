---
name: quality-runner
description: Pipeline completo de calidad con auto-corrección en loop. Usar cuando el usuario diga "/quality-runner", "validar todo", "quality gate" o tras auto-implement. Ejecuta typecheck → lint → build → e2e Playwright → corrige → reintenta → reporte final.
metadata:
  author: aquarium-pokemon
  version: "1.0"
  language: es
---

# Skill: Quality Runner

Último gate antes de dar un feature por terminado. Puede leer errores, corregir código productivo y reintentar — con límites estrictos.

## LÍMITES (Furnace limits)

```
max_intentos_por_error    : 3
max_correcciones_total    : 10   → superado: DETENER, reportar BLOQUEANTE
max_archivos_modificados  : 15   → superado: DETENER
allowed_paths             : src/, public/, docs/, tests/
forbidden_paths           : .claude/, .agents/scripts/, package-lock.json,
                            public/licenses/ (datos de licencia reales)
```

## REGLAS ABSOLUTAS

1. No ocultar errores — todos se reportan, aun corregidos.
2. No borrar tests para que pasen.
3. No relajar assertions sin justificar.
4. No cambiar reglas de negocio de la spec — si el fix lo requiere, detener y preguntar.
5. Solo corregir código productivo si el error está confirmado por salida de build/test/Playwright.
6. Fallo ambiguo → detenerse y preguntar. No adivinar.
7. Tras cualquier fix en código productivo, re-ejecutar el pipeline completo desde FASE 2.
8. No cambiar arquitectura ni agregar dependencias.

## FASE 1 — Contexto

Verifica que exista spec (`.agents/memory/tasks/`) e implementación commiteada. Si falta algo, repórtalo y detente.

## FASE 2 — Validaciones base

```bash
npm run typecheck
npm run lint
npm run build
```

Registrar cada resultado (✅/⚠️/❌). Si falla algo → FASE 4.

## FASE 3 — Validación e2e real (Playwright)

Sin mocks, contra el build real:

```bash
npm run test:e2e
```

Esto levanta `vite preview` automáticamente (webServer en playwright.config.ts) y ejecuta `tests/e2e/`. Los tests cubren: carga del acuario, presencia de los 3 Pokémon (canvas), selección por teclado/chip, panel de detalle, créditos, manifest PWA.

Si el feature nuevo tiene criterios de aceptación verificables por UI y no existe test que los cubra → **escribir el test primero** en `tests/e2e/{slug}.spec.ts`, luego ejecutarlo.

Capturar evidencia: los screenshots de fallos quedan en `test-results/`; copiarlos a `docs/evidence/` si son relevantes.

## FASE 4 — Loop de corrección autónoma

```
Error → leer completo → clasificar:
  - bug productivo confirmado → fix mínimo
  - regla de negocio → DETENER y preguntar
  - config de entorno → reportar, no corregir
→ re-ejecutar validación que falló
→ ¿pasó? continuar desde FASE 2 : contador++
→ contador = 3 → BLOQUEANTE, seguir con otros errores
```

Documentar cada fix:

```
🔧 Fix #N (intento X/3): [archivo] — [error] — [cambio] — ✅/❌
```

## FASE 5 — Reporte final

```md
# Reporte Quality Runner
**Feature:** {slug} · **Fecha:** {fecha}

## Resultado: [✅ LISTO / ❌ BLOQUEADO]

| Validación | Resultado | Notas |
|---|---|---|
| typecheck | ✅/❌ | |
| lint | ✅/⚠️/❌ | |
| build | ✅/❌ | |
| e2e Playwright | ✅/❌ | N passed, M failed |

## Correcciones aplicadas
## Errores bloqueantes
```

## FASE 6 — Avance

Solo si el reporte dice ✅ LISTO:

```bash
git add -A
git diff --cached --quiet || git commit -m "test({slug}): quality gate ✅"
node .agents/scripts/complete-stage.js quality-runner done "/quality-runner"
```

Si hay bloqueantes: NO ejecutar complete-stage; agregar los errores a `blockers` en `workflow-state.json` y poner `humanApprovalRequired: true`.
