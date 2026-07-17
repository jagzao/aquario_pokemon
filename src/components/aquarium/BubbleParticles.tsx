import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { AQUARIUM_BOUNDS } from '../../data/pokemon'

type Props = { count: number; reducedMotion: boolean }

export function BubbleParticles({ count, reducedMotion }: Props) {
  const pointsRef = useRef<THREE.Points>(null)

  const { positions, speeds, sizes } = useMemo(() => {
    let seed = 0x9e3779b9 ^ count
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const positions = new Float32Array(count * 3)
    const speeds = new Float32Array(count)
    const sizes = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() * 2 - 1) * AQUARIUM_BOUNDS.x
      positions[i * 3 + 1] = -2.4 + rand() * (AQUARIUM_BOUNDS.y + 2.4)
      positions[i * 3 + 2] = (rand() * 2 - 1) * AQUARIUM_BOUNDS.z
      speeds[i] = 0.25 + rand() * 0.55
      sizes[i] = 0.04 + rand() * 0.08
    }
    return { positions, speeds, sizes }
  }, [count])

  useFrame((_, delta) => {
    const points = pointsRef.current
    if (!points) return
    const pos = points.geometry.attributes.position as THREE.BufferAttribute
    const factor = reducedMotion ? 0.4 : 1
    for (let i = 0; i < count; i++) {
      let y = pos.getY(i) + speeds[i] * factor * delta
      let x = pos.getX(i) + Math.sin(i + y * 0.7) * 0.01 * factor
      if (y > AQUARIUM_BOUNDS.y) {
        y = -2.4
        x = (Math.random() * 2 - 1) * AQUARIUM_BOUNDS.x
        pos.setZ(i, (Math.random() * 2 - 1) * AQUARIUM_BOUNDS.z)
      }
      pos.setY(i, y)
      pos.setX(i, x)
    }
    pos.needsUpdate = true
  })

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-size" args={[sizes, 1]} />
      </bufferGeometry>
      <pointsMaterial
        color="#d6f2ff"
        size={0.06}
        transparent
        opacity={0.5}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  )
}
