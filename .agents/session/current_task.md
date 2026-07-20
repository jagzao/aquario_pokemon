# Spec: pokemon-size-physics

## 1. Descripción general

Los 15 Pokémon del acuario tienen tamaños relativos incorrectos: el `targetSize` actual fue asignado a mano sin relación con la escala oficial de cada especie, y el fallback procedural (usado por las 12 especies sin GLB propio) aplana esas diferencias con una fórmula de escala que comprime todo a un rango 0.3–1.4, haciendo que Manaphy y Gyarados se vean casi del mismo tamaño.

Además, el sistema de límites del acuario (`WALL_MARGIN`) es un valor fijo (0.9u) igual para todos los Pokémon, sin importar su tamaño real. Esto hace que los ejemplares grandes (Gyarados) atraviesen visualmente las paredes, el piso o el techo de la pecera, porque el margen sólo protege el centro del modelo, no su volumen.

Esta spec corrige ambos problemas: (a) recalcula `targetSize` para las 15 especies a partir de su altura oficial de Pokédex, comprimida con raíz cuadrada y con el más grande limitado a 1/3 del ancho interior de la pecera; (b) reemplaza el margen fijo por un margen dinámico proporcional al tamaño de cada Pokémon, aplicado tanto a los límites globales de la pecera como a los límites personalizados (`movement.bounds`) de cualquier especie.

## 2. Actores

- **Visitante de la pecera**: usuario final que observa a los Pokémon nadar y espera que ninguno atraviese el cristal, el piso o el techo, y que el tamaño relativo entre especies se sienta coherente (Gyarados debe verse claramente más grande que Magikarp).
- **Sistema de render 3D** (`PokemonModel`, `ProceduralPokemonFallback`, `normalizeGltfModel`): consume `targetSize`/`sizeAxis` para escalar cada modelo (GLB real o fallback procedural).
- **Sistema de movimiento** (`useRandomSwimming`): consume `movement.bounds` (o los límites globales de la pecera) para construir el lazo de nado de cada Pokémon.

## 3. Flujos principales

1. Al cargar la app, cada `PokemonData` en `POKEMON_LIST` trae un `targetSize` recalculado según su altura oficial de Pokédex, comprimida con raíz cuadrada y mapeada al rango [0.35u, 4.06u].
2. `PokemonModel` aplica ese `targetSize` igual que hoy: vía `normalizeGltfModel` si hay GLB real, o vía el fallback procedural si no lo hay.
3. El fallback procedural escala su geometría base 1:1 respecto a `targetSize` (sin aplanar el rango), igual que lo hacen los modelos GLB reales.
4. `useRandomSwimming` calcula un margen dinámico por Pokémon = `targetSize / 2 + margen fijo pequeño (0.3u)`, y lo resta de los límites (globales o `movement.bounds` personalizados) en los 3 ejes antes de construir el lazo de nado circular.
5. El Pokémon nada dentro de esa región efectiva, garantizando que ni su centro ni su volumen (aproximado como esfera de radio `targetSize/2`) crucen las paredes, el piso o el techo, sin importar su orientación de giro.

## 4. Reglas de negocio

- **R1 — Tamaño máximo**: ningún Pokémon puede superar 1/3 del ancho interior útil de la pecera (eje X, `2 * AQUARIUM_BOUNDS.x` ≈ 14u → tope ≈ 4.06u). Gyarados, al ser el más grande oficialmente (6.5m), define ese tope.
- **R2 — Proporción relativa**: el orden y la proporción entre especies debe reflejar su altura/longitud oficial de Pokédex (no valores arbitrarios).
- **R3 — Compresión de escala**: se usa `sqrt(alturaOficial)` normalizado entre el mínimo (Manaphy/Froakie, 0.3m) y el máximo (Gyarados, 6.5m) para evitar que las especies pequeñas se vuelvan invisibles frente a las grandes.
- **R4 — Piso mínimo**: ningún Pokémon puede quedar por debajo de 0.35u de `targetSize`, para seguir siendo visible y clickeable.
- **R5 — Margen dinámico**: el margen de seguridad contra paredes/piso/techo es `targetSize/2 + 0.3` (no un valor fijo global). Se aplica en los 3 ejes (x, y, z) porque el Pokémon rota para encarar su dirección de nado, así que su eje "largo" cambia de orientación en el mundo.
- **R6 — Aplicación uniforme**: el margen dinámico se aplica tanto cuando se usan los límites globales de la pecera como cuando el Pokémon tiene `movement.bounds` personalizados (hoy Gyarados no recibe ningún margen en ese caso — es el bug visible en la captura).
- **R7 — Rango inválido**: si tras aplicar el margen el rango de un eje queda invertido (`min + margen >= max - margen`), se colapsa ese eje al punto medio del rango original (el Pokémon no se mueve en ese eje, pero no rompe el cálculo del lazo).
- **R8 — Consistencia entre GLB y fallback**: la fórmula de escala del fallback procedural debe reflejar el mismo `targetSize` final que usaría un GLB real (sin la compresión artificial actual de 0.3–1.4).

## 5. Criterios de aceptación

1. `POKEMON_LIST.find(p => p.id === 'gyarados').model.targetSize` ≤ 4.1 y es el valor más alto de las 15 especies.
2. Todas las especies con altura oficial menor conservan un `targetSize` estrictamente menor que las de altura oficial mayor (orden preservado, sin empates salvo especies con la misma altura oficial: Squirtle/Oshawott en 0.5m, Magikarp/Tentacool en 0.9m, Manaphy/Froakie en 0.3m).
3. Ningún `targetSize` es menor a 0.35.
4. En `ProceduralPokemonFallback`, el `scale` aplicado al grupo genérico es proporcional a `targetSize` sin el `clamp(…, 0.3, 1.4)` actual (verificable leyendo el código — no debe existir ese clamp).
5. En `useRandomSwimming`, el margen usado para clamear el lazo de nado depende de `pokemon.model.targetSize` (no es la constante `WALL_MARGIN` fija aplicada igual a todos).
6. El margen dinámico se aplica también cuando `pokemon.movement.bounds` está definido (Gyarados), no sólo en el caso por defecto.
7. Prueba visual/Playwright: con la app cargada y sin interacción del usuario, tras 15s ninguna malla de ningún Pokémon debe tener un `Box3` (bounding box mundial) que se salga de `AQUARIUM_BOUNDS` en ningún eje, para los 15 Pokémon.
8. Prueba visual: capturar screenshot con Gyarados en cámara — su cuerpo no debe cruzar visualmente el piso de arena ni el borde superior del agua.
9. `npm run build` y typecheck pasan sin errores tras el cambio.

## 6. Casos borde

- Pokémon con `movement.bounds` muy angosto (p. ej. el corredor de Gyarados en Z, span de 3.0u) donde el margen dinámico (targetSize/2 + 0.3 ≈ 2.33u por lado) podría invertir el rango → aplica R7 (colapso al punto medio).
- Especies con la misma altura oficial (Squirtle/Oshawott, Magikarp/Tentacool, Manaphy/Froakie) reciben el mismo `targetSize` — no es un bug, es empate legítimo por R2.
- El Pokémon seleccionado (cámara enfocada) reduce su velocidad pero no su tamaño ni su margen — el nuevo margen dinámico sigue aplicando igual en modo "focused".
- Modelos GLB reales (Squirtle, Psyduck, Gyarados) también deben recalcular su `targetSize` con la misma fórmula que los fallback, para que la comparación sea consistente entre las 15 especies (no solo las 12 sin GLB).

## 7. Impacto 3D/rendimiento

- Cambio es puramente de datos (`targetSize` en `pokemon.ts`) + lógica de clamp (`useRandomSwimming.ts`) + fórmula de escala (`ProceduralPokemonFallback.tsx`). No añade geometría, materiales ni draw calls nuevos.
- Reducir el tamaño de los Pokémon grandes (Lapras, Tentacruel, Blastoise, Greninja) reduce ligeramente el área de pantalla ocupada por sus mallas, sin impacto negativo en rendimiento — si acaso, mejora el fill-rate en móviles.
- No afecta el presupuesto de polígonos: las geometrías del fallback (cápsula + conos + esferas) no cambian su nivel de detalle, sólo su escala uniforme.
