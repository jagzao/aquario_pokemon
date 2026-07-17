import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { AQUARIUM_BOUNDS } from '../../data/pokemon'

type Props = { reducedMotion: boolean }

export function WaterSurface({ reducedMotion }: Props) {
  const meshRef = useRef<THREE.Mesh>(null)
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(AQUARIUM_BOUNDS.x * 2.2, AQUARIUM_BOUNDS.z * 2.2, 32, 24)
    return g
  }, [])

  useFrame(({ clock }) => {
    if (reducedMotion || !meshRef.current) return
    const t = clock.elapsedTime
    const pos = (meshRef.current.geometry as THREE.PlaneGeometry).attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      pos.setZ(i, Math.sin(x * 0.8 + t * 0.9) * 0.08 + Math.cos(y * 0.6 + t * 0.7) * 0.06)
    }
    pos.needsUpdate = true
  })

  return (
    <mesh ref={meshRef} geometry={geo} position={[0, AQUARIUM_BOUNDS.y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <meshStandardMaterial
        color="#3d9bd1"
        transparent
        opacity={0.18}
        side={THREE.DoubleSide}
        metalness={0.35}
        roughness={0.25}
        depthWrite={false}
      />
    </mesh>
  )
}
