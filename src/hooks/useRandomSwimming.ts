import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { PokemonData } from "../types/pokemon";
import { AQUARIUM_BOUNDS, FLOOR_Y, POKEMON_LIST } from "../data/pokemon";
import { ENVIRONMENT_ASSETS } from "../data/environmentAssets";
import {
  pushOutOfTunnelXZ,
  pushBodyOutOfTunnel,
  closestAxisPoint,
  TUNNEL_CLEAR_RADIUS,
} from "../behaviors/tunnelPath";
import { movementRotation } from "../utils/movementOrientation";

const MOVEMENT_START_DELAY = 1.7; // segundos de quietud inicial
const MIN_WALL_MARGIN = 0.3; // colchón fijo adicional sobre el radio del Pokémon
// ponytail: reducción global de velocidad pedida (-30%). Upgrade path: mover a config.
const SPEED_SCALE = 0.7;
// ponytail: barrido vertical extra para nadadores (caminadores colapsan Y vía bounds). Upgrade: por-pokémon.
const SWIM_VERTICAL_SWEEP = 0.45;

/**
 * Margen de seguridad contra paredes/piso/techo, proporcional al tamaño del Pokémon.
 * targetSize calibra un único eje (o el mayor, con sizeAxis 'max'); en el peor caso
 * el bounding box es un cubo de ese lado, cuya bounding sphere tiene radio
 * targetSize * sqrt(3)/2. Se usa ese radio (no targetSize/2) porque el Pokémon rota
 * libremente para encarar su dirección de nado, así que cualquier eje del mundo puede
 * terminar alineado con la diagonal más larga del modelo.
 */
function dynamicMargin(pokemon: PokemonData): number {
  return pokemon.model.targetSize * (Math.sqrt(3) / 2) + MIN_WALL_MARGIN;
}

/**
 * Margen por eje: además del margen dinámico por tamaño, suma el propio
 * centerOffset del modelo — normalizeGltfModel lo aplica como offset absoluto
 * (no escalado) dentro del group que sí sigue la curva de nado, así que la
 * malla renderizada puede quedar desplazada de group.position por ese valor
 * fijo sin importar qué tan chico sea targetSize. Sin esto, un Pokémon con
 * centerOffset.y grande (ej. Psyduck) podía terminar con la malla atravesando
 * el piso aunque group.position.y estuviera dentro de los bounds.
 */
function axisMargin(pokemon: PokemonData, axisIndex: 0 | 1 | 2): number {
  return (
    dynamicMargin(pokemon) + Math.abs(pokemon.model.centerOffset[axisIndex])
  );
}

/**
 * Radio de colisión entre Pokémon: la bounding sphere real del modelo (sin el
 * colchón +0.3 de `dynamicMargin`, pensado para paredes, no para otro Pokémon
 * móvil). Sumar el radio de A y B alcanza para que sus bounding spheres no se
 * solapen — no hace falta más margen entre dos criaturas.
 */
function collisionRadius(pokemon: PokemonData): number {
  return pokemon.model.targetSize * (Math.sqrt(3) / 2);
}

// Tabla estática id → radio de colisión: los otros Pokémon sólo exponen su
// group.position vía `allRefs` (no su PokemonData completo), así que el radio
// de cada uno se resuelve una sola vez contra el roster completo.
const COLLISION_RADIUS_BY_ID = new Map(
  POKEMON_LIST.map((p) => [p.id, collisionRadius(p)]),
);

/**
 * Cuerpos grandes/alargados (ver .agents/memory/bugs/pokemon-mutual-collision-passthrough.md):
 * tratarlos como esfera pura sobredimensiona su radio lateral (el ancho real del
 * cuerpo es mucho menor que su longitud), lo que hace que la distancia de
 * separación exigida no quepa en la franja horizontal disponible cerca de los
 * extremos del túnel. `girthRatio` (0-1) es cuánto se reduce el radio en la
 * dirección perpendicular al eje de avance propio; en la dirección de avance
 * se mantiene el radio completo (largo real del cuerpo). No es geometría exacta
 * de elipse, es una interpolación cos/lerp — suficiente para un sistema de
 * separación suave e iterativo como este.
 */
const GIRTH_RATIO_BY_ID = new Map<string, number>([
  ["gyarados", 0.55],
  ["lapras", 0.75],
  ["blastoise", 0.8],
]);

/**
 * Mismos 3 cuerpos: en vez de excluir el túnel solo por el centro (`pushOutOfTunnelXZ`),
 * usan `pushBodyOutOfTunnel` (sonda cabeza/cola a lo largo del eje de avance propio,
 * ya escrita en tunnelPath.ts pero sin usar) — su longitud real excede con margen lo
 * que cubre un único punto central, así que el centro puede estar "limpio" mientras
 * la cabeza o la cola siguen atravesando el vidrio en las curvas. halfLength es una
 * estimación en unidades de mundo, no una medición real del GLB — ajustar si se ve
 * corto (cabeza/cola aún atraviesan) o largo (empuja de más, se siente "flotando").
 */
const BODY_HALF_LENGTH_BY_ID = new Map<string, number>([
  ["gyarados", 1.8],
  ["lapras", 1.2],
  ["blastoise", 1.05],
]);

/** Radio efectivo de colisión en la dirección `dir` (unitario), según la orientación
 * propia del Pokémon (`forward`, guardado en userData cada frame). Sin anisotropía
 * configurada, o sin forward disponible aún, devuelve el radio esférico sin cambios. */
function effectiveRadius(
  id: string,
  baseRadius: number,
  forward: THREE.Vector3 | undefined,
  dir: THREE.Vector3,
): number {
  const girthRatio = GIRTH_RATIO_BY_ID.get(id);
  if (girthRatio === undefined || !forward) return baseRadius;
  const alignment = Math.abs(forward.dot(dir));
  return baseRadius * THREE.MathUtils.lerp(girthRatio, 1, alignment);
}

const tmpSeparation = new THREE.Vector3();
const tmpDir = new THREE.Vector3();

/**
 * Zonas de exclusión de decoración estática (ítem 2 de
 * .agents/memory/tasks/aquarium-collision-naturalness.md): cilindros XZ por
 * cada asset con collisionRadius. La posición de la zona replica el
 * desplazamiento que EnvironmentAssetModel aplica al renderizar
 * (pushOutOfTunnelXZ con margen 0.6) — usar la position cruda del data daba un
 * centro equivocado (wreck: data [-4.2,-2.6] vs real [-3.89,-1.36]).
 */
const DECOR_EXCLUSIONS = ENVIRONMENT_ASSETS.filter(
  (a) => a.collisionRadius !== undefined,
).map((a) => {
  const pos = new THREE.Vector3(...a.position);
  pushOutOfTunnelXZ(pos, 0.6);
  return { x: pos.x, z: pos.z, radius: a.collisionRadius! };
});

// Las zonas pueden solaparse entre sí (wreck/chest están a ~1.6 u): un push
// fuera de una puede meter dentro de la otra — mini-loop de relajación, mismo
// criterio que separateFromOthers (el spec anticipa este caso).
const DECOR_PUSH_ITERATIONS = 3;

const tmpDecorAxis = new THREE.Vector3();

/**
 * Empuja `pos` fuera de los cilindros de exclusión de la decoración (solo XZ,
 * mismo patrón que pushOutOfTunnelXZ). `margin` es el radio de colisión del
 * Pokémon en la dirección de cada zona (effectiveRadius anisotrópico para los
 * cuerpos largos: lateral reducido por girthRatio, longitudinal completo).
 *
 * Conflicto geométrico resuelto: las zonas lindan con el corredor del túnel
 * (el wreck quedó a ~2.0 del eje tras su propio push-out, y su radio de
 * exclusión 2.9 se mete dentro del corredor). Un push radial puro fuera de la
 * zona puede aterrizar dentro del corredor (medido: oshawott a -0.54 del
 * vidrio), y el push del túnel corre ANTES — su corrección se perdería. Si el
 * destino radial invade el corredor, se desliza al punto de intersección de
 * ambos círculos (zona ∩ corredor), que satisface las dos restricciones a la
 * vez; si no existen (casos degenerados), el push radial gana (prioridad:
 * no atravesar la decoración, el residual de túnel ya tiene tolerancia
 * documentada en pokemon-tunnel-clearance.spec.ts).
 */
function pushOutOfDecor(
  pos: THREE.Vector3,
  pokemon: PokemonData,
  forward: THREE.Vector3 | undefined,
): void {
  const baseRadius = collisionRadius(pokemon);
  const corridorMin = TUNNEL_CLEAR_RADIUS + dynamicMargin(pokemon);
  // UNA pasada por zona: re-empujar una posición ya corregida con el slide
  // de intersección acumula saltos geométricos (medido: posiciones explotadas
  // a x 151 con el loop interno anterior). La relajación real (push ↔ clamp)
  // vive en el caller, en useFrame.
  for (const zone of DECOR_EXCLUSIONS) {
    const dx = pos.x - zone.x;
    const dz = pos.z - zone.z;
    const distSq = dx * dx + dz * dz;
    if (distSq <= 1e-6) continue;
    // Dir NORMALIZADA para el margen anisotrópico: sin el divide, el dot con
    // un vector de magnitud = dist dispara alignment > 1 y el lerp infla el
    // margen (medido: margin 18.6 con baseRadius 3.52 → push a x 14).
    const margin = effectiveRadius(
      pokemon.id,
      baseRadius,
      forward,
      tmpDir.set(dx, 0, dz).divideScalar(Math.sqrt(distSq)),
    );
    const minDist = zone.radius + margin;
    if (distSq >= minDist * minDist) continue;

    const dist = Math.sqrt(distSq);
    let targetX = zone.x + (dx / dist) * minDist;
    let targetZ = zone.z + (dz / dist) * minDist;

    // ¿El destino radial invade el corredor del túnel? Deslizar a la
    // intersección de círculos zona-corredor (en XZ, alrededor del punto
    // del eje más cercano al destino).
    closestAxisPoint(new THREE.Vector3(targetX, pos.y, targetZ), tmpDecorAxis);
    const axDx = targetX - tmpDecorAxis.x;
    const axDz = targetZ - tmpDecorAxis.z;
    if (Math.hypot(axDx, axDz) < corridorMin) {
      // Intersección de C1=(zone, r1=minDist) con C2=(axisPoint, r2=corridorMin)
      const c2x = tmpDecorAxis.x - zone.x;
      const c2z = tmpDecorAxis.z - zone.z;
      const d = Math.hypot(c2x, c2z);
      if (d > 1e-4) {
        const a =
          (minDist * minDist - corridorMin * corridorMin + d * d) / (2 * d);
        const hSq = minDist * minDist - a * a;
        if (hSq >= 0) {
          const h = Math.sqrt(hSq);
          const bx = zone.x + (c2x / d) * a;
          const bz = zone.z + (c2z / d) * a;
          const px = -c2z / d;
          const pz = c2x / d;
          const p1 = { x: bx + px * h, z: bz + pz * h };
          const p2 = { x: bx - px * h, z: bz - pz * h };
          // De los dos puntos: el que quede dentro del tanque (con
          // márgenes grandes el más cercano puede ser exterior — medido:
          // p2 a x -6.7 arrastraba al grupo fuera y el clamp lo pegaba a
          // la pared). Si ambos fuera, el más cercano.
          const p1In =
            Math.abs(p1.x) < AQUARIUM_BOUNDS.x - 0.3 &&
            Math.abs(p1.z) < AQUARIUM_BOUNDS.z - 0.3;
          const p2In =
            Math.abs(p2.x) < AQUARIUM_BOUNDS.x - 0.3 &&
            Math.abs(p2.z) < AQUARIUM_BOUNDS.z - 0.3;
          let best: { x: number; z: number };
          if (p1In !== p2In) best = p1In ? p1 : p2;
          else
            best =
              Math.hypot(p1.x - pos.x, p1.z - pos.z) <=
              Math.hypot(p2.x - pos.x, p2.z - pos.z)
                ? p1
                : p2;
          targetX = best.x;
          targetZ = best.z;
        }
      }
    }
    pos.x = targetX;
    pos.z = targetZ;
  }
}

const tmpDecorProbe = new THREE.Vector3();

/**
 * Exclusión de decoración para cuerpos largos (mismo criterio que
 * pushBodyOutOfTunnel): además del centro (pushOutOfDecor), sondea cabeza y
 * cola a lo largo del eje de avance y aplica a `pos` la corrección necesaria
 * para que ninguna sonda quede dentro de una zona. Sin esto, el centro podía
 * estar "limpio" mientras la cola de Gyarados atravesaba el naufragio
 * (medido: centro a 2.04 del wreck con margen exigido 2.3).
 */
function pushBodyOutOfDecor(
  pos: THREE.Vector3,
  pokemon: PokemonData,
  forward: THREE.Vector3,
  halfLength: number,
): void {
  const baseRadius = collisionRadius(pokemon);
  for (const s of [-1, 1]) {
    tmpDecorProbe.copy(pos).addScaledVector(forward, halfLength * s);
    for (const zone of DECOR_EXCLUSIONS) {
      const dx = tmpDecorProbe.x - zone.x;
      const dz = tmpDecorProbe.z - zone.z;
      const distSq = dx * dx + dz * dz;
      if (distSq <= 1e-6) continue;
      const margin = effectiveRadius(
        pokemon.id,
        baseRadius,
        forward,
        tmpDir.set(dx, 0, dz).divideScalar(Math.sqrt(distSq)),
      );
      const minDist = zone.radius + margin;
      if (distSq >= minDist * minDist) continue;
      const dist = Math.sqrt(distSq);
      // Corrección de la sonda = (posición normalizada a minDist) - posición actual.
      const corrX = (dx / dist) * minDist - dx;
      const corrZ = (dz / dist) * minDist - dz;
      pos.x += corrX;
      pos.z += corrZ;
      tmpDecorProbe.x += corrX;
      tmpDecorProbe.z += corrZ;
    }
  }
}

// Varios vecinos solapados a la vez (ej. Gyarados entre Lapras y Vaporeon) necesitan
// más de una pasada para resolverse: corregir contra el primero puede meter al grupo
// dentro del radio del segundo. Iterar converge sin necesitar coordinación entre
// Pokémon (cada uno corre su propio useFrame, ninguno conoce el plan del otro).
const SEPARATION_ITERATIONS = 4;

/**
 * Empuja `group` fuera de cualquier otro Pokémon cuya bounding sphere se
 * solape con la propia. Sin esto, dos lazos de nado independientes (cada uno
 * ajeno a la posición del otro) podían cruzarse y las mallas se atravesaban
 * ("fantasmas"). Corrección repartida a la mitad porque el otro Pokémon
 * ejecuta la misma lógica en su propio frame y también se aparta.
 *
 * Reclampea a `bounds` (piso/techo/paredes seguros de ESTE Pokémon, ya
 * angostados por su propio margen de tamaño en `buildLoopCurve`) dentro de
 * cada iteración, no solo al final: para cuerpos grandes (Gyarados) cuyo
 * margen de tamaño ya colapsa su rango vertical propio a un solo valor
 * (`shrinkRange` devuelve min==max), empujar en Y sin reclampear enseguida
 * desperdicia iteraciones en una corrección que igual se va a descartar —
 * y si el clamp de Y solo corriera una vez al final (fuera del loop), cada
 * push en Y quedaría "guardado" varias iteraciones antes de descartarse,
 * dejando menos margen de iteración real para resolver por X/Z (que si
 * tienen margen). Reclampear en cada paso fuerza a que el presupuesto de
 * iteraciones se gaste en los ejes que sí tienen margen disponible.
 */
function separateFromOthers(
  group: THREE.Group,
  ownId: string,
  ownRadius: number,
  ownForward: THREE.Vector3,
  bounds: LoopBounds,
  allRefs: React.RefObject<Map<string, React.RefObject<THREE.Group | null>>>,
): void {
  for (let iter = 0; iter < SEPARATION_ITERATIONS; iter++) {
    let anyCorrection = false;
    for (const [otherId, otherRef] of allRefs.current) {
      if (otherId === ownId) continue;
      const otherGroup = otherRef.current;
      if (!otherGroup) continue;
      const otherRadius = COLLISION_RADIUS_BY_ID.get(otherId) ?? 0;
      tmpSeparation.subVectors(group.position, otherGroup.position);
      const dist = tmpSeparation.length();
      if (dist <= 0.001) continue;
      tmpDir.copy(tmpSeparation).divideScalar(dist);
      const otherForward = otherGroup.userData.forward as
        THREE.Vector3 | undefined;
      const minDist =
        effectiveRadius(ownId, ownRadius, ownForward, tmpDir) +
        effectiveRadius(otherId, otherRadius, otherForward, tmpDir);
      if (dist < minDist) {
        tmpSeparation.multiplyScalar(((minDist - dist) / dist) * 0.5);
        group.position.add(tmpSeparation);
        anyCorrection = true;
      }
    }
    if (!anyCorrection) break;
    group.position.x = THREE.MathUtils.clamp(
      group.position.x,
      bounds.minX,
      bounds.maxX,
    );
    group.position.y = THREE.MathUtils.clamp(
      group.position.y,
      bounds.minY,
      bounds.maxY,
    );
    group.position.z = THREE.MathUtils.clamp(
      group.position.z,
      bounds.minZ,
      bounds.maxZ,
    );
  }
}

/** Aplica el margen a un rango [min, max]; si se invierte, colapsa al punto medio original. */
function shrinkRange(
  min: number,
  max: number,
  margin: number,
): [number, number] {
  const shrunkMin = min + margin;
  const shrunkMax = max - margin;
  if (shrunkMin >= shrunkMax) {
    const mid = (min + max) / 2;
    return [mid, mid];
  }
  return [shrunkMin, shrunkMax];
}

type LoopBounds = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
};

/** Bounds exteriores del Pokémon angostados por su propio margen de tamaño por eje. */
function loopBoundsOf(pokemon: PokemonData): LoopBounds {
  const b = pokemon.movement.bounds;
  const outer = b ?? [
    -AQUARIUM_BOUNDS.x,
    AQUARIUM_BOUNDS.x,
    FLOOR_Y,
    AQUARIUM_BOUNDS.y,
    -AQUARIUM_BOUNDS.z,
    AQUARIUM_BOUNDS.z,
  ];
  const [minX, maxX] = shrinkRange(outer[0], outer[1], axisMargin(pokemon, 0));
  const [minY, maxY] = shrinkRange(outer[2], outer[3], axisMargin(pokemon, 1));
  const [minZ, maxZ] = shrinkRange(outer[4], outer[5], axisMargin(pokemon, 2));
  return { minX, maxX, minY, maxY, minZ, maxZ };
}

/**
 * Los 3 cuerpos grandes (mismos de GIRTH_RATIO_BY_ID) tienden a converger en la
 * misma franja horizontal angosta cerca de los extremos del túnel (ver bug doc):
 * escalonar el centro de su lazo en Z reduce cuánto tiempo pasan cerca unos de
 * otros, sin cambiar el tamaño de sus lazos. Mismo patrón que `phase`/`spin`
 * (variación determinística por especie), no una física nueva.
 */
const Z_BAND_OFFSET_BY_ID = new Map<string, number>([
  ["gyarados", -1.4],
  ["lapras", 1.4],
  ["blastoise", 0.9],
]);

/**
 * Rango [min, max] donde puede vivir el centro del lazo dentro de `bounds`:
 * deja un cuarto de half-range de cada lado para que la elipse quepa.
 */
function centerRangeOf(b: LoopBounds): {
  cx: [number, number];
  cy: [number, number];
  cz: [number, number];
} {
  const halfX = (b.maxX - b.minX) / 2;
  const halfY = (b.maxY - b.minY) / 2;
  const halfZ = (b.maxZ - b.minZ) / 2;
  return {
    cx: [b.minX + halfX * 0.25, b.maxX - halfX * 0.25],
    cy: [b.minY + halfY * 0.25, b.maxY - halfY * 0.25],
    cz: [b.minZ + halfZ * 0.25, b.maxZ - halfZ * 0.25],
  };
}

/**
 * Espaciado determinístico de centros de lazo (ver
 * .agents/memory/tasks/aquarium-collision-naturalness.md, ítem 1): los centros
 * calculados solo desde `initialPosition` quedaban numéricamente cerca entre sí
 * (17/105 pares a <3.2), y el amontonamiento observado ("Seguir a Gyarados")
 * concentraba esos pares en las mismas franjas libres del túnel.
 *
 * Se computa UNA vez a nivel de módulo, no por frame. Algoritmo greedy en orden
 * de `pokemon.number`: cada candidato se empuja lejos de los ya colocados hasta
 * estar a MIN_CENTER_DISTANCE, reclampeando a su propio rango de centro DENTRO
 * de cada iteración (mismo criterio que `separateFromOthers`: sin el clamp
 * interno, el push radial se gasta en ejes que el bounds igual revierte).
 * Pre-clamp del initialPosition (con zBand aplicado) para que el espaciado
 * arranque desde donde el centro realmente vivirá. No garantía dura — mejora
 * estadística; el residual lo absorbe `separateFromOthers` en runtime.
 */
const MIN_CENTER_DISTANCE = 3.2;
const SPACING_ITERATIONS = 8;
/**
 * Cap global del radio de lazo en X: sin él, `halfX * 0.7` con bounds anchos
 * daba radios de hasta ~4.6 (casi todo el tanque), y el espaciado de centros
 * no se traducía en distribución real — los lazos igual se cruzaban lejos de
 * sus centros (ver medición en la bug doc de este fix). 2.6 mantiene cada
 * lazo en la vecindad de su centro espaciado sin vaciar el resto del tanque
 * (14 lazos de ~5.2 de diámetro cubren los 12.4×7.6 interiores).
 */
const MAX_LOOP_RADIUS_X = 2.2;
/**
 * Caminadores de arena (bounds con Y colapsado: squirtle/psyduck/oshawott/
 * froakie/manaphy): comparten un único plano, sin separación vertical posible —
 * el cruce de lazos ahí era el peor del diagnóstico (NN 0.05-0.9). Radio menor
 * mantiene cada lazo alrededor de su centro espaciado; son criaturas chicas
 * caminando, el rango reducido no se percibe como menos vivo (bob + waits +
 * boneSway siguen activos).
 */
const WALKER_MAX_LOOP_RADIUS_X = 1.4;
const COLLAPSED_Y_RANGE = 0.5;

/** Cap X del radio de lazo para esta especie (caminadores vs nadadores). */
function loopRadiusCapX(pokemon: PokemonData): number {
  const b = pokemon.movement.bounds;
  return b !== undefined && b[3] - b[2] < COLLAPSED_Y_RANGE
    ? WALKER_MAX_LOOP_RADIUS_X
    : MAX_LOOP_RADIUS_X;
}

/**
 * ¿El centro sigue dentro de alguna zona de decoración (a zone.radius + loopR)?
 * Criterio de "atrapado" para rescueTrappedCenter.
 */
function centerTrappedInZone(
  pokemon: PokemonData,
  candidate: THREE.Vector3,
): boolean {
  const loopR = loopRadiusCapX(pokemon);
  return DECOR_EXCLUSIONS.some(
    (zone) =>
      Math.hypot(candidate.x - zone.x, candidate.z - zone.z) <
      zone.radius + loopR - 0.01,
  );
}

/**
 * Rescate de centros atrapados (caso borde del spec ítem 2): cuando TODO el
 * rango de movimiento de un Pokémon queda dentro de una zona de decoración
 * (medido: oshawott, cuyo lazo entero caía dentro de la zona del naufragio),
 * el push radial + clamp oscila contra la pared sin escapar (el push siempre
 * apunta radial). Búsqueda angular determinística sobre el borde de la zona:
 * el primer ángulo (de 24) que quede dentro del rango del centro y fuera de
 * TODAS las zonas, más cercano a la posición original, gana.
 */
function rescueTrappedCenter(
  pokemon: PokemonData,
  candidate: THREE.Vector3,
  original: THREE.Vector3,
  cx: [number, number],
  cz: [number, number],
): void {
  const loopR = loopRadiusCapX(pokemon);
  let best: THREE.Vector3 | null = null;
  let bestDist = Infinity;
  for (const zone of DECOR_EXCLUSIONS) {
    const need = zone.radius + loopR;
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const px = zone.x + Math.cos(ang) * need;
      const pz = zone.z + Math.sin(ang) * need;
      if (px < cx[0] || px > cx[1] || pz < cz[0] || pz > cz[1]) continue;
      const insideOther = DECOR_EXCLUSIONS.some(
        (o) => Math.hypot(px - o.x, pz - o.z) < o.radius + loopR - 0.01,
      );
      if (insideOther) continue;
      const d = Math.hypot(px - original.x, pz - original.z);
      if (d < bestDist) {
        bestDist = d;
        best = new THREE.Vector3(px, candidate.y, pz);
      }
    }
  }
  if (best) candidate.copy(best);
}

/**
 * Rescate de centros amontonados: cuando el equilibrio de la relajación
 * (espaciado vs zonas vs proyección del corredor) colapsa un centro contra
 * otro ya colocado (medido: greninja y vaporeon a 0.1 entre sí — el push 3D
 * entre ellos apunta casi puramente vertical, satura contra el clamp de Y y
 * nunca resuelve), la búsqueda greedy secuencial no puede arreglarlo localmente.
 * Grilla determinística 7×7 sobre el rango del centro: el punto factible
 * (≥MIN_CENTER_DISTANCE de todos los colocados, fuera de zonas y corredor)
 * más cercano a la posición original gana.
 */
function rescueCrowdedCenter(
  pokemon: PokemonData,
  candidate: THREE.Vector3,
  original: THREE.Vector3,
  placed: THREE.Vector3[],
  cx: [number, number],
  cz: [number, number],
): void {
  const loopR = loopRadiusCapX(pokemon);
  const longBody = BODY_HALF_LENGTH_BY_ID.has(pokemon.id);
  const corridorMargin = TUNNEL_CLEAR_RADIUS + dynamicMargin(pokemon) + loopR;
  let best: THREE.Vector3 | null = null;
  let bestCost = Infinity;
  // Fallback mejor-esfuerzo: con 14 centros ya colocados + exclusiones, un
  // punto factible perfecto puede no existir (medido: greninja, último en
  // orden de number, sin ningún punto a ≥3.2 de todos) — maximizar la
  // distancia mínima a los colocados al menos rompe la coincidencia exacta.
  let fallback: THREE.Vector3 | null = null;
  let fallbackMinDist = -Infinity;
  for (let gx = 0; gx <= 6; gx++) {
    for (let gz = 0; gz <= 6; gz++) {
      const px = cx[0] + ((cx[1] - cx[0]) * gx) / 6;
      const pz = cz[0] + ((cz[1] - cz[0]) * gz) / 6;
      const probe = new THREE.Vector3(px, candidate.y, pz);
      const minDist = placed.length
        ? Math.min(...placed.map((pos) => probe.distanceTo(pos)))
        : Infinity;
      const inZone = DECOR_EXCLUSIONS.some(
        (z) => Math.hypot(px - z.x, pz - z.z) < z.radius + loopR,
      );
      const corridorOk =
        longBody || closestAxisPoint(probe, tmpDecorAxis) >= corridorMargin;
      // El fallback respeta zonas Y corredor (sin esto elegía el centro del
      // wreck o el bolsón del extremo del corredor: "lejos de todos" porque
      // todos los evitan — y de ahí nacían los amontonamientos del borde).
      if (!inZone && corridorOk && minDist > fallbackMinDist) {
        fallbackMinDist = minDist;
        fallback = probe.clone();
      }
      if (!corridorOk) continue;
      if (inZone) continue;
      if (minDist < MIN_CENTER_DISTANCE) continue;
      const cost = probe.distanceTo(original);
      if (cost < bestCost) {
        bestCost = cost;
        best = probe;
      }
    }
  }
  if (best) candidate.copy(best);
  else if (fallback && fallbackMinDist > 0.5) candidate.copy(fallback);
}

function computeSpacedCenters(list: PokemonData[]): Map<string, THREE.Vector3> {
  const ranges = new Map<
    string,
    { cx: [number, number]; cy: [number, number]; cz: [number, number] }
  >();
  const pre = new Map<string, THREE.Vector3>();
  for (const p of list) {
    const { cx, cy, cz } = centerRangeOf(loopBoundsOf(p));
    ranges.set(p.id, { cx, cy, cz });
    const ip = p.model.initialPosition;
    // Perturbación determinística por especie: dos Pokémon con constraints
    // casi idénticos (vaporeon/greninja: spawns vecinos en el oeste, misma
    // proyección al borde del corredor) convergían al MISMO centro (medido:
    // 0.1 de distancia). El hash por number separa sus puntos de entrada.
    const jitterX = ((p.number % 5) - 2) * 0.5;
    const jitterZ = ((p.number % 3) - 1) * 0.6;
    pre.set(
      p.id,
      new THREE.Vector3(
        THREE.MathUtils.clamp(ip[0] + jitterX, cx[0], cx[1]),
        THREE.MathUtils.clamp(ip[1], cy[0], cy[1]),
        THREE.MathUtils.clamp(
          ip[2] + (Z_BAND_OFFSET_BY_ID.get(p.id) ?? 0) + jitterZ,
          cz[0],
          cz[1],
        ),
      ),
    );
  }

  const placed: THREE.Vector3[] = [];
  const result = new Map<string, THREE.Vector3>();
  for (const p of [...list].sort((a, b) => a.number - b.number)) {
    const candidate = pre.get(p.id)!.clone();
    const { cx, cy, cz } = ranges.get(p.id)!;
    const original = candidate.clone();
    const loopR = loopRadiusCapX(p);
    // Las zonas de decoración participan del espaciado como "vecinos fijos"
    // (distancia mínima zone.radius + loopR, XZ): así no hay pelea de orden
    // entre "exclusión estática última" (re-aplastaba centros distintos al
    // mismo punto del borde del corredor — medido: greninja y vaporeon con
    // centros idénticos) y "espaciado última" (metía centros dentro de zonas
    // — medido: gyarados a 1.9u del centro del wreck). Un solo mecanismo de
    // relajación resolve ambos. Margen de CENTRO sin radio de colisión de
    // malla (colR ~3.5 para Gyarados exiliaba a los grandes a un rincón):
    // el clearance real de malla lo garantiza pushOutOfDecor por frame con
    // margen anisotrópico; el centro solo necesita evitar el solape crónico.
    // El túnel se excluye aparte (cápsula, no punto): los cuerpos largos se
    // lo saltan — su margen los exiliaría; sus sondas por frame lo manejan.
    const zoneNeighbors = DECOR_EXCLUSIONS.map((z) => ({
      x: z.x,
      z: z.z,
      r: z.radius + loopR,
    }));
    const longBody = BODY_HALF_LENGTH_BY_ID.has(p.id);
    for (let round = 0; round < 3; round++) {
      const before = candidate.clone();
      if (!longBody) pushOutOfTunnelXZ(candidate, dynamicMargin(p) + loopR);
      for (let iter = 0; iter < SPACING_ITERATIONS; iter++) {
        let moved = false;
        for (const pos of placed) {
          const diff = candidate.clone().sub(pos);
          const d = diff.length();
          if (d <= 0.001 || d >= MIN_CENTER_DISTANCE) continue;
          // Degeneración vertical: dos centros casi coincidentes en XZ hacen
          // que el push 3D apunte casi puramente a +Y, sature contra el clamp
          // de Y y nunca resuelva (medido: vaporeon/grenindo a 0.1 entre sí
          // indefinidamente). Componente horizontal ~0 → dirección horizontal
          // determinística por hash del number.
          if (Math.hypot(diff.x, diff.z) < 0.05) {
            const ang = p.number * 2.39996; // ángulo dorado
            diff.set(Math.cos(ang), 0, Math.sin(ang));
          }
          candidate.add(
            diff.multiplyScalar((MIN_CENTER_DISTANCE - d) / diff.length()),
          );
          moved = true;
        }
        for (const zone of zoneNeighbors) {
          const dx = candidate.x - zone.x;
          const dz = candidate.z - zone.z;
          const dSq = dx * dx + dz * dz;
          if (dSq > 1e-6 && dSq < zone.r * zone.r) {
            const d = Math.sqrt(dSq);
            candidate.x = zone.x + (dx / d) * zone.r;
            candidate.z = zone.z + (dz / d) * zone.r;
            moved = true;
          }
        }
        candidate.x = THREE.MathUtils.clamp(candidate.x, cx[0], cx[1]);
        candidate.y = THREE.MathUtils.clamp(candidate.y, cy[0], cy[1]);
        candidate.z = THREE.MathUtils.clamp(candidate.z, cz[0], cz[1]);
        if (!moved) break;
      }
      if (candidate.distanceToSquared(before) < 1e-8) break;
    }
    // Rescate si TODO el rango quedó dentro de una zona (push radial oscila
    // contra la pared sin escapar — ver rescueTrappedCenter) o amontonado
    // contra otro centro (ver rescueCrowdedCenter).
    if (centerTrappedInZone(p, candidate)) {
      rescueTrappedCenter(p, candidate, original, cx, cz);
    }
    if (
      placed.some(
        (pos) => candidate.distanceTo(pos) < MIN_CENTER_DISTANCE * 0.5,
      )
    ) {
      rescueCrowdedCenter(p, candidate, original, placed, cx, cz);
    }
    placed.push(candidate);
    result.set(p.id, candidate);
  }
  return result;
}

const SPACED_CENTERS = computeSpacedCenters(POKEMON_LIST);

/** Pasarela circular: cada Pokémon recorre un lazo cerrado propio alrededor de su posición inicial. */
function buildLoopCurve(pokemon: PokemonData): {
  curve: THREE.CatmullRomCurve3;
  bounds: LoopBounds;
} {
  const bounds = loopBoundsOf(pokemon);
  // Centro de la curva = centro espaciado por especie (SPACED_CENTERS, calculado
  // una vez a nivel de módulo desde el initialPosition pre-clampeado). No usar
  // midpoint directo (centraliza a todos en el origen → escena vacía). No usar
  // initialPosition puro (spawn fuera de bounds → elipse saturada contra pared →
  // tangente inestable → jitter > 90°).
  const center = (
    SPACED_CENTERS.get(pokemon.id) ??
    new THREE.Vector3(...pokemon.model.initialPosition)
  ).clone();
  const seed = pokemon.number;
  const spin = seed % 2 === 0 ? 1 : -1;
  const halfX = (bounds.maxX - bounds.minX) / 2;
  const halfY = (bounds.maxY - bounds.minY) / 2;
  const halfZ = (bounds.maxZ - bounds.minZ) / 2;
  // ponytail: clampea radios al half-width disponible (defensivo vs bounds
  // angostos como Goldeen Y). Saturación contra pared → tangente inestable.
  const radiusX = Math.min(
    2.2 + (seed % 5) * 0.8,
    halfX * 0.7,
    loopRadiusCapX(pokemon),
  );
  const radiusZ = Math.min(radiusX * (0.55 + (seed % 3) * 0.15), halfZ * 0.7);
  // ponytail: amplitud Y clampeada al half-height (defensivo vs bounds angostos
  // como Goldeen). Aplicar SWIM_VERTICAL_SWEEP sobre radiusX producía saturación
  // de puntos Y contra techo/piso → misma clase de jitter que Froakie en X/Z.
  const ampY = Math.min(radiusX * SWIM_VERTICAL_SWEEP, halfY * 0.6);
  const phase = (seed % 7) * 0.6;

  const points: THREE.Vector3[] = [];
  const segments = 10;
  // i < segments (no <=): con closed:true, CatmullRomCurve3 ya conecta el último
  // punto de vuelta al primero. Incluir un punto extra en angle=2π (idéntico al de
  // angle=0) crea un segmento de longitud cero en el cierre — un caso degenerado
  // clásico de Catmull-Rom que dispara una tangente inestable justo en la costura,
  // percibido como un salto/temblor una vez por vuelta.
  for (let i = 0; i < segments; i++) {
    const angle = spin * ((i / segments) * Math.PI * 2) + phase;
    // ponytail: XZ elipse base. Y con freq=2 (entero) → periódico con la
    // curva cerrada (CatmullRom closed=true) → sin discontinuidad en el seam.
    // Freq no entero (0.5, 1.5) rompe la periodicidad y dispara jitter de
    // orientación > 90° en la costura.
    points.push(
      new THREE.Vector3(
        THREE.MathUtils.clamp(
          center.x + Math.cos(angle) * radiusX,
          bounds.minX,
          bounds.maxX,
        ),
        THREE.MathUtils.clamp(
          center.y + Math.sin(angle * 2 + phase) * ampY,
          bounds.minY,
          bounds.maxY,
        ),
        THREE.MathUtils.clamp(
          center.z + Math.sin(angle) * radiusZ,
          bounds.minZ,
          bounds.maxZ,
        ),
      ),
    );
  }
  // Catmull-Rom es una curva de interpolación: puede sobrepasar (overshoot) el casco
  // convexo de sus puntos de control entre segmentos, aunque cada punto esté clampeado.
  // El clamp final por frame (más abajo) es la garantía real de que no cruce paredes/piso.
  return { curve: new THREE.CatmullRomCurve3(points, true), bounds };
}

export function useRandomSwimming(
  groupRef: React.RefObject<THREE.Group | null>,
  pokemon: PokemonData,
  selected: boolean,
  reducedMotion: boolean,
  allRefs: React.RefObject<Map<string, React.RefObject<THREE.Group | null>>>,
) {
  const stateRef = useRef<{
    waitUntil: number;
    time: number;
    curve: THREE.CatmullRomCurve3 | null;
    bounds: LoopBounds | null;
    curveTime: number;
    curveDuration: number;
  } | null>(null);

  if (stateRef.current === null) {
    stateRef.current = {
      waitUntil: MOVEMENT_START_DELAY + (pokemon.number % 7) * 0.08,
      time: 0,
      curve: null,
      bounds: null,
      curveTime: 0,
      curveDuration: 10,
    };
  }

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const s = stateRef.current;
    if (!s) return;
    const m = pokemon.movement;
    s.time += delta;

    if (s.time < s.waitUntil) return;

    const speedFactor = selected ? 0.35 : 1;
    const bobFactor = selected ? 0.4 : reducedMotion ? 0.3 : 1;

    if (!s.curve) {
      const built = buildLoopCurve(pokemon);
      s.curve = built.curve;
      s.bounds = built.bounds;
      s.curveDuration = Math.max(
        4,
        s.curve.getLength() / (m.speed * SPEED_SCALE),
      );
    }

    s.curveTime += delta * speedFactor;
    const t = (s.curveTime % s.curveDuration) / s.curveDuration;
    const pos = s.curve.getPointAt(t);
    const b = s.bounds!;

    group.position.set(
      THREE.MathUtils.clamp(pos.x, b.minX, b.maxX),
      THREE.MathUtils.clamp(pos.y, b.minY, b.maxY),
      THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ),
    );

    // Orientación: yaw desde tangente aplastado a XZ. Pitch reintroducía
    // micro-jitter en curvas con Y no trivial (Froakie), mantenido apagado.
    const tangent = s.curve.getTangentAt(t).normalize();
    const flatTangent = new THREE.Vector3(tangent.x, 0, tangent.z);
    const facing =
      flatTangent.lengthSq() > 0.0001 ? flatTangent.normalize() : tangent;
    // ponytail: clamp delta para evitar saltos de orientación cuando el frame
    // tarda mucho (lag / tab descartado). delta sin clampear → slerp factor
    // cerca de 1 → snap completo entre muestras de 80ms → jitter > 90°.
    const clampedDelta = Math.min(delta, 1 / 30);
    group.quaternion.slerp(
      movementRotation(facing, pokemon.model.forwardAxis),
      Math.min(1, m.turnSpeed * 0.5 * clampedDelta),
    );
    group.position.y = THREE.MathUtils.clamp(
      group.position.y +
        Math.sin(s.time * m.bobFrequency) *
          m.bobAmplitude *
          bobFactor *
          delta *
          2,
      b.minY,
      b.maxY,
    );

    // Guardado para que OTROS Pokémon (en su propio useFrame) puedan leer esta
    // orientación al calcular su radio de colisión anisotrópico (ver GIRTH_RATIO_BY_ID).
    // facing es un Vector3 nuevo este frame (no reciclado), así que guardar la
    // referencia es seguro.
    group.userData.forward = facing;

    // Separación entre Pokémon: ningún lazo de nado conoce a los demás por sí solo.
    separateFromOthers(
      group,
      pokemon.id,
      collisionRadius(pokemon),
      facing,
      b,
      allRefs,
    );

    const halfLength = BODY_HALF_LENGTH_BY_ID.get(pokemon.id);
    if (halfLength !== undefined) {
      // Cuerpos largos: sondea cabeza/cola, puede mover también en Y — reclamp
      // de los 3 ejes (no solo X/Z como el resto).
      pushBodyOutOfTunnel(group, halfLength, dynamicMargin(pokemon));
      group.position.x = THREE.MathUtils.clamp(
        group.position.x,
        b.minX,
        b.maxX,
      );
      group.position.y = THREE.MathUtils.clamp(
        group.position.y,
        b.minY,
        b.maxY,
      );
      group.position.z = THREE.MathUtils.clamp(
        group.position.z,
        b.minZ,
        b.maxZ,
      );
      // Decor con relajación iterativa (mismo criterio que separateFromOthers):
      // una sola pasada + clamp después dejaba el push pisado por el clamp
      // (gyarados devuelto a su minX, dentro de la zona del wreck), y sin
      // clamp el margen grande de los cuerpos largos lo sacaba del tanque
      // (medido X 8.35). Alternar push↔clamp converge al vértice del bounds
      // más lejano de la zona — factible para ambas restricciones.
      for (let i = 0; i < DECOR_PUSH_ITERATIONS; i++) {
        const before = group.position.x + group.position.z;
        pushOutOfDecor(group.position, pokemon, facing);
        pushBodyOutOfDecor(group.position, pokemon, facing, halfLength);
        group.position.x = THREE.MathUtils.clamp(
          group.position.x,
          b.minX,
          b.maxX,
        );
        group.position.y = THREE.MathUtils.clamp(
          group.position.y,
          b.minY,
          b.maxY,
        );
        group.position.z = THREE.MathUtils.clamp(
          group.position.z,
          b.minZ,
          b.maxZ,
        );
        if (Math.abs(group.position.x + group.position.z - before) < 0.001)
          break;
      }
    } else {
      // Exclusión del túnel para el resto: nada dentro del corredor horizontal.
      pushOutOfTunnelXZ(group.position, dynamicMargin(pokemon));
      group.position.x = THREE.MathUtils.clamp(
        group.position.x,
        b.minX,
        b.maxX,
      );
      group.position.z = THREE.MathUtils.clamp(
        group.position.z,
        b.minZ,
        b.maxZ,
      );
      // Decor con la misma relajación iterativa que los cuerpos largos.
      for (let i = 0; i < DECOR_PUSH_ITERATIONS; i++) {
        const before = group.position.x + group.position.z;
        pushOutOfDecor(group.position, pokemon, facing);
        group.position.x = THREE.MathUtils.clamp(
          group.position.x,
          b.minX,
          b.maxX,
        );
        group.position.z = THREE.MathUtils.clamp(
          group.position.z,
          b.minZ,
          b.maxZ,
        );
        if (Math.abs(group.position.x + group.position.z - before) < 0.001)
          break;
      }
    }
  });
}
