import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { AQUARIUM_BOUNDS, FLOOR_Y } from '../../data/pokemon'

export function UnderwaterBackdrop() {
  const groupRef = useRef<THREE.Group>(null)

  const { rocks } = useMemo(() => {
    const items: { x: number; y: number; z: number; s: number; rot: number }[] = []
    for (let i = 0; i < 14; i++) {
      const a = Math.sin(i * 57.1) * 43758.5453
      const b = Math.cos(i * 19.7) * 26443.8329
      const rx = a - Math.floor(a)
      const rz = b - Math.floor(b)
      items.push({
        x: (rx * 2 - 1) * (AQUARIUM_BOUNDS.x - 0.8),
        y: FLOOR_Y - 0.4,
        z: -AQUARIUM_BOUNDS.z + 0.2 + rz * 1.2,
        s: 0.6 + rx * 1.0,
        rot: rx * Math.PI,
      })
    }
    return { rocks: items }
  }, [])

  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#0b1724', roughness: 1, flatShading: true }),
    [],
  )

  return (
    <group ref={groupRef}>
      {/* Gradiente trasero oscuro */}
      <mesh position={[0, 0.5, -AQUARIUM_BOUNDS.z - 0.5]} rotation={[0, 0, 0]}>
        <planeGeometry args={[AQUARIUM_BOUNDS.x * 3.2, AQUARIUM_BOUNDS.y * 2.4, 1, 1]} />
        <meshBasicMaterial color="#041220" transparent opacity={0.95} />
      </mesh>

      {rocks.map((r, i) => (
        <mesh key={i} position={[r.x, r.y + r.s * 0.25, r.z]} rotation={[0.2, r.rot, 0]} scale={[r.s, r.s * 0.6, r.s * 0.5]} material={mat}>
          <dodecahedronGeometry args={[0.5, 0]} />
        </mesh>
      ))}
    </group>
  )
}
