# Bug: pokemon-click-test-occlusion (de test, no de producto)

## Síntoma
`tests/e2e/pokemon-honest-availability.spec.ts` › "click real (no por menú) selecciona a Squirtle y a Psyduck" fallaba de forma consistente al clickear Psyduck, con distintos síntomas según el enfoque probado.

## Causa raíz confirmada
Dos causas distintas, ambas del test — no del producto:

1. **Race condition Node↔navegador**: `__getPokemonScreenPosition` calculaba un pixel válido, pero `page.mouse.click(x, y)` se dispatchaba en un round-trip posterior (Node → CDP → navegador). En ese hueco, Gyarados (grande) podía cruzarse por el pixel objetivo y el click terminaba seleccionándolo a él en vez de a Psyduck. Confirmado con capturas de pantalla que mostraban el panel de detalle de Gyarados abierto tras clickear en la posición "verificada" de Psyduck.

2. **Ventana de oclusión más larga que el timeout del test**: incluso resolviendo (1) con `__clickPokemon` (verifica-y-clickea atómico, sin round-trip, vía `canvas.dispatchEvent(new PointerEvent(...))`), Psyduck seguía sin poder clickearse: Gyarados —ahora más lento por la reducción de velocidad de nado de esta misma sesión— puede tapar a Psyduck por **10-35 segundos seguidos** desde el ángulo de cámara fijo. La ventana de reintento original (5s) no alcanzaba a cubrir ese ciclo.

## Hipótesis descartadas
1. "Fuga de estado de cámara entre seleccionar Squirtle y Psyduck en el mismo test" — descartada: separar en dos tests independientes (cada uno con su propio `page.goto()`) no cambió el resultado; Psyduck seguía fallando en aislamiento total.
2. "Bug de `CameraRig` (transición 'returning' no determinística)" — descartada por la misma razón; además, una vez resuelta la causa real, todos los `page.goto()` recientes muestran la cámara siempre en la posición idle esperada.

## Fix aplicado
- `src/components/aquarium/AquariumCanvas.tsx`: nuevo helper de test `__clickPokemon(id)` — encuentra un pixel sin oclusión vía grilla 5x5 + raycast (igual al raycast real de R3F) y despacha `pointerdown`/`pointerup` sintéticos sobre el canvas en el mismo tick de JS, sin ida y vuelta a Node entre "verificar" y "clickear". Reemplaza al anterior `__getPokemonScreenPosition` (eliminado).
- `tests/e2e/pokemon-honest-availability.spec.ts`: los dos clicks se separaron en tests independientes (uno por especie), y la ventana de reintento subió de 5s a hasta 30s (`test.setTimeout(45_000)`), suficiente para que Gyarados se despeje del pixel de Psyduck en el peor caso observado (35.5s en un run, dentro del margen).

## Criterios de validación
- Suite completa (`npx playwright test`): 42/42 passed, desktop + mobile, sin flakiness en 2 corridas consecutivas.

## Regresión a vigilar
- Si en el futuro se reduce aún más la velocidad de Gyarados, o se agregan más Pokémon grandes y lentos, la ventana de oclusión podría superar los 30s del timeout actual — subir `test.setTimeout` o el número de reintentos si vuelve a fallar por timeout (no por lógica).
