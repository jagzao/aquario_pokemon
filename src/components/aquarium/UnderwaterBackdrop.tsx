import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { AQUARIUM_BOUNDS, FLOOR_Y } from '../../data/pokemon'

export function UnderwaterBackdrop() {
  const groupRef = useRef<THREE.Group>(null)

  const { rocks, mat } = useMemo(() => {
    const items: { x: number; y: number; z: number; s: number; rot: number }[] = []
    for (let i = 0; i < 6; i++) {
      const a = Math.sin(i * 57.1) * 43758.5453
      const b = Math.cos(i * 19.7) * 26443.8329
      const rx = a - Math.floor(a)
      const rz = b - Math.floor(b)
      items.push({
        x: (rx * 2 - 1) * (AQUARIUM_BOUNDS.x - 1.4),
        y: FLOOR_Y - 0.4,
        z: -AQUARIUM_BOUNDS.z + 0.4 + rz * 0.7,
        s: 0.5 + rx * 0.7,
        rot: rx * Math.PI,
      })
    }
    return { rocks: items, mat: new THREE.MeshStandardMaterial({ color: '#0b1724', roughness: 1, flatShading: true }) }
  }, [])

  return (
    <group ref={groupRef}>
      {rocks.map((r, i) => (
        <mesh key={i} position={[r.x, r.y + r.s * 0.25, r.z]} rotation={[0.2, r.rot, 0]} scale={[r.s, r.s * 0.6, r.s * 0.5]} material={mat}>
          <dodecahedronGeometry args={[0.5, 0]} />
        </mesh>
      ))}
    </group>
  )
}
