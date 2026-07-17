import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { AQUARIUM_BOUNDS } from '../../data/pokemon'

const RAY_COUNT = 5

export function UnderwaterLightRays() {
  const groupRef = useRef<THREE.Group>(null)

  const rays = useMemo(
    () =>
      Array.from({ length: RAY_COUNT }, (_, i) => {
        const angle = -0.25 + i * 0.14 + (i % 2) * 0.05
        return {
          x: Math.sin(angle) * (AQUARIUM_BOUNDS.x * 0.7),
          z: -AQUARIUM_BOUNDS.z + 0.8 + i * 0.7,
          topWidth: 0.2 + (i % 3) * 0.12,
          bottomWidth: 1.0 + (i % 3) * 0.4,
          phase: i * 1.3,
        }
      }),
    [],
  )

  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(1, 0.2, 1, 8, 1, true)
    g.translate(0, -0.5, 0)
    return g
  }, [])

  useFrame(({ clock }) => {
    if (!groupRef.current) return
    groupRef.current.children.forEach((child, i) => {
      const mesh = child as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
      const t = clock.elapsedTime * 0.25 + rays[i].phase
      mesh.rotation.z = Math.sin(t) * 0.03 + 0.08
      mesh.rotation.y = Math.sin(t * 0.4) * 0.02
      mesh.material.opacity = 0.025 + Math.sin(t * 0.7) * 0.012
    })
  })

  return (
    <group ref={groupRef}>
      {rays.map((r, i) => (
        <mesh
          key={i}
          position={[r.x, AQUARIUM_BOUNDS.y - 0.1, r.z]}
          rotation={[0.05, 0, 0]}
          geometry={geo}
          scale={[r.bottomWidth, AQUARIUM_BOUNDS.y * 2.1, r.bottomWidth]}
        >
          <meshBasicMaterial
            color="#bfe8ff"
            transparent
            opacity={0.03}
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  )
}
