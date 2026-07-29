import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { PokemonData } from '../types/pokemon'
import { AQUARIUM_BOUNDS, FLOOR_Y } from '../data/pokemon'
import { pushOutOfTunnelXZ } from '../behaviors/tunnelPath'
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
  const center = new THREE.Vector3(
    THREE.MathUtils.clamp(ip[0], minX + halfX * 0.25, maxX - halfX * 0.25),
    THREE.MathUtils.clamp(ip[1], minY + halfY * 0.25, maxY - halfY * 0.25),
    THREE.MathUtils.clamp(ip[2], minZ + halfZ * 0.25, maxZ - halfZ * 0.25),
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

    // Exclusión del túnel para todos los Pokémon: nada dentro del corredor horizontal.
    pushOutOfTunnelXZ(group.position, dynamicMargin(pokemon))
    group.position.x = THREE.MathUtils.clamp(group.position.x, b.minX, b.maxX)
    group.position.z = THREE.MathUtils.clamp(group.position.z, b.minZ, b.maxZ)
  })
}
