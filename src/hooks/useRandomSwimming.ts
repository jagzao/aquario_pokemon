import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { PokemonData } from '../types/pokemon'
import { AQUARIUM_BOUNDS, FLOOR_Y, POKEMON_LIST } from '../data/pokemon'
import { pushOutOfTunnelXZ, pushBodyOutOfTunnel } from '../behaviors/tunnelPath'
import { movementRotation } from '../utils/movementOrientation'

const MOVEMENT_START_DELAY = 1.7 // segundos de quietud inicial
const MIN_WALL_MARGIN = 0.3 // colchón fijo adicional sobre el radio del Pokémon
// ponytail: reducción global de velocidad pedida (-30%). Upgrade path: mover a config.
const SPEED_SCALE = 0.7
// ponytail: barrido vertical extra para nadadores (caminadores colapsan Y vía bounds). Upgrade: por-pokémon.
const SWIM_VERTICAL_SWEEP = 0.45

/**
 * Margen de seguridad contra paredes/piso/techo, proporcional al tamaño del Pokémon.
 * targetSize calibra un único eje (o el mayor, con sizeAxis 'max'); en el peor caso
 * el bounding box es un cubo de ese lado, cuya bounding sphere tiene radio
 * targetSize * sqrt(3)/2. Se usa ese radio (no targetSize/2) porque el Pokémon rota
 * libremente para encarar su dirección de nado, así que cualquier eje del mundo puede
 * terminar alineado con la diagonal más larga del modelo.
 */
function dynamicMargin(pokemon: PokemonData): number {
  return pokemon.model.targetSize * (Math.sqrt(3) / 2) + MIN_WALL_MARGIN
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
  return dynamicMargin(pokemon) + Math.abs(pokemon.model.centerOffset[axisIndex])
}

/**
 * Radio de colisión entre Pokémon: la bounding sphere real del modelo (sin el
 * colchón +0.3 de `dynamicMargin`, pensado para paredes, no para otro Pokémon
 * móvil). Sumar el radio de A y B alcanza para que sus bounding spheres no se
 * solapen — no hace falta más margen entre dos criaturas.
 */
function collisionRadius(pokemon: PokemonData): number {
  return pokemon.model.targetSize * (Math.sqrt(3) / 2)
}

// Tabla estática id → radio de colisión: los otros Pokémon sólo exponen su
// group.position vía `allRefs` (no su PokemonData completo), así que el radio
// de cada uno se resuelve una sola vez contra el roster completo.
const COLLISION_RADIUS_BY_ID = new Map(POKEMON_LIST.map((p) => [p.id, collisionRadius(p)]))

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
  ['gyarados', 0.55],
  ['lapras', 0.75],
  ['blastoise', 0.8],
])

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
  ['gyarados', 1.8],
  ['lapras', 1.2],
  ['blastoise', 1.05],
])

/** Radio efectivo de colisión en la dirección `dir` (unitario), según la orientación
 * propia del Pokémon (`forward`, guardado en userData cada frame). Sin anisotropía
 * configurada, o sin forward disponible aún, devuelve el radio esférico sin cambios. */
function effectiveRadius(id: string, baseRadius: number, forward: THREE.Vector3 | undefined, dir: THREE.Vector3): number {
  const girthRatio = GIRTH_RATIO_BY_ID.get(id)
  if (girthRatio === undefined || !forward) return baseRadius
  const alignment = Math.abs(forward.dot(dir))
  return baseRadius * THREE.MathUtils.lerp(girthRatio, 1, alignment)
}

const tmpSeparation = new THREE.Vector3()
const tmpDir = new THREE.Vector3()
// Varios vecinos solapados a la vez (ej. Gyarados entre Lapras y Vaporeon) necesitan
// más de una pasada para resolverse: corregir contra el primero puede meter al grupo
// dentro del radio del segundo. Iterar converge sin necesitar coordinación entre
// Pokémon (cada uno corre su propio useFrame, ninguno conoce el plan del otro).
const SEPARATION_ITERATIONS = 4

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
    let anyCorrection = false
    for (const [otherId, otherRef] of allRefs.current) {
      if (otherId === ownId) continue
      const otherGroup = otherRef.current
      if (!otherGroup) continue
      const otherRadius = COLLISION_RADIUS_BY_ID.get(otherId) ?? 0
      tmpSeparation.subVectors(group.position, otherGroup.position)
      const dist = tmpSeparation.length()
      if (dist <= 0.001) continue
      tmpDir.copy(tmpSeparation).divideScalar(dist)
      const otherForward = otherGroup.userData.forward as THREE.Vector3 | undefined
      const minDist =
        effectiveRadius(ownId, ownRadius, ownForward, tmpDir) + effectiveRadius(otherId, otherRadius, otherForward, tmpDir)
      if (dist < minDist) {
        tmpSeparation.multiplyScalar(((minDist - dist) / dist) * 0.5)
        group.position.add(tmpSeparation)
        anyCorrection = true
      }
    }
    if (!anyCorrection) break
    group.position.x = THREE.MathUtils.clamp(group.position.x, bounds.minX, bounds.maxX)
    group.position.y = THREE.MathUtils.clamp(group.position.y, bounds.minY, bounds.maxY)
    group.position.z = THREE.MathUtils.clamp(group.position.z, bounds.minZ, bounds.maxZ)
  }
}

/** Aplica el margen a un rango [min, max]; si se invierte, colapsa al punto medio original. */
function shrinkRange(min: number, max: number, margin: number): [number, number] {
  const shrunkMin = min + margin
  const shrunkMax = max - margin
  if (shrunkMin >= shrunkMax) {
    const mid = (min + max) / 2
    return [mid, mid]
  }
  return [shrunkMin, shrunkMax]
}

type LoopBounds = { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number }

/**
 * Los 3 cuerpos grandes (mismos de GIRTH_RATIO_BY_ID) tienden a converger en la
 * misma franja horizontal angosta cerca de los extremos del túnel (ver bug doc):
 * escalonar el centro de su lazo en Z reduce cuánto tiempo pasan cerca unos de
 * otros, sin cambiar el tamaño de sus lazos. Mismo patrón que `phase`/`spin`
 * (variación determinística por especie), no una física nueva.
 */
const Z_BAND_OFFSET_BY_ID = new Map<string, number>([
  ['gyarados', -1.4],
  ['lapras', 1.4],
  ['blastoise', 0.9],
])

/** Pasarela circular: cada Pokémon recorre un lazo cerrado propio alrededor de su posición inicial. */
function buildLoopCurve(pokemon: PokemonData): { curve: THREE.CatmullRomCurve3; bounds: LoopBounds } {
  const b = pokemon.movement.bounds
  const outer = b ?? [
    -AQUARIUM_BOUNDS.x,
    AQUARIUM_BOUNDS.x,
    FLOOR_Y,
    AQUARIUM_BOUNDS.y,
    -AQUARIUM_BOUNDS.z,
    AQUARIUM_BOUNDS.z,
  ]
  const [minX, maxX] = shrinkRange(outer[0], outer[1], axisMargin(pokemon, 0))
  const [minY, maxY] = shrinkRange(outer[2], outer[3], axisMargin(pokemon, 1))
  const [minZ, maxZ] = shrinkRange(outer[4], outer[5], axisMargin(pokemon, 2))
  const bounds: LoopBounds = { minX, maxX, minY, maxY, minZ, maxZ }
  // Centro de la curva = initialPosition del Pokémon clampeado a los bounds.
  // No usar midpoint directo (centraliza a todos en el origen → escena vacía).
  // No usar initialPosition puro (criaturas con spawn fuera de bounds →
  // elipse saturada contra pared → tangente inestable → jitter > 90°).
  // Clamp initialPosition a [min+half, max-half] para que la elipse quepa.
  const ip = pokemon.model.initialPosition
  const halfX = (maxX - minX) / 2
  const halfY = (maxY - minY) / 2
  const halfZ = (maxZ - minZ) / 2
  const zBandOffset = Z_BAND_OFFSET_BY_ID.get(pokemon.id) ?? 0
  const center = new THREE.Vector3(
    THREE.MathUtils.clamp(ip[0], minX + halfX * 0.25, maxX - halfX * 0.25),
    THREE.MathUtils.clamp(ip[1], minY + halfY * 0.25, maxY - halfY * 0.25),
    THREE.MathUtils.clamp(ip[2] + zBandOffset, minZ + halfZ * 0.25, maxZ - halfZ * 0.25),
  )
  const seed = pokemon.number
  const spin = seed % 2 === 0 ? 1 : -1
  // ponytail: clampea radios al half-width disponible (defensivo vs bounds
  // angostos como Goldeen Y). Saturación contra pared → tangente inestable.
  const radiusX = Math.min(2.2 + (seed % 5) * 0.8, halfX * 0.7)
  const radiusZ = Math.min(radiusX * (0.55 + (seed % 3) * 0.15), halfZ * 0.7)
  // ponytail: amplitud Y clampeada al half-height (defensivo vs bounds angostos
  // como Goldeen). Aplicar SWIM_VERTICAL_SWEEP sobre radiusX producía saturación
  // de puntos Y contra techo/piso → misma clase de jitter que Froakie en X/Z.
  const ampY = Math.min(radiusX * SWIM_VERTICAL_SWEEP, halfY * 0.6)
  const phase = (seed % 7) * 0.6

  const points: THREE.Vector3[] = []
  const segments = 10
  // i < segments (no <=): con closed:true, CatmullRomCurve3 ya conecta el último
  // punto de vuelta al primero. Incluir un punto extra en angle=2π (idéntico al de
  // angle=0) crea un segmento de longitud cero en el cierre — un caso degenerado
  // clásico de Catmull-Rom que dispara una tangente inestable justo en la costura,
  // percibido como un salto/temblor una vez por vuelta.
  for (let i = 0; i < segments; i++) {
    const angle = spin * ((i / segments) * Math.PI * 2) + phase
    // ponytail: XZ elipse base. Y con freq=2 (entero) → periódico con la
    // curva cerrada (CatmullRom closed=true) → sin discontinuidad en el seam.
    // Freq no entero (0.5, 1.5) rompe la periodicidad y dispara jitter de
    // orientación > 90° en la costura.
    points.push(
      new THREE.Vector3(
        THREE.MathUtils.clamp(center.x + Math.cos(angle) * radiusX, minX, maxX),
        THREE.MathUtils.clamp(center.y + Math.sin(angle * 2 + phase) * ampY, minY, maxY),
        THREE.MathUtils.clamp(center.z + Math.sin(angle) * radiusZ, minZ, maxZ),
      ),
    )
  }
  // Catmull-Rom es una curva de interpolación: puede sobrepasar (overshoot) el casco
  // convexo de sus puntos de control entre segmentos, aunque cada punto esté clampeado.
  // El clamp final por frame (más abajo) es la garantía real de que no cruce paredes/piso.
  return { curve: new THREE.CatmullRomCurve3(points, true), bounds }
}

export function useRandomSwimming(
  groupRef: React.RefObject<THREE.Group | null>,
  pokemon: PokemonData,
  selected: boolean,
  reducedMotion: boolean,
  allRefs: React.RefObject<Map<string, React.RefObject<THREE.Group | null>>>,
) {
  const stateRef = useRef<{
    waitUntil: number
    time: number
    curve: THREE.CatmullRomCurve3 | null
    bounds: LoopBounds | null
    curveTime: number
    curveDuration: number
  } | null>(null)

  if (stateRef.current === null) {
    stateRef.current = {
      waitUntil: MOVEMENT_START_DELAY + (pokemon.number % 7) * 0.08,
      time: 0,
      curve: null,
      bounds: null,
      curveTime: 0,
      curveDuration: 10,
    }
  }

  useFrame((_, delta) => {
    const group = groupRef.current
    if (!group) return
    const s = stateRef.current
    if (!s) return
    const m = pokemon.movement
    s.time += delta

    if (s.time < s.waitUntil) return

    const speedFactor = selected ? 0.35 : 1
    const bobFactor = selected ? 0.4 : reducedMotion ? 0.3 : 1

    if (!s.curve) {
      const built = buildLoopCurve(pokemon)
      s.curve = built.curve
      s.bounds = built.bounds
      s.curveDuration = Math.max(4, s.curve.getLength() / (m.speed * SPEED_SCALE))
    }

    s.curveTime += delta * speedFactor
    const t = (s.curveTime % s.curveDuration) / s.curveDuration
    const pos = s.curve.getPointAt(t)
    const b = s.bounds!

    group.position.set(
      THREE.MathUtils.clamp(pos.x, b.minX, b.maxX),
      THREE.MathUtils.clamp(pos.y, b.minY, b.maxY),
      THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ),
    )

    // Orientación: yaw desde tangente aplastado a XZ. Pitch reintroducía
    // micro-jitter en curvas con Y no trivial (Froakie), mantenido apagado.
    const tangent = s.curve.getTangentAt(t).normalize()
    const flatTangent = new THREE.Vector3(tangent.x, 0, tangent.z)
    const facing = flatTangent.lengthSq() > 0.0001 ? flatTangent.normalize() : tangent
    // ponytail: clamp delta para evitar saltos de orientación cuando el frame
    // tarda mucho (lag / tab descartado). delta sin clampear → slerp factor
    // cerca de 1 → snap completo entre muestras de 80ms → jitter > 90°.
    const clampedDelta = Math.min(delta, 1 / 30)
    group.quaternion.slerp(movementRotation(facing, pokemon.model.forwardAxis), Math.min(1, m.turnSpeed * 0.5 * clampedDelta))
    group.position.y = THREE.MathUtils.clamp(
      group.position.y + Math.sin(s.time * m.bobFrequency) * m.bobAmplitude * bobFactor * delta * 2,
      b.minY,
      b.maxY,
    )

    // Guardado para que OTROS Pokémon (en su propio useFrame) puedan leer esta
    // orientación al calcular su radio de colisión anisotrópico (ver GIRTH_RATIO_BY_ID).
    // facing es un Vector3 nuevo este frame (no reciclado), así que guardar la
    // referencia es seguro.
    group.userData.forward = facing

    // Separación entre Pokémon: ningún lazo de nado conoce a los demás por sí solo.
    separateFromOthers(group, pokemon.id, collisionRadius(pokemon), facing, b, allRefs)

    const halfLength = BODY_HALF_LENGTH_BY_ID.get(pokemon.id)
    if (halfLength !== undefined) {
      // Cuerpos largos: sondea cabeza/cola, puede mover también en Y — reclampear
      // los 3 ejes (no solo X/Z como el resto) antes de terminar el frame.
      pushBodyOutOfTunnel(group, halfLength, dynamicMargin(pokemon))
      group.position.x = THREE.MathUtils.clamp(group.position.x, b.minX, b.maxX)
      group.position.y = THREE.MathUtils.clamp(group.position.y, b.minY, b.maxY)
      group.position.z = THREE.MathUtils.clamp(group.position.z, b.minZ, b.maxZ)
    } else {
      // Exclusión del túnel para el resto: nada dentro del corredor horizontal.
      pushOutOfTunnelXZ(group.position, dynamicMargin(pokemon))
      group.position.x = THREE.MathUtils.clamp(group.position.x, b.minX, b.maxX)
      group.position.z = THREE.MathUtils.clamp(group.position.z, b.minZ, b.maxZ)
    }
  })
}
