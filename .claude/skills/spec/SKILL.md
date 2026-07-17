---
name: spec
description: Define una especificación funcional desde una historia de usuario mediante refinamiento interactivo de asunciones. Usar cuando el usuario diga "/spec", "define spec", "quiero una especificación" o entregue una historia de usuario.
metadata:
  author: aquarium-pokemon
  version: "1.0"
  language: es
---

# Skill: Definir Especificación

Convierte una historia de usuario en una spec completa refinando asunciones una a una.

## FASE 1 — Leer la historia

1. Si no hay historia de usuario, pídela.
2. Elabora la spec inicial: actores, flujos, reglas, criterios de aceptación, casos borde.
3. Lista **todas las asunciones funcionales** (comportamiento, UX, scope — no tecnología).

## FASE 2 — Mostrar asunciones

```
## Asunciones realizadas

Dime los **números** de las que no te gustan para refinarlas:

1. [asunción]
2. [asunción]
...

▶ **Siguiente paso:** números a refinar (ej: `1, 3`) — o `0` si todo está bien.
```

Espera la respuesta.

## FASE 3 — Refinamiento interactivo

Una pregunta por turno, sin avanzar hasta recibir respuesta:

```
**Progreso:** [████░░░░░░] N de M

**Asunción #X:** [texto]

¿Cómo debería ser esto?

  1. [opción concreta A]
  2. [opción concreta B]
  3. [opción concreta C]
  4. [opción concreta D]
  5. Otra (especifícame tu respuesta)
```

Usa AskUserQuestion cuando sea posible. Opciones concretas al dominio, nunca genéricas.

## FASE 4 — Spec final

Tras confirmar el usuario, genera la spec con:

1. **Descripción general**
2. **Actores**
3. **Flujos principales**
4. **Reglas de negocio**
5. **Criterios de aceptación** (verificables — cada uno debe poder validarse con Playwright o npm run check)
6. **Casos borde**
7. **Impacto 3D/rendimiento** (si toca la escena: presupuesto de polígonos, draw calls, mobile)

## GUARDAR

1. Deriva slug kebab-case del feature (ej: `feeding-mode`).
2. Guarda con Write en:
   - `.agents/memory/tasks/{slug}.md`
   - `.agents/session/current_task.md`
3. Si no hay workflow activo para este slug: `node .agents/scripts/new-feature.js {slug}`

## COMMIT + AVANCE

```bash
git add .agents/memory/tasks/ .agents/session/current_task.md
git diff --cached --quiet || git commit -m "docs(spec): {slug} — especificación funcional"
node .agents/scripts/complete-stage.js spec auto-implement "/spec"
```

Cierra siempre con:

```
✅ Especificación lista. 💾 `tasks/{slug}.md`
▶ Siguiente paso: `/auto-implement {slug}`
```
