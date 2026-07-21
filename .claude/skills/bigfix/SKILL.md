---
name: bigfix
description: Diagnostica y corrige un bug de punta a punta — investigación de causa raíz al estilo /spec, seguida de un loop autónomo de fix→validar→reintentar hasta confirmar la corrección. Usar cuando el usuario diga "/bigfix", "corrige este bug", "arregla esto", o reporte un problema con evidencia (screenshot, descripción de síntoma) sin pedir explícitamente una feature nueva.
metadata:
  author: aquarium-pokemon
  version: "1.0"
  language: es
---

# Skill: Bigfix

Hermano de `/spec`, pero para bugs en vez de features: en lugar de definir un comportamiento nuevo refinando asunciones, **diagnostica un comportamiento roto** hasta encontrar la causa raíz confirmada — y a diferencia de `/spec` (que termina entregando un documento para `/auto-implement`), `/bigfix` **corrige y valida en el mismo comando**, en un loop autónomo acotado.

No asumas la causa raíz a partir de la apariencia del síntoma. Un síntoma visual puede tener una causa completamente distinta de la que parece obvia — investiga con evidencia (logs, mediciones, comparación contra el estado anterior) antes de tocar código.

## LÍMITES (Furnace limits)

```
max_intentos_de_fix       : 5    → superado: DETENER, reportar BLOQUEANTE
max_hipótesis_descartadas : 4    → superado: DETENER, pedir input del usuario
max_archivos_modificados  : 15   → superado: DETENER
allowed_paths              : src/, public/, docs/, tests/
forbidden_paths             : .claude/, .agents/scripts/, package-lock.json,
                             public/licenses/ (datos de licencia reales)
```

## REGLAS ABSOLUTAS

1. No corregir a ciegas. Cada fix debe apuntar a una causa raíz **confirmada con evidencia** (no una corazonada).
2. No ocultar ni silenciar el síntoma (ej. try/catch vacío, desactivar un test) — se corrige la causa, no el efecto.
3. Antes de asumir que algo es un bug nuevo, verifica si ya existía antes de los cambios recientes (`git stash` / `git diff` contra el commit anterior, o revisar el código en `main`). Si es preexistente y no lo pidió el usuario, avisa y pregunta si lo corriges igual.
4. Si el fix requeriría cambiar una regla de negocio o el comportamiento esperado (no solo restaurar el comportamiento correcto) → DETENTE y pregunta.
5. Tras cualquier fix, re-ejecutar la validación completa (no solo el síntoma puntual) — un fix puede arreglar el síntoma y romper otra cosa.
6. Documentar cada intento, incluso los descartados — el historial de hipótesis rechazadas es tan valioso como el fix final.
7. No agregar dependencias nuevas ni cambiar arquitectura para corregir un bug puntual.

## FASE 1 — Reproducir y levantar evidencia

1. Si no hay síntoma claro (descripción, screenshot, error de consola, test que falla), pídelo.
2. Reproduce el síntoma tú mismo antes de teorizar:
   - UI/3D: usa Playwright headless (`npx playwright` ad-hoc, o un script `.mjs` temporal) para navegar, esperar, y capturar screenshot o leer consola — no confíes solo en la descripción del usuario.
   - Si hace falta medir algo que no es observable desde afuera (posiciones 3D, tamaños, timing), instrumenta temporalmente: `console.log` de depuración, o un hook expuesto en `window` (ej. `onCreated` de un `<Canvas>` de R3F) para consultar estado interno vía `page.evaluate`. Bórralo o dócmentalo como permanente al final — nunca lo dejes olvidado a medio camino.
3. Aísla el alcance: ¿el bug ocurre en `npm run dev` y en `npm run build && npm run preview`? ¿En desktop y mobile? Un bug que solo aparece en un modo (ej. React StrictMode, marcadores solo-DEV) apunta a una causa muy distinta de uno que aparece en ambos.
4. Si sospechas que es preexistente: `git stash` los cambios de la sesión (o compara contra el commit anterior) y reproduce contra ese estado. Restaura después (`git stash pop`).

## FASE 2 — Formular y descartar hipótesis

Una causa raíz a la vez. Por cada hipótesis:

```
**Hipótesis #N:** [qué creo que está pasando]
**Cómo lo verifico:** [log/medición/lectura de código específica]
**Resultado:** ✅ confirmada / ❌ descartada — [evidencia concreta, números o líneas de código]
```

Si una hipótesis se descarta, dilo explícitamente y pasa a la siguiente — no la abandones en silencio. Si llegas a `max_hipótesis_descartadas` sin confirmar nada, DETENTE:

```
## No pude confirmar la causa raíz

Hipótesis descartadas:
1. [...] — descartada porque [...]
2. [...] — descartada porque [...]

¿Tienes más contexto (cuándo empezó, en qué pantalla, qué hacías)?
```

Si la causa es ambigua entre 2-3 candidatas razonables y arreglarlas todas es riesgoso, usa `AskUserQuestion` en vez de adivinar.

## FASE 3 — Guardar el diagnóstico

1. Deriva un slug kebab-case del bug (ej. `pokemon-swim-marker-sweep`).
2. Guarda con Write en `.agents/memory/bugs/{slug}.md`:

```md
# Bug: {slug}

## Síntoma
[descripción + referencia a la evidencia visual/log]

## Causa raíz confirmada
[explicación técnica, con archivo:línea]

## Hipótesis descartadas
[lista, con por qué]

## Fix propuesto
[archivos a tocar, cambio mínimo]

## Criterios de validación
[cómo se confirma que quedó arreglado — verificable por build/test/Playwright]

## Regresión a vigilar
[qué otra cosa podría romperse con este cambio]
```

No hace falta pausar para que el usuario apruebe el diagnóstico salvo que la FASE 2 haya requerido `AskUserQuestion` — con causa raíz confirmada, sigue directo a la FASE 4.

## FASE 4 — Loop autónomo: fix → validar → reintentar

Este es el corazón de `/bigfix`. A diferencia de `/quality-runner` (que valida un feature ya implementado), acá el loop **implementa el fix** y lo valida en el mismo ciclo:

```
intento = 1
mientras intento <= max_intentos_de_fix:
  1. Aplicar el fix mínimo dirigido a la causa raíz confirmada (o a la hipótesis
     ajustada si el intento anterior falló).
  2. Validación base: npm run typecheck && npm run lint && npm run build
     → falla por error propio: corregir y repetir el paso 2 (no cuenta como
       nuevo intento, es parte de aplicar el mismo fix correctamente).
  3. Validación dirigida al síntoma original: repetir exactamente la
     reproducción de la FASE 1 (mismo script Playwright / misma medición) y
     confirmar que el síntoma ya NO aparece.
  4. Validación de regresión: npm run test:e2e completo (no solo el síntoma
     puntual).
  5. ¿Todo pasó? → salir del loop, ✅.
     ¿Algo falló?
       a. Si el fallo confirma que la causa raíz seguía siendo correcta pero
          el fix fue incompleto → ajustar el fix, intento++, volver al paso 2.
       b. Si el fallo sugiere que la hipótesis de causa raíz estaba mal →
          volver a FASE 2 con esta información nueva, documentar el descarte,
          intento++, volver al paso 1 con la hipótesis corregida.
  6. intento > max_intentos_de_fix → BLOQUEANTE, seguir con FASE 5 en modo
     reporte (sin ✅).
```

Documenta cada intento igual que `/quality-runner`:

```
🔧 Intento N/{max}: [hipótesis] — [cambio] — validación: ✅/❌ — [qué falló si aplica]
```

Limpia cualquier instrumentación temporal de la FASE 1 (logs de depuración, scripts `.mjs` sueltos, hooks de debug no destinados a quedar) antes de considerar el intento terminado — no la dejes mezclada con el fix final salvo que decidas conservarla a propósito (ej. un hook de test reutilizable), y en ese caso dilo explícitamente en el reporte.

## FASE 5 — Reporte final

```md
# Reporte Bigfix
**Bug:** {slug} · **Fecha:** {fecha}

## Resultado: [✅ CORREGIDO / ❌ BLOQUEADO]

## Causa raíz
[resumen de una línea]

## Fix aplicado
[archivos + qué cambió]

| Validación | Resultado |
|---|---|
| typecheck | ✅/❌ |
| lint | ✅/❌ |
| build | ✅/❌ |
| síntoma original ya no reproduce | ✅/❌ |
| e2e completo (regresión) | ✅/❌ N passed, M failed |

## Intentos
[tabla o lista de intentos, incluidos los descartados]

## Bloqueantes
[solo si ❌ BLOQUEADO]
```

## FASE 6 — Commit + avance

Solo si el reporte dice ✅ CORREGIDO:

```bash
git add .agents/memory/bugs/ <archivos del fix>
git commit -m "fix({slug}): {resumen de una línea de la causa raíz}"
```

No uses `git add -A` — revisa `git status` y agrega explícitamente los archivos del fix más el documento de diagnóstico, para no arrastrar basura suelta del repo (assets, temporales de otra tarea).

Cierra siempre con:

```
✅ Bug corregido. 💾 `.agents/memory/bugs/{slug}.md`
```

Si quedó bloqueado, NO hagas commit del fix parcial sin decirlo explícitamente; pregunta si el usuario quiere el intento parcial guardado igual o descartado (`git restore`).
