import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { AQUARIUM_BOUNDS } from '../../data/pokemon'

const RAY_COUNT = 6

export function UnderwaterLightRays() {
  const groupRef = useRef<THREE.Group>(null)

  const rays = useMemo(
    () =>
      Array.from({ length: RAY_COUNT }, (_, i) => {
        const t = i / (RAY_COUNT - 1)
        const angle = -0.4 + t * 0.8
        return {
          x: Math.sin(angle) * (AQUARIUM_BOUNDS.x * 0.85),
          z: -AQUARIUM_BOUNDS.z + 0.3 + i * 0.7,
          // ponytail: conos anchos y bajos = rayos difusos, no focos teatrales.
          width: 1.6 + (i % 3) * 0.5,
          phase: i * 1.7,
          heightMul: 1.4 + (i % 4) * 0.15,
          // ponytail: opacidad individual por rayo → variación natural.
          baseOpacity: 0.045 + (i % 3) * 0.012,
        }
      }),
    [],
  )

  const geo = useMemo(() => {
    // Cono muy ancho en la base, vértice casi plano arriba → luz "derramada"
    // desde la superficie, no un cilindro recortado tipo spot de teatro.
    const g = new THREE.CylinderGeometry(0.15, 1.4, 1, 16, 1, true)
    g.translate(0, -0.5, 0)
    return g
  }, [])

  useFrame(({ clock }) => {
    if (!groupRef.current) return
    groupRef.current.children.forEach((child, i) => {
      const mesh = child as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
      const r = rays[i]
      const t = clock.elapsedTime * 0.18 + r.phase
      // Movimiento muy lento y pequeño: leen como rayos que se desplazan
      // con la corriente, no como faros moviéndose.
      mesh.rotation.z = Math.sin(t) * 0.025 + 0.03
      mesh.rotation.y = Math.sin(t * 0.4) * 0.02
      mesh.material.opacity = r.baseOpacity + Math.sin(t * 0.6) * 0.015
    })
  })

  return (
    <group ref={groupRef}>
      {rays.map((r, i) => (
        <mesh
          key={i}
          position={[r.x, AQUARIUM_BOUNDS.y - 0.1, r.z]}
          rotation={[0.04, 0, 0]}
          geometry={geo}
          scale={[r.width, AQUARIUM_BOUNDS.y * r.heightMul, r.width]}
        >
          <meshBasicMaterial
            color="#bdf0ff"
            transparent
            opacity={r.baseOpacity}
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            fog={false}
          />
        </mesh>
      ))}
    </group>
  )
}
