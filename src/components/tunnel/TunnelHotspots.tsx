import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { ThreeEvent } from '@react-three/fiber'

export type Hotspot = {
  id: string
  title: string
  text: string
  position: [number, number, number]
}

export const HOTSPOTS: Hotspot[] = [
  {
    id: 'naufragio',
    title: 'El naufragio',
    text: 'Los naufragios se convierten con el tiempo en arrecifes artificiales: sus estructuras dan refugio a peces, corales y crustáceos.',
    position: [-4.0, -1.8, -2.2],
  },
  {
    id: 'coral',
    title: 'Jardín de coral',
    text: 'Los corales son animales coloniales. Crecen apenas unos milímetros al año y albergan cerca de una cuarta parte de la vida marina.',
    position: [2.9, -1.85, 1.1],
  },
  {
    id: 'superficie',
    title: 'La superficie',
    text: 'Cerca de la superficie hay más luz y oxígeno. Muchas especies suben aquí para alimentarse, respirar o tomar el sol.',
    position: [0.2, 2.3, 0.4],
  },
  {
    id: 'profundidad',
    title: 'Zona profunda',
    text: 'Al descender, la luz roja desaparece primero; por eso las zonas profundas se ven azules y frías.',
    position: [5.0, -1.9, -2.3],
  },
]

type Props = {
  onOpen: (id: string) => void
  reducedMotion: boolean
}

export function TunnelHotspots({ onOpen, reducedMotion }: Props) {
  return (
    <group>
      {HOTSPOTS.map((h) => (
        <HotspotMarker key={h.id} hotspot={h} onOpen={onOpen} reducedMotion={reducedMotion} />
      ))}
    </group>
  )
}

function HotspotMarker({ hotspot, onOpen, reducedMotion }: { hotspot: Hotspot; onOpen: (id: string) => void; reducedMotion: boolean }) {
  const ringRef = useRef<THREE.Mesh>(null)

  useFrame((state) => {
    const ring = ringRef.current
    if (!ring) return
    ring.quaternion.copy(state.camera.quaternion)
    if (!reducedMotion) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 2.2) * 0.15
      ring.scale.setScalar(pulse)
    }
  })

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 8) return
    e.stopPropagation()
    onOpen(hotspot.id)
  }

  return (
    <group position={hotspot.position} onClick={handleClick}>
      <mesh>
        <sphereGeometry args={[0.08, 12, 12]} />
        <meshBasicMaterial color="#67e8f9" toneMapped={false} />
      </mesh>
      <mesh ref={ringRef}>
        <ringGeometry args={[0.14, 0.17, 24]} />
        <meshBasicMaterial color="#bfefff" transparent opacity={0.75} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {/* área de toque generosa e invisible */}
      <mesh visible={false}>
        <sphereGeometry args={[0.4, 8, 8]} />
      </mesh>
    </group>
  )
}
