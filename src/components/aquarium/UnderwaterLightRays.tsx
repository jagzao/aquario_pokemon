import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { AQUARIUM_BOUNDS } from '../../data/pokemon'

const RAY_COUNT = 2

export function UnderwaterLightRays() {
  const groupRef = useRef<THREE.Group>(null)

  const rays = useMemo(
    () =>
      Array.from({ length: RAY_COUNT }, (_, i) => {
        const angle = -0.08 + i * 0.16
        return {
          x: Math.sin(angle) * (AQUARIUM_BOUNDS.x * 0.45),
          z: -AQUARIUM_BOUNDS.z * 0.2 + i * 1.6,
          topWidth: 0.1,
          bottomWidth: 0.35,
          phase: i * 2.5,
        }
      }),
    [],
  )

  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(1, 0.1, 1, 8, 1, true)
    g.translate(0, -0.5, 0)
    return g
  }, [])

  useFrame(({ clock }) => {
    if (!groupRef.current) return
    groupRef.current.children.forEach((child, i) => {
      const mesh = child as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
      const t = clock.elapsedTime * 0.12 + rays[i].phase
      mesh.rotation.z = Math.sin(t) * 0.015 + 0.025
      mesh.rotation.y = Math.sin(t * 0.25) * 0.008
      mesh.material.opacity = 0.008 + Math.sin(t * 0.4) * 0.003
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
          scale={[r.bottomWidth, AQUARIUM_BOUNDS.y * 1.2, r.bottomWidth]}
        >
          <meshBasicMaterial
            color="#d6efff"
            transparent
            opacity={0.005}
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  )
}
