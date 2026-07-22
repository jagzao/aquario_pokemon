import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { PokemonData } from '../types/pokemon'
import { AQUARIUM_BOUNDS, FLOOR_Y } from '../data/pokemon'
import { movementRotation } from '../utils/movementOrientation'

const MOVEMENT_START_DELAY = 1.7 // segundos de quietud inicial
const MIN_WALL_MARGIN = 0.3 // colchón fijo adicional sobre el radio del Pokémon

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
  const center = new THREE.Vector3(...pokemon.model.initialPosition)
  const seed = pokemon.number
  const spin = seed % 2 === 0 ? 1 : -1
  const radiusX = 2.2 + (seed % 5) * 0.8
  const radiusZ = radiusX * (0.55 + (seed % 3) * 0.15)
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
    points.push(
      new THREE.Vector3(
        THREE.MathUtils.clamp(center.x + Math.cos(angle) * radiusX, minX, maxX),
        THREE.MathUtils.clamp(center.y + Math.sin(angle + phase) * radiusX * 0.18, minY, maxY),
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
      s.curveDuration = Math.max(4, s.curve.getLength() / m.speed)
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

    // Solo yaw: el lazo tiene una leve onda vertical (ver buildLoopCurve) para que
    // la posición no quede perfectamente plana, pero usar la tangente 3D completa
    // para orientar al Pokémon lo hacía cabecear (nariz arriba/abajo) en cada
    // ciclo — se leía como que se agachaban y se levantaban sin motivo. Se aplana
    // la tangente al plano XZ antes de orientar, así solo giran para encarar su
    // rumbo horizontal.
    const tangent = s.curve.getTangentAt(t).normalize()
    const flatTangent = new THREE.Vector3(tangent.x, 0, tangent.z)
    const facing = flatTangent.lengthSq() > 0.0001 ? flatTangent.normalize() : tangent
    group.quaternion.slerp(movementRotation(facing, pokemon.model.forwardAxis), Math.min(1, m.turnSpeed * 0.5 * delta))
    group.position.y = THREE.MathUtils.clamp(
      group.position.y + Math.sin(s.time * m.bobFrequency) * m.bobAmplitude * bobFactor * delta * 2,
      b.minY,
      b.maxY,
    )
  })
}
