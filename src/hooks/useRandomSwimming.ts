import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { PokemonData } from '../types/pokemon'
import { AQUARIUM_BOUNDS, FLOOR_Y, WALL_MARGIN } from '../data/pokemon'

/** Posiciones compartidas para separación simple entre Pokémon. */
const positions = new Map<string, THREE.Vector3>()

const SEPARATION_DIST = 1.8

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function pickTarget(p: PokemonData, out: THREE.Vector3) {
  const b = p.movement.bounds
  if (b) {
    out.set(randomBetween(b[0], b[1]), randomBetween(b[2], b[3]), randomBetween(b[4], b[5]))
  } else {
    out.set(
      randomBetween(-AQUARIUM_BOUNDS.x + WALL_MARGIN, AQUARIUM_BOUNDS.x - WALL_MARGIN),
      randomBetween(FLOOR_Y + WALL_MARGIN, AQUARIUM_BOUNDS.y - WALL_MARGIN),
      randomBetween(-AQUARIUM_BOUNDS.z + WALL_MARGIN, AQUARIUM_BOUNDS.z - WALL_MARGIN),
    )
  }
}

export function useRandomSwimming(
  groupRef: React.RefObject<THREE.Group | null>,
  pokemon: PokemonData,
  reducedMotion: boolean,
) {
  const stateRef = useRef<{
    target: THREE.Vector3
    waitUntil: number
    time: number
    dir: THREE.Vector3
    quat: THREE.Quaternion
    lookMatrix: THREE.Matrix4
    up: THREE.Vector3
    speedJitter: number
  } | null>(null)
  if (stateRef.current === null) {
    stateRef.current = {
      target: new THREE.Vector3(...pokemon.model.initialPosition),
      // Desincroniza la primera decisión de cada Pokémon (determinista por número)
      waitUntil: (pokemon.number % 7) * 0.3 + 0.2,
      time: 0,
      dir: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      lookMatrix: new THREE.Matrix4(),
      up: new THREE.Vector3(0, 1, 0),
      speedJitter: 1,
    }
  }

  useEffect(() => {
    const pos = new THREE.Vector3(...pokemon.model.initialPosition)
    positions.set(pokemon.id, pos)
    return () => {
      positions.delete(pokemon.id)
    }
  }, [pokemon])

  useFrame((_, delta) => {
    const group = groupRef.current
    if (!group) return
    const s = stateRef.current
    if (!s) return
    const m = pokemon.movement
    s.time += delta

    const shared = positions.get(pokemon.id)
    if (shared) shared.copy(group.position)

    if (s.time < s.waitUntil) return

    s.dir.subVectors(s.target, group.position)
    const dist = s.dir.length()

    if (dist < 0.25) {
      pickTarget(pokemon, s.target)
      s.waitUntil = s.time + randomBetween(m.minWaitTime, m.maxWaitTime)
      s.speedJitter = randomBetween(0.8, 1.2)
      return
    }

    s.dir.normalize()

    // Separación simple: alejarse de otros Pokémon cercanos
    for (const [id, other] of positions) {
      if (id === pokemon.id) continue
      const d = group.position.distanceTo(other)
      if (d < SEPARATION_DIST && d > 0.001) {
        s.dir.addScaledVector(
          new THREE.Vector3().subVectors(group.position, other).normalize(),
          (SEPARATION_DIST - d) / SEPARATION_DIST,
        )
        s.dir.normalize()
      }
    }

    // Rotación suave hacia la dirección de nado
    s.lookMatrix.lookAt(s.dir, new THREE.Vector3(0, 0, 0), s.up)
    s.quat.setFromRotationMatrix(s.lookMatrix)
    group.quaternion.slerp(s.quat, Math.min(1, m.turnSpeed * delta))

    // Avance independiente del framerate
    const step = m.speed * s.speedJitter * delta
    group.position.addScaledVector(s.dir, Math.min(step, dist))

    // Balanceo vertical e inclinación ligera
    const bobScale = reducedMotion ? 0.3 : 1
    group.position.y += Math.sin(s.time * m.bobFrequency) * m.bobAmplitude * bobScale * delta * 2
    group.rotation.z = Math.sin(s.time * m.bobFrequency * 0.7) * 0.06 * bobScale

    // Nunca atravesar límites
    group.position.x = THREE.MathUtils.clamp(group.position.x, -AQUARIUM_BOUNDS.x + WALL_MARGIN, AQUARIUM_BOUNDS.x - WALL_MARGIN)
    group.position.y = THREE.MathUtils.clamp(group.position.y, FLOOR_Y + WALL_MARGIN, AQUARIUM_BOUNDS.y - WALL_MARGIN)
    group.position.z = THREE.MathUtils.clamp(group.position.z, -AQUARIUM_BOUNDS.z + WALL_MARGIN, AQUARIUM_BOUNDS.z - WALL_MARGIN)
  })
}
