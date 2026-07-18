import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { PokemonData } from '../types/pokemon'
import { AQUARIUM, avoidOthers, clampToAquarium, pickTargetInBox, randomBetween, steerToward } from '../utils/swimHelpers'
import { pointBesideTunnel, pushBodyOutOfTunnel, TUNNEL_CLEAR_RADIUS, TUNNEL_CENTER_Y } from '../behaviors/tunnelPath'
import { worldState } from '../behaviors/worldState'

type State = 'patrolWide' | 'deepArcTurn' | 'glidePast' | 'slowRise' | 'descendCurve' | 'crossOver'

type GyaradosState = {
  state: State
  target: THREE.Vector3
  waitUntil: number
  time: number
  dir: THREE.Vector3
  speedJitter: number
  curve: THREE.CatmullRomCurve3 | null
  curveT: number
  curveDur: number
  phaseOffset: number
}

const DEEP_BOX = { minX: AQUARIUM.minX + 0.3, maxX: -1.0, minY: AQUARIUM.minY + 0.5, maxY: (AQUARIUM.minY + AQUARIUM.maxY) * 0.35, minZ: AQUARIUM.minZ + 0.5, maxZ: -1.2 }
const RISE_BOX = { minX: AQUARIUM.minX + 0.5, maxX: -1.5, minY: (AQUARIUM.minY + AQUARIUM.maxY) * 0.35, maxY: (AQUARIUM.minY + AQUARIUM.maxY) * 0.55, minZ: AQUARIUM.minZ + 0.5, maxZ: -0.8 }

function createState(startPos: THREE.Vector3, number: number): GyaradosState {
  return {
    state: 'patrolWide',
    target: startPos.clone(),
    waitUntil: 2.0 + (number % 5) * 0.2,
    time: 0,
    dir: new THREE.Vector3(),
    speedJitter: 1,
    curve: null,
    curveT: 0,
    curveDur: 1,
    phaseOffset: Math.random() * Math.PI * 2,
  }
}

export function useGyaradosBehavior(
  groupRef: React.RefObject<THREE.Group | null>,
  pokemon: PokemonData,
  selected: boolean,
  reducedMotion: boolean,
  positions: Map<string, THREE.Vector3>,
) {
  const isGyarados = pokemon.id === 'gyarados'
  const stateRef = useRef<GyaradosState | null>(null)

  useEffect(() => {
    if (!isGyarados) return
    const startPos = new THREE.Vector3(...pokemon.model.initialPosition)
    if (!stateRef.current) {
      stateRef.current = createState(startPos, pokemon.number)
    }
    positions.set(pokemon.id, startPos)
    return () => { positions.delete(pokemon.id) }
  }, [isGyarados, pokemon.id, pokemon.number, positions, pokemon.model.initialPosition])

  useFrame((_, delta) => {
    if (!isGyarados) return
    const group = groupRef.current
    if (!group) return
    if (!stateRef.current) {
      stateRef.current = createState(new THREE.Vector3(...pokemon.model.initialPosition), pokemon.number)
    }
    const s = stateRef.current
    s.time += delta

    // Exclusión permanente del cuerpo completo, en cualquier estado.
    pushBodyOutOfTunnel(group, 1.5, 0.9)

    positions.get(pokemon.id)?.copy(group.position)

    if (s.time < s.waitUntil) return

    const m = pokemon.movement
    const bobFactor = selected ? 0.25 : reducedMotion ? 0.2 : 1
    const speedFactor = selected ? 0.35 : 1

    // Serpentine body oscillation applied to the whole group as proxy for tail/body wave
    const wave = Math.sin(s.time * 0.8 + s.phaseOffset) * 0.04 * bobFactor
    const wave2 = Math.cos(s.time * 0.55 + s.phaseOffset) * 0.03 * bobFactor
    group.rotation.z += wave * delta
    group.rotation.y += wave2 * delta * 0.25

    if (s.state === 'deepArcTurn' || s.state === 'crossOver') {
      if (!s.curve) {
        if (s.state === 'crossOver') buildCrossOverArc(group.position, s)
        else buildWideArc(group.position, s)
      }
      s.curveT += delta * speedFactor * 0.6
      const t = Math.min(1, s.curveT / s.curveDur)
      const pos = s.curve!.getPoint(t)
      const tangent = s.curve!.getTangent(t).normalize()
      group.position.copy(pos)
      // El arco de cruce ya pasa por encima; la exclusión solo corrige invasiones.
      pushBodyOutOfTunnel(group, 1.5, s.state === 'crossOver' ? 0.5 : 0.9)
      steerToward(group, tangent, m.turnSpeed * 0.6, delta, pokemon.model.forwardAxis)
      if (t >= 1) {
        s.curve = null
        s.state = 'patrolWide'
        pickTargetInBox(s.target, DEEP_BOX)
      }
      return
    }

    if (s.state === 'glidePast') {
      s.dir.subVectors(s.target, group.position)
      const dist = s.dir.length()
      if (dist < 0.6) {
        s.state = 'patrolWide'
        pickTargetInBox(s.target, DEEP_BOX)
        return
      }
      const speed = m.speed * s.speedJitter * speedFactor * 1.1
      moveToward(group, s, m, delta, speed, bobFactor)
      return
    }

    if (s.state === 'slowRise') {
      s.dir.subVectors(s.target, group.position)
      const dist = s.dir.length()
      if (dist < 0.5 || group.position.y >= s.target.y - 0.2) {
        s.state = 'descendCurve'
        pickTargetInBox(s.target, DEEP_BOX)
        s.waitUntil = s.time + randomBetween(1.5, 3)
        return
      }
      const speed = m.speed * s.speedJitter * speedFactor * 0.55
      moveToward(group, s, m, delta, speed, bobFactor)
      return
    }

    if (s.state === 'descendCurve') {
      s.dir.subVectors(s.target, group.position)
      const dist = s.dir.length()
      if (dist < 0.6 || group.position.y <= s.target.y + 0.2) {
        s.state = 'patrolWide'
        pickTargetInBox(s.target, DEEP_BOX)
        return
      }
      const speed = m.speed * s.speedJitter * speedFactor * 0.65
      moveToward(group, s, m, delta, speed, bobFactor)
      return
    }

    // patrolWide
    s.dir.subVectors(s.target, group.position)
    const dist = s.dir.length()
    if (dist < 0.7) {
      const roll = Math.random()
      if (roll < 0.3) {
        s.state = 'deepArcTurn'
        s.curve = null
      } else if (roll < 0.5) {
        // Cruza por encima del túnel cerca del usuario, transmitiendo escala.
        s.state = 'crossOver'
        s.curve = null
      } else if (roll < 0.55) {
        s.state = 'glidePast'
        pickTargetInBox(s.target, DEEP_BOX)
        s.speedJitter = randomBetween(0.9, 1.15)
      } else if (roll < 0.75) {
        s.state = 'slowRise'
        pickTargetInBox(s.target, RISE_BOX)
      } else if (roll < 0.9) {
        s.state = 'descendCurve'
        pickTargetInBox(s.target, DEEP_BOX)
      } else {
        pickTargetInBox(s.target, DEEP_BOX)
        s.speedJitter = randomBetween(0.8, 1.2)
      }
      return
    }

    avoidOthers(group, pokemon.id, positions, 3.0, s.dir)
    s.dir.normalize()

    const speed = m.speed * s.speedJitter * speedFactor
    moveToward(group, s, m, delta, speed, bobFactor)
  })
}

function buildWideArc(start: THREE.Vector3, s: GyaradosState) {
  const radius = 2.5 + Math.random() * 1.5
  const points: THREE.Vector3[] = []
  const steps = 7
  const startAngle = Math.atan2(start.z, start.x)
  const sign = Math.random() > 0.5 ? 1 : -1
  for (let i = 0; i <= steps; i++) {
    const a = startAngle + (i / steps) * Math.PI * 0.8 * sign
    points.push(
      new THREE.Vector3(
        THREE.MathUtils.clamp(start.x + Math.cos(a) * radius, AQUARIUM.minX + 0.5, AQUARIUM.maxX - 0.5),
        THREE.MathUtils.clamp(start.y + Math.sin(a * 2) * 0.5, AQUARIUM.minY + 0.5, AQUARIUM.maxY - 0.8),
        THREE.MathUtils.clamp(start.z + Math.sin(a) * radius * 0.7, AQUARIUM.minZ + 0.5, AQUARIUM.maxZ - 0.5),
      ),
    )
  }
  s.curve = new THREE.CatmullRomCurve3(points)
  s.curveDur = 10 * s.speedJitter
  s.curveT = 0
}

/**
 * Arco que pasa por encima del túnel: sale del lado actual, alcanza el ápice
 * sobre la envolvente cerca de la posición del usuario y baja del otro lado.
 */
function buildCrossOverArc(start: THREE.Vector3, s: GyaradosState) {
  const t = THREE.MathUtils.clamp(worldState.cameraT + randomBetween(-0.05, 0.12), 0.05, 0.95)
  const apexY = TUNNEL_CENTER_Y + TUNNEL_CLEAR_RADIUS + randomBetween(1.0, 1.6)
  const sideA = pointBesideTunnel(t, 1, 2.2, apexY - 0.9, new THREE.Vector3())
  const apex = pointBesideTunnel(t, 1, 0, apexY, new THREE.Vector3())
  const sideB = pointBesideTunnel(t, -1, 2.2, apexY - 0.9, new THREE.Vector3())
  const end = pointBesideTunnel(THREE.MathUtils.clamp(t + 0.1, 0.05, 0.95), -1, 3.0, start.y, new THREE.Vector3())
  const first = start.distanceTo(sideA) < start.distanceTo(sideB) ? [sideA, apex, sideB] : [sideB, apex, sideA]
  const points = [start.clone(), ...first, end].map((p) => {
    clampToAquarium(p, 0.4)
    return p
  })
  s.curve = new THREE.CatmullRomCurve3(points, false, 'centripetal')
  s.curveDur = 12 * s.speedJitter
  s.curveT = 0
}

function moveToward(group: THREE.Group, s: GyaradosState, m: PokemonData['movement'], delta: number, speed: number, bobFactor: number) {
  const dist = s.dir.length()
  s.dir.normalize()
  steerToward(group, s.dir, m.turnSpeed * 0.7, delta, 'z')
  group.position.addScaledVector(s.dir, Math.min(speed * delta, dist))

  // slow, heavy bob
  group.position.y += Math.sin(s.time * m.bobFrequency * 0.5) * m.bobAmplitude * 0.6 * bobFactor * delta * 2

  clampToAquarium(group.position, 0.5)
  pushBodyOutOfTunnel(group, 1.5, 0.9)
}
