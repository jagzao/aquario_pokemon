---
name: auto-implement
description: Implementa un feature a partir de una spec guardada en .agents/memory/tasks/. Usar cuando el usuario diga "/auto-implement {slug}" o "implementa la spec".
metadata:
  author: aquarium-pokemon
  version: "1.0"
  language: es
---

# Skill: Auto-Implement

Implementa el feature descrito en `.agents/memory/tasks/{slug}.md` de forma autónoma.

## FASE 1 — Cargar contexto

1. Lee `.agents/memory/tasks/{slug}.md` (si no se dio slug, usa `.agents/session/current_task.md`).
2. Si no existe la spec → detente: "Primero ejecuta /spec".
3. Lee `.agents/memory/workflow-state.json` — si `currentStage` no es `auto-implement`, avisa pero continúa si el usuario insiste.

## FASE 2 — Plan corto

Lista los archivos a crear/modificar (máximo 10 líneas). No pidas aprobación: implementa directo.

## FASE 3 — Implementación

Reglas del stack (React 19 + TS strict + Vite + R3F):

- Estado con React state; nada de Redux/Zustand.
- Datos locales en `src/data/`; tipos en `src/types/`.
- Lógica 3D reutilizable en hooks (`src/hooks/`), componentes de escena en `src/components/aquarium/` o `pokemon/`.
- Animación con `useFrame` + delta — nunca dependiente del framerate.
- Geometrías/materiales compartidos a nivel de módulo; disposal si son por-componente.
- Mobile-first: sin sombras, sin postprocesado, DPR limitado (respeta `useResponsiveQuality`).
- CSS en `src/styles/`, variables existentes (`--bg`, `--panel`, `--accent`…).
- No tocar `.claude/`, `.agents/scripts/`, `public/licenses/` con datos de licencia reales, ni borrar fallbacks.

## FASE 4 — Verificación mínima

```bash
npm run typecheck && npm run lint
```

Corrige errores propios antes de terminar. No ejecutes el pipeline completo (eso es /quality-runner).

## FASE 5 — Commit + avance

```bash
git add -A
git diff --cached --quiet || git commit -m "feat({slug}): implementación"
node .agents/scripts/complete-stage.js auto-implement quality-runner "/auto-implement"
```

Cierra con:

```
✅ Implementación lista.
▶ Siguiente paso: `/quality-runner`
```
