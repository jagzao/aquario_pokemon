import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { PokemonData } from '../types/pokemon'
import { AQUARIUM, clampToAquarium, pickTargetInBox, randomBetween, steerToward } from '../utils/swimHelpers'
import { pushOutOfTunnel } from '../behaviors/tunnelPath'
import { foodActive, worldState } from '../behaviors/worldState'

type State = 'surfaceCruise' | 'paddleIdle' | 'curiousDip' | 'riseToSurface' | 'pause'

type PsyduckState = {
  state: State
  target: THREE.Vector3
  waitUntil: number
  time: number
  dir: THREE.Vector3
  speedJitter: number
  lastFoodAt: number
}

const SURFACE_Y = AQUARIUM.maxY - 0.45
const PADDLE_Y = AQUARIUM.maxY - 0.25
const MID_Y = (AQUARIUM.maxY + AQUARIUM.minY) * 0.55
const PADDLE_BOX = { minX: AQUARIUM.minX * 0.5, maxX: AQUARIUM.maxX * 0.5, minY: SURFACE_Y - 0.35, maxY: PADDLE_Y, minZ: AQUARIUM.minZ * 0.6, maxZ: AQUARIUM.maxZ * 0.6 }
const DIP_BOX = { minX: AQUARIUM.minX * 0.4, maxX: AQUARIUM.maxX * 0.4, minY: MID_Y - 0.2, maxY: MID_Y + 0.6, minZ: AQUARIUM.minZ * 0.4, maxZ: AQUARIUM.maxZ * 0.4 }
const PAUSE_CHANCE = 0.15

function createState(startPos: THREE.Vector3, number: number): PsyduckState {
  return {
    state: 'surfaceCruise',
    target: startPos.clone(),
    waitUntil: 1.5 + (number % 5) * 0.15,
    time: 0,
    dir: new THREE.Vector3(),
    speedJitter: 1,
    lastFoodAt: -Infinity,
  }
}

export function usePsyduckBehavior(
  groupRef: React.RefObject<THREE.Group | null>,
  pokemon: PokemonData,
  selected: boolean,
  reducedMotion: boolean,
  positions: Map<string, THREE.Vector3>,
) {
  const isPsyduck = pokemon.id === 'psyduck'
  const stateRef = useRef<PsyduckState | null>(null)

  useEffect(() => {
    if (!isPsyduck) return
    const startPos = new THREE.Vector3(...pokemon.model.initialPosition)
    if (!stateRef.current) {
      stateRef.current = createState(startPos, pokemon.number)
    }
    positions.set(pokemon.id, startPos)
    return () => { positions.delete(pokemon.id) }
  }, [isPsyduck, pokemon.id, pokemon.number, positions, pokemon.model.initialPosition])

  useFrame((_, delta) => {
    if (!isPsyduck) return
    const group = groupRef.current
    if (!group) return
    if (!stateRef.current) {
      stateRef.current = createState(new THREE.Vector3(...pokemon.model.initialPosition), pokemon.number)
    }
    const s = stateRef.current
    s.time += delta

    // Exclusión permanente: ningún estado puede dejarlo sobre o dentro del túnel.
    pushOutOfTunnel(group.position, 0.55)

    positions.get(pokemon.id)?.copy(group.position)

    if (s.time < s.waitUntil) return

    const m = pokemon.movement
    const bobFactor = selected ? 0.35 : reducedMotion ? 0.3 : 1
    const speedFactor = selected ? 0.4 : 1

    // Seleccionado: flota y mira hacia la cámara.
    if (selected) {
      s.dir.subVectors(worldState.cameraPos, group.position)
      steerToward(group, s.dir, m.turnSpeed * 0.7, delta, pokemon.model.forwardAxis)
      group.position.y += Math.sin(s.time * m.bobFrequency) * m.bobAmplitude * bobFactor * delta * 2
      return
    }

    // Comida: baja en picada breve hacia ella.
    if (foodActive() && worldState.food.at !== s.lastFoodAt) {
      s.lastFoodAt = worldState.food.at
      s.state = 'curiousDip'
      s.target.copy(worldState.food.point)
      pushOutOfTunnel(s.target, 0.4)
      s.speedJitter = 1.15
    }

    if (s.state === 'pause') {
      group.position.y += Math.sin(s.time * m.bobFrequency * 0.9) * m.bobAmplitude * 0.5 * bobFactor * delta
      group.rotation.z = Math.sin(s.time * m.bobFrequency * 0.55) * 0.04 * bobFactor
      if (s.time >= s.waitUntil) {
        s.state = 'surfaceCruise'
        pickTargetInBox(s.target, PADDLE_BOX)
      }
      return
    }

    if (s.state === 'curiousDip') {
      s.dir.subVectors(s.target, group.position)
      const dist = s.dir.length()
      if (dist < 0.3 || group.position.y < s.target.y + 0.15) {
        s.state = 'riseToSurface'
        pickTargetInBox(s.target, PADDLE_BOX)
        s.waitUntil = s.time + randomBetween(1.2, 2.4)
        return
      }
      moveToward(group, s, m, delta, speedFactor, bobFactor)
      return
    }

    if (s.state === 'riseToSurface') {
      s.dir.subVectors(s.target, group.position)
      const dist = s.dir.length()
      if (dist < 0.3 || group.position.y >= PADDLE_Y - 0.2) {
        s.state = 'surfaceCruise'
        pickTargetInBox(s.target, PADDLE_BOX)
        s.waitUntil = s.time + randomBetween(m.minWaitTime, m.maxWaitTime)
        return
      }
      moveToward(group, s, m, delta, speedFactor, bobFactor)
      return
    }

    if (s.state === 'paddleIdle') {
      group.position.y += Math.sin(s.time * m.bobFrequency) * m.bobAmplitude * bobFactor * delta * 2.2
      group.rotation.z = Math.sin(s.time * m.bobFrequency * 0.6) * 0.05 * bobFactor
      if (s.time >= s.waitUntil) {
        const roll = Math.random()
        if (roll < 0.55) {
          s.state = 'surfaceCruise'
          pickTargetInBox(s.target, PADDLE_BOX)
        } else if (roll < 0.8) {
          s.state = 'curiousDip'
          pickTargetInBox(s.target, DIP_BOX)
        } else {
          s.state = 'pause'
          s.waitUntil = s.time + randomBetween(0.8, 1.6)
        }
      }
      return
    }

    // surfaceCruise
    s.dir.subVectors(s.target, group.position)
    const dist = s.dir.length()
    if (dist < 0.35) {
      const roll = Math.random()
      if (roll < PAUSE_CHANCE) {
        s.state = 'pause'
        s.waitUntil = s.time + randomBetween(0.6, 1.4)
      } else if (roll < PAUSE_CHANCE + 0.25) {
        s.state = 'paddleIdle'
        s.waitUntil = s.time + randomBetween(1.0, 2.2)
      } else if (roll < PAUSE_CHANCE + 0.45) {
        s.state = 'curiousDip'
        pickTargetInBox(s.target, DIP_BOX)
      } else {
        pickTargetInBox(s.target, PADDLE_BOX)
        s.speedJitter = randomBetween(0.75, 1.15)
      }
      return
    }

    // waddle-like swimming: add gentle side sway
    s.dir.x += Math.sin(s.time * 1.1) * 0.08
    s.dir.z += Math.cos(s.time * 0.9) * 0.04
    s.dir.normalize()

    moveToward(group, s, m, delta, speedFactor, bobFactor)
  })
}

function moveToward(group: THREE.Group, s: PsyduckState, m: PokemonData['movement'], delta: number, speedFactor: number, bobFactor: number) {
  const speed = m.speed * s.speedJitter * speedFactor * 0.75
  const step = speed * delta
  const dist = s.dir.length()
  s.dir.normalize()
  steerToward(group, s.dir, m.turnSpeed * 0.7, delta, 'z')
  group.position.addScaledVector(s.dir, Math.min(step, dist))

  group.position.y += Math.sin(s.time * m.bobFrequency) * m.bobAmplitude * bobFactor * delta * 2.5
  group.rotation.z = Math.sin(s.time * m.bobFrequency * 0.65) * 0.05 * bobFactor
  // gentle head bob (pitch)
  group.rotation.x = Math.sin(s.time * m.bobFrequency * 1.2) * 0.04 * bobFactor

  clampToAquarium(group.position, 0.2)
  pushOutOfTunnel(group.position, 0.55)
}
