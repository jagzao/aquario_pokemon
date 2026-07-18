import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { PokemonData } from '../types/pokemon'
import { AQUARIUM, avoidOthers, clampToAquarium, pickTargetInBox, randomBetween, steerToward } from '../utils/swimHelpers'
import { pointBesideTunnel, pushOutOfTunnel, TUNNEL_CENTER_Y } from '../behaviors/tunnelPath'
import { foodActive, glassTouchActive, worldState } from '../behaviors/worldState'

type State = 'roamMid' | 'inspect' | 'dartShort' | 'hover' | 'curveTurn' | 'approachGlass'

type SquirtleState = {
  state: State
  target: THREE.Vector3
  waitUntil: number
  time: number
  dir: THREE.Vector3
  speedJitter: number
  curve: THREE.CatmullRomCurve3 | null
  curveT: number
  curveDur: number
  lastTouchAt: number
  lastFoodAt: number
}

const MID_BOX = { minX: AQUARIUM.minX * 0.7, maxX: AQUARIUM.maxX * 0.7, minY: (AQUARIUM.minY + AQUARIUM.maxY) * 0.4, maxY: (AQUARIUM.minY + AQUARIUM.maxY) * 0.65, minZ: AQUARIUM.minZ * 0.7, maxZ: AQUARIUM.maxZ * 0.85 }
const FRONT_BOX = { minX: AQUARIUM.minX * 0.5, maxX: AQUARIUM.maxX * 0.5, minY: (AQUARIUM.minY + AQUARIUM.maxY) * 0.35, maxY: (AQUARIUM.minY + AQUARIUM.maxY) * 0.55, minZ: AQUARIUM.maxZ * 0.3, maxZ: AQUARIUM.maxZ * 0.75 }

function createState(startPos: THREE.Vector3, number: number): SquirtleState {
  return {
    state: 'roamMid',
    target: startPos.clone(),
    waitUntil: 1.2 + (number % 5) * 0.12,
    time: 0,
    dir: new THREE.Vector3(),
    speedJitter: 1,
    curve: null,
    curveT: 0,
    curveDur: 1,
    lastTouchAt: -Infinity,
    lastFoodAt: -Infinity,
  }
}

export function useSquirtleBehavior(
  groupRef: React.RefObject<THREE.Group | null>,
  pokemon: PokemonData,
  selected: boolean,
  reducedMotion: boolean,
  positions: Map<string, THREE.Vector3>,
) {
  const isSquirtle = pokemon.id === 'squirtle'
  const stateRef = useRef<SquirtleState | null>(null)

  useEffect(() => {
    if (!isSquirtle) return
    const startPos = new THREE.Vector3(...pokemon.model.initialPosition)
    if (!stateRef.current) {
      stateRef.current = createState(startPos, pokemon.number)
    }
    positions.set(pokemon.id, startPos)
    return () => { positions.delete(pokemon.id) }
  }, [isSquirtle, pokemon.id, pokemon.number, positions, pokemon.model.initialPosition])

  useFrame((_, delta) => {
    if (!isSquirtle) return
    const group = groupRef.current
    if (!group) return
    if (!stateRef.current) {
      stateRef.current = createState(new THREE.Vector3(...pokemon.model.initialPosition), pokemon.number)
    }
    const s = stateRef.current
    s.time += delta

    // Exclusión permanente: ningún estado puede dejarlo dentro del túnel.
    pushOutOfTunnel(group.position, 0.4)

    positions.get(pokemon.id)?.copy(group.position)

    if (s.time < s.waitUntil) return

    const m = pokemon.movement
    const bobFactor = selected ? 0.35 : reducedMotion ? 0.3 : 1
    const speedFactor = selected ? 0.45 : 1

    // Seleccionado: se frena y mira hacia la cámara.
    if (selected) {
      s.dir.subVectors(worldState.cameraPos, group.position)
      steerToward(group, s.dir, m.turnSpeed * 0.8, delta, pokemon.model.forwardAxis)
      group.position.y += Math.sin(s.time * m.bobFrequency) * m.bobAmplitude * bobFactor * delta * 2
      return
    }

    // Curioso: reacciona a un toque en el cristal cercano.
    if (glassTouchActive() && worldState.glassTouch.at !== s.lastTouchAt) {
      const touch = worldState.glassTouch.point
      if (group.position.distanceTo(touch) < 4.5) {
        s.lastTouchAt = worldState.glassTouch.at
        s.state = 'approachGlass'
        s.target.copy(touch)
        pushOutOfTunnel(s.target, 0.5)
        s.curve = null
      }
    }

    // Comida activa: nada hacia ella.
    if (foodActive() && worldState.food.at !== s.lastFoodAt) {
      s.lastFoodAt = worldState.food.at
      s.state = 'dartShort'
      s.target.copy(worldState.food.point)
      pushOutOfTunnel(s.target, 0.4)
      s.speedJitter = 1.2
      s.curve = null
    }

    if (s.state === 'approachGlass') {
      s.dir.subVectors(s.target, group.position)
      const dist = s.dir.length()
      if (dist < 0.45) {
        s.state = 'hover'
        s.waitUntil = s.time + randomBetween(1.2, 2.4)
        return
      }
      moveToward(group, s, m, delta, m.speed * speedFactor * 0.85, bobFactor)
      return
    }

    if (s.state === 'hover') {
      group.position.y += Math.sin(s.time * m.bobFrequency * 1.1) * m.bobAmplitude * bobFactor * delta * 2
      group.rotation.z = Math.sin(s.time * m.bobFrequency * 0.7) * 0.04 * bobFactor
      if (s.time >= s.waitUntil) {
        s.state = 'roamMid'
        pickTargetInBox(s.target, MID_BOX)
      }
      return
    }

    if (s.state === 'curveTurn') {
      if (!s.curve) {
        const center = group.position.clone()
        const radius = 1.2 + Math.random() * 0.8
        const points: THREE.Vector3[] = []
        for (let i = 0; i <= 6; i++) {
          const angle = (i / 6) * Math.PI * 1.3 + s.time * 0.5
          points.push(
            new THREE.Vector3(
              center.x + Math.cos(angle) * radius,
              center.y + Math.sin(angle * 2) * 0.25,
              center.z + Math.sin(angle) * radius,
            ),
          )
        }
        s.curve = new THREE.CatmullRomCurve3(points)
        s.curveDur = 2.2 * s.speedJitter
        s.curveT = 0
      }
      s.curveT += delta * speedFactor
      const t = Math.min(1, s.curveT / s.curveDur)
      const pos = s.curve.getPoint(t)
      const tangent = s.curve.getTangent(t).normalize()
      group.position.copy(pos)
      steerToward(group, tangent, m.turnSpeed * 1.2, delta, pokemon.model.forwardAxis)
      group.position.y += Math.sin(s.time * m.bobFrequency) * m.bobAmplitude * 0.4 * bobFactor * delta * 2
      pushOutOfTunnel(group.position, 0.4)
      if (t >= 1) {
        s.curve = null
        s.state = 'roamMid'
        pickTargetInBox(s.target, MID_BOX)
      }
      return
    }

    if (s.state === 'dartShort') {
      s.dir.subVectors(s.target, group.position)
      const dist = s.dir.length()
      if (dist < 0.3) {
        s.state = 'hover'
        s.waitUntil = s.time + randomBetween(0.6, 1.4)
        return
      }
      const speed = m.speed * s.speedJitter * speedFactor * 1.6
      moveToward(group, s, m, delta, speed, bobFactor)
      return
    }

    if (s.state === 'inspect') {
      s.dir.subVectors(s.target, group.position)
      const dist = s.dir.length()
      if (dist < 0.4) {
        s.state = 'hover'
        s.waitUntil = s.time + randomBetween(0.8, 1.8)
        return
      }
      const speed = m.speed * s.speedJitter * speedFactor * 0.7
      moveToward(group, s, m, delta, speed, bobFactor)
      return
    }

    // roamMid
    s.dir.subVectors(s.target, group.position)
    const dist = s.dir.length()
    if (dist < 0.35) {
      const roll = Math.random()
      if (roll < 0.25) {
        s.state = 'hover'
        s.waitUntil = s.time + randomBetween(0.7, 1.6)
      } else if (roll < 0.45) {
        s.state = 'inspect'
        pickTargetInBox(s.target, FRONT_BOX)
      } else if (roll < 0.6) {
        s.state = 'dartShort'
        pickTargetInBox(s.target, MID_BOX)
        s.speedJitter = randomBetween(1.0, 1.3)
      } else if (roll < 0.78) {
        s.state = 'curveTurn'
        s.curve = null
      } else if (roll < 0.9) {
        // Se acerca al cristal cerca de donde va el usuario.
        s.state = 'approachGlass'
        pointBesideTunnel(
          worldState.cameraT + randomBetween(-0.03, 0.08),
          Math.random() > 0.5 ? 1 : -1,
          randomBetween(0.4, 0.9),
          TUNNEL_CENTER_Y + randomBetween(0.2, 0.9),
          s.target,
        )
      } else {
        pickTargetInBox(s.target, MID_BOX)
        s.speedJitter = randomBetween(0.85, 1.2)
      }
      return
    }

    avoidOthers(group, pokemon.id, positions, 1.4, s.dir)
    s.dir.normalize()

    const speed = m.speed * s.speedJitter * speedFactor
    moveToward(group, s, m, delta, speed, bobFactor)
  })
}

function moveToward(group: THREE.Group, s: SquirtleState, m: PokemonData['movement'], delta: number, speed: number, bobFactor: number) {
  const dist = s.dir.length()
  s.dir.normalize()
  steerToward(group, s.dir, m.turnSpeed, delta, 'z')
  group.position.addScaledVector(s.dir, Math.min(speed * delta, dist))

  group.position.y += Math.sin(s.time * m.bobFrequency) * m.bobAmplitude * bobFactor * delta * 2
  group.rotation.z = Math.sin(s.time * m.bobFrequency * 0.75) * 0.05 * bobFactor
  // playful tilt when turning
  group.rotation.x = Math.sin(s.time * 0.9) * 0.04 * bobFactor

  clampToAquarium(group.position, 0.15)
  pushOutOfTunnel(group.position, 0.4)
}
