import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { AQUARIUM_BOUNDS } from '../../data/pokemon'

const RAY_COUNT = 5

export function UnderwaterLightRays() {
  const groupRef = useRef<THREE.Group>(null)

  const rays = useMemo(
    () =>
      Array.from({ length: RAY_COUNT }, (_, i) => ({
        x: -AQUARIUM_BOUNDS.x + (i / (RAY_COUNT - 1)) * AQUARIUM_BOUNDS.x * 2,
        z: -AQUARIUM_BOUNDS.z + ((i * 7.3) % 1.8),
        width: 0.7 + (i % 3) * 0.4,
        phase: i * 1.3,
      })),
    [],
  )

  useFrame(({ clock }) => {
    if (!groupRef.current) return
    groupRef.current.children.forEach((child, i) => {
      const mesh = child as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
      const t = clock.elapsedTime * 0.25 + rays[i].phase
      mesh.rotation.z = Math.sin(t) * 0.04
      mesh.material.opacity = 0.04 + Math.sin(t * 0.7) * 0.015
    })
  })

  return (
    <group ref={groupRef}>
      {rays.map((r, i) => (
        <mesh
          key={i}
          position={[r.x, 0, r.z]}
          rotation={[0.1, 0, 0]}
        >
          <planeGeometry args={[r.width, AQUARIUM_BOUNDS.y * 2.2, 1, 4]} />
          <meshBasicMaterial
            color="#aaddff"
            transparent
            opacity={0.045}
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  )
}
