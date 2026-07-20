import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { PokemonData } from '../types/pokemon'
import { AQUARIUM_BOUNDS, FLOOR_Y } from '../data/pokemon'
import { movementRotation } from '../utils/movementOrientation'

const MOVEMENT_START_DELAY = 1.7 // segundos de quietud inicial
const MIN_WALL_MARGIN = 0.3 // colchón fijo adicional sobre el radio del Pokémon

/**
 * Margen de seguridad contra paredes/piso/techo, proporcional al tamaño del Pokémon
 * (radio de su bounding sphere aproximada) para que ni su centro ni su volumen crucen
 * el vidrio, sin importar hacia dónde esté rotado en un momento dado.
 */
function dynamicMargin(pokemon: PokemonData): number {
  return pokemon.model.targetSize / 2 + MIN_WALL_MARGIN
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

/** Pasarela circular: cada Pokémon recorre un lazo cerrado propio alrededor de su posición inicial. */
function buildLoopCurve(pokemon: PokemonData): THREE.CatmullRomCurve3 {
  const b = pokemon.movement.bounds
  const outer = b ?? [
    -AQUARIUM_BOUNDS.x,
    AQUARIUM_BOUNDS.x,
    FLOOR_Y,
    AQUARIUM_BOUNDS.y,
    -AQUARIUM_BOUNDS.z,
    AQUARIUM_BOUNDS.z,
  ]
  const margin = dynamicMargin(pokemon)
  const [minX, maxX] = shrinkRange(outer[0], outer[1], margin)
  const [minY, maxY] = shrinkRange(outer[2], outer[3], margin)
  const [minZ, maxZ] = shrinkRange(outer[4], outer[5], margin)
  const center = new THREE.Vector3(...pokemon.model.initialPosition)
  const seed = pokemon.number
  const spin = seed % 2 === 0 ? 1 : -1
  const radiusX = 1.6 + (seed % 5) * 0.55
  const radiusZ = radiusX * (0.55 + (seed % 3) * 0.15)
  const phase = (seed % 7) * 0.6

  const points: THREE.Vector3[] = []
  const segments = 6
  for (let i = 0; i <= segments; i++) {
    const angle = spin * ((i / segments) * Math.PI * 2) + phase
    points.push(
      new THREE.Vector3(
        THREE.MathUtils.clamp(center.x + Math.cos(angle) * radiusX, minX, maxX),
        THREE.MathUtils.clamp(center.y + Math.sin(angle * 2 + phase) * radiusX * 0.18, minY, maxY),
        THREE.MathUtils.clamp(center.z + Math.sin(angle) * radiusZ, minZ, maxZ),
      ),
    )
  }
  return new THREE.CatmullRomCurve3(points, true)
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
    curveTime: number
    curveDuration: number
  } | null>(null)

  if (stateRef.current === null) {
    stateRef.current = {
      waitUntil: MOVEMENT_START_DELAY + (pokemon.number % 7) * 0.08,
      time: 0,
      curve: null,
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
      s.curve = buildLoopCurve(pokemon)
      s.curveDuration = Math.max(4, s.curve.getLength() / m.speed)
    }

    s.curveTime += delta * speedFactor
    const t = (s.curveTime % s.curveDuration) / s.curveDuration
    const pos = s.curve.getPointAt(t)
    const tangent = s.curve.getTangentAt(t).normalize()

    group.position.copy(pos)
    group.quaternion.slerp(movementRotation(tangent, pokemon.model.forwardAxis), Math.min(1, m.turnSpeed * 0.5 * delta))
    group.position.y += Math.sin(s.time * m.bobFrequency) * m.bobAmplitude * bobFactor * delta * 2
    group.rotation.z = Math.sin(s.time * m.bobFrequency * 0.6) * 0.05 * bobFactor
  })
}
