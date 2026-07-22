# Bug: pokemon-swim-jitter

## Síntoma
"A veces los personajes tiemblan" durante el nado (reportado por el usuario, sin captura específica).

## Causa raíz confirmada
Tres problemas independientes en `src/hooks/useRandomSwimming.ts`, medidos con un script Playwright headless que muestrea `group.quaternion` en cada `requestAnimationFrame` y calcula el ángulo entre cuaterniones consecutivos (`2·acos(|dot|)`), sobre los 15 Pokémon durante ~4-5s de nado normal:

**Estado inicial (antes de cualquier fix): saltos de hasta 174°/frame** (Lapras), 153° (Squirtle), 154° (Magikarp) — un giro instantáneo casi completo en un solo frame, perceptible como un "salto" o "temblor" violento.

1. **Mezcla de quaternion y Euler en el mismo objeto** (línea eliminada: `group.rotation.z = Math.sin(...)`). Después de `group.quaternion.slerp(...)`, escribir directamente `group.rotation.z` fuerza a three.js a descomponer el quaternion a Euler XYZ, reemplazar solo el componente Z, y recomponerlo — inestable cerca de gimbal lock. **Verificado quitando la línea**: los saltos máximos bajaron de 150-174° a 20-58°/frame.

2. **Auto-intersección 3D del lazo de nado**: el eje Y de los puntos de control usaba `sin(angle*2 + phase)` mientras X/Z usaban `sin(angle)`/`cos(angle)` — Y completaba dos oscilaciones por cada vuelta de X/Z, generando una trayectoria en forma de "ocho" que se cruza a sí misma. Catmull-Rom no puede interpolar suavemente cerca de un cruce. **Verificado** cambiando a `sin(angle + phase)` (misma frecuencia que X/Z): mejora modesta pero consistente (ej. Froakie 55.9°→41.5°).

3. **Punto de cierre duplicado en la curva cerrada** (causa raíz principal del resto): el loop generaba puntos para `i = 0..segments` (7 puntos), pero `angle` en `i=0` e `i=segments` corresponden al mismo ángulo (`0` y `2π`), y `CatmullRomCurve3(points, true)` con `closed: true` ya conecta el último punto de vuelta al primero automáticamente. El punto duplicado crea un segmento de longitud cero justo en la costura del lazo — un caso degenerado clásico de Catmull-Rom que dispara una tangente inestable ahí. Confirmado matemáticamente calculando a mano los puntos de control de Froakie (seed=656): el punto en `i=0` y `i=6` son geométricamente idénticos tras el clamp (`x=-7.1285` clampeado a `-6.397` en ambos). **Verificado** cambiando el loop a `i = 0..segments-1` (sin `<=`): mejora sustancial (Froakie 41.5°→21.7°, Toxapex 18.9°→5.7°, Tentacool 19.9°→7.9°).

4. **Resolución de la curva** (`segments = 6`, solo 6-7 puntos de control): aumentar a `10` redujo aún más los saltos (Squirtle 42.8°→30.5°, Magikarp 40.2°→28.1°, Gyarados 19.1°→14.2°).

**Estado final: saltos máximos entre 5.7° y 33.2°/frame** (~5x reducción respecto al estado inicial), sin ningún salto por encima de 65°.

## Hipótesis descartadas
1. **Dirección derivada del desplazamiento real frame-a-frame** (`nextPos - currentPos`) en vez de la tangente de la curva — descartada: empeoró los resultados (Squirtle 35.8°→62.1°, Magikarp 40.1°→64.5°). El clamp independiente por eje (X/Y/Z clampeados por separado) introduce "quiebres" en la posición que se amplifican al derivar dirección por diferencia finita.
2. **Suavizado por media móvil exponencial (EMA)** sobre la dirección — descartada: sin mejora medible sobre la tangente sin filtrar (algunos valores mejor, otros peor, sin patrón claro). El ruido no era de alta frecuencia filtrable, sino un salto real y sostenido en la tangente subyacente cerca de la costura degenerada (causa #3, resuelta directamente).

## Fix aplicado
`src/hooks/useRandomSwimming.ts`:
- Eliminada la línea `group.rotation.z = ...` (bamboleo de cuerpo completo por Euler directo).
- `sin(angle * 2 + phase)` → `sin(angle + phase)` en el cálculo de Y de los puntos de control.
- Loop de generación de puntos: `for (i = 0; i <= segments; i++)` → `for (i = 0; i < segments; i++)` (sin punto de cierre duplicado).
- `segments`: `6` → `10`.

## Criterios de validación
- Test e2e nuevo (`tests/e2e/pokemon-swim-jitter.spec.ts`): muestrea el quaternion de los 15 Pokémon cada ~80ms durante ~3.2s y falla si algún salto entre muestras supera 90° (umbral generoso — muy por debajo de los 150-174° del estado roto, muy por encima de los 5.7-33.2° del estado corregido). Pasa en desktop y mobile.
- Suite e2e completa (32 tests): sin regresiones.
- `npm run typecheck`, `npm run lint`, `npm run build`: limpios.

## Regresión a vigilar
- El bamboleo de cuerpo completo (`rotation.z` sinusoidal) se eliminó por completo, no se reemplazó — el nado perdió ese pequeño balanceo cosmético (~±3°). Si se quiere recuperar, debe implementarse componiendo una rotación adicional al quaternion objetivo (no escribiendo `.rotation.z` directamente) para no reintroducir el mismo bug.
- El residual de 5.7-33.2°/frame no se investigó especie por especie a fondo — si en el futuro se agregan más Pokémon con `movement.bounds` muy angostos cerca de una pared, vale la pena repetir esta medición para esa especie puntual (los outliers actuales — Squirtle, Magikarp, Froakie — están cerca de paredes o tienen `turnSpeed` más alto).
