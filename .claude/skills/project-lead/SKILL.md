---
name: project-lead
description: >-
  Mini-orquestador local de Aquarium Pokémon. Recibe una actividad (feature, fix,
  chore, historia), la refina hasta AC verificables, elige y encadena el pipeline
  existente (/spec → /auto-implement → /quality-runner, o /bigfix para bugs),
  fuerza revisión independiente antes de cerrar, y entrega un único estado final
  (done, blocked, failed). Use when the user says "/project-lead", "/deliver",
  "orquesta esta actividad", or delegates an activity end-to-end without specifying
  which sub-pipeline to run.
argument-hint: "[actividad]"
metadata:
  version: "1.0"
  language: es
---

# Skill: Project Lead (Aquarium Pokémon)

Punto de entrada único para actividades de Aquarium. No reimplementa `/spec`,
`/auto-implement`, `/quality-runner` ni `/bigfix`: los enruta, los encadena y
añade refinamiento previo, elección de pipeline y revisión independiente
obligatoria.

---

## Fase 0 — Discovery (obligatoria)

1. Leer `README.md` y `.agents/session/current_task.md`.
2. `git branch --show-current` — si es `master`/`main`, crear rama
   `feature/<slug>` o `fix/<slug>` antes de tocar archivos.
3. Revisar `.agents/memory/workflow-state.json`:
   - Si hay actividad en curso (`state != "idle"`) y coincide con la pedida →
     continuar desde `currentStage`.
   - Si hay actividad en curso distinta → avisar y preguntar si se pausa o
     descarta.
4. Buscar spec existente en `.agents/memory/tasks/` o bug en
   `.agents/memory/bugs/` que corresponda a la actividad.

No avanzar a Fase 1 sin completar esto.

---

## Fase 1 — Refinar hasta AC verificables

- Si ya existe spec aprobada con AC numerados → saltar a Fase 2.
- Si es bug puntual con síntoma claro → saltar a Fase 2 (caso /bigfix).
- Si no:
  1. Completar objetivo, flujos, reglas, criterios de aceptación (verificables con
     `npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:e2e`).
  2. Si toca escena 3D, incluir impacto en rendimiento mobile y presupuesto de
     draw calls.
  3. Un solo bloque de preguntas si hay ambigüedad real; si el dueño no responde,
     documentar default y seguir.
  4. Guardar spec en `.agents/memory/tasks/{slug}.md` y actualizar
     `.agents/session/current_task.md` vía `node .agents/scripts/new-feature.js {slug}`.

---

## Fase 2 — Elegir pipeline (routing determinista)

Aplicar en orden, quedarse con el primero que matchee:

```
1. Bug reportado con síntoma claro (no feature nueva)
   → /bigfix

2. Historia/feature nueva sin implementación
   → /spec (Fase 1 ya generó borrador; completar interactivo y detener para
      aprobación humana)

3. Spec aprobada, sin implementar
   → /auto-implement {slug}

4. Implementación lista, sin quality gate completo
   → /quality-runner
```

No preguntar al dueño qué skill usar salvo que dos rutas sean igualmente válidas.

---

## Fase 3 — Delegar y ejecutar

Default: delegar la implementación a un task agent asíncrono con prompt detallado.
Excepción: trivial (< 50 líneas, 1 archivo) → inline directo.

Invocar el pipeline elegido en Fase 2 con la actividad refinada. Dejar que el
skill corra completo.

Si el pipeline reporta BLOQUEANTE:
1. Diagnóstico → hipótesis → fix mínimo → re-validar lo que falló.
2. Máx 5 ciclos completos. Si sigue rojo → `blocked` o `failed` en Fase 7.
3. Escalar de modelo solo si no hay progreso en 2 intentos consecutivos.

Actualizar `.agents/memory/workflow-state.json` con `complete-stage.js` al cerrar
 cada fase:

```bash
node .agents/scripts/complete-stage.js <stage> <next> "<trigger>"
```

---

## Fase 4 — QA / Validación como persona real

Verificar que el pipeline ejecutó validaciones reales:

```bash
npm run typecheck
npm run lint
npm run build
npm run test:e2e
```

Si un AC no tiene test que lo cubra → crearlo ahora (Playwright en
`tests/e2e/{slug}.spec.ts`). Ausencia de test no justifica `done`.

---

## Fase 5 — Revisión independiente (obligatoria)

1. Releer diff en contexto aislado (no reutilizar el hilo que implementó).
2. Clasificar hallazgos: blocker / high / medium / low / suggestion.
3. Guardar en `.agents/memory/review-findings.md`.

---

## Fase 6 — Corregir hallazgos

- Blocker/high → vuelven a Fase 3 (fix dirigido).
- Medium/low/suggestion → corregir si es trivial; si no, documentar como deuda
  conocida.
- Tras cualquier fix → repetir Fase 4 del alcance tocado, luego Fase 5 una vez
  más (máx 2 rondas de revisión completas).

---

## Fase 7 — Síntesis final (estado único, obligatorio)

| Estado    | Condición |
| --------- | ------------------------------------------------------------------------ |
| `done`    | Todos los AC con evidencia + typecheck/lint/build/e2e verdes + revisión sin blocker/high pendientes + doc actualizada. **No mergeable/deployable sin visto bueno del dueño.** |
| `blocked` | Falta decisión, credencial, acceso o dato que solo el dueño puede dar. |
| `failed`  | Se agotaron los ciclos de corrección y hay diagnóstico claro. |
| `working` | Solo estado intermedio en `workflow-state.json`, nunca respuesta final. |

Actualizar `.agents/memory/workflow-state.json` y reportar al usuario con:
estado, resumen de evidencia, archivos tocados, deuda conocida, próxima acción.

**No hacer `done`/push/merge/deploy sin visto bueno explícito del dueño.**

---

## Defaults (no preguntar, ejecutar directo)

1. Cerrar una fase verde → avanzar a la siguiente sin confirmación.
2. Fase 3 delega a task agent asíncrono salvo trivial.
3. typecheck, lint, build, e2e contra build real → ejecutar sin pedir permiso.
4. Rama incorrecta o archivos sin commitear → limpiar directo.

## Anti-patrones (frases que NO decir)

- "¿Continuar validación o cerramos?" → continuar
- "¿Cómo ejecutamos la implementación?" → task agent asíncrono
- "¿Disparar /spec o /bigfix?" → según Fase 2
- "¿Avanzar a la siguiente fase?" → avanzar
- "Decisión te toca" → solo si hay gate humano real

## Reglas de oro

1. Continuar automáticamente entre fases.
2. Gates humanos obligatorios: decisión funcional ambigua real,
   credenciales/secretos, riesgo de pérdida de datos, cambio destructivo
   irreversible, push/merge/deploy, gasto grande de tokens.
3. No reimplementar lo que ya hace un skill existente — enrutar.
4. No aprobar el propio trabajo — revisión en contexto aislado es obligatoria.
5. Un solo estado final, nunca ambiguo.
