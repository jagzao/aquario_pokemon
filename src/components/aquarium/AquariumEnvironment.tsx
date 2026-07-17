import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { AQUARIUM_BOUNDS, FLOOR_Y } from '../../data/pokemon'

type Props = { decorDensity: number; reducedMotion: boolean }

type Decor = {
  pos: [number, number, number]
  scale: number
  rotY: number
}

function scatter(count: number, seedOffset: number): Decor[] {
  const items: Decor[] = []
  for (let i = 0; i < count; i++) {
    // Pseudoaleatorio determinista para que la escena sea estable entre renders
    const a = Math.sin((i + seedOffset) * 127.1) * 43758.5453
    const b = Math.sin((i + seedOffset) * 311.7) * 26443.8329
    const rx = a - Math.floor(a)
    const rz = b - Math.floor(b)
    items.push({
      pos: [(rx * 2 - 1) * (AQUARIUM_BOUNDS.x - 1), FLOOR_Y, (rz * 2 - 1) * (AQUARIUM_BOUNDS.z - 0.8)],
      scale: 0.5 + rx * 0.8,
      rotY: rx * Math.PI * 2,
    })
  }
  return items
}

const rockGeo = new THREE.DodecahedronGeometry(0.45, 0)
const rockMat = new THREE.MeshStandardMaterial({ color: '#31465e', roughness: 1, flatShading: true })
const plantGeo = new THREE.ConeGeometry(0.12, 1.4, 5)
const plantMat = new THREE.MeshStandardMaterial({ color: '#1d7a5f', roughness: 0.9 })
const coralGeo = new THREE.TorusKnotGeometry(0.18, 0.07, 32, 6)
const coralMat = new THREE.MeshStandardMaterial({ color: '#c2578a', roughness: 0.8 })

export function AquariumEnvironment({ decorDensity, reducedMotion }: Props) {
  const rocks = useMemo(() => scatter(Math.round(8 * decorDensity), 1), [decorDensity])
  const plants = useMemo(() => scatter(Math.round(10 * decorDensity), 40), [decorDensity])
  const corals = useMemo(() => scatter(Math.round(5 * decorDensity), 90), [decorDensity])

  const surfaceRef = useRef<THREE.Mesh>(null)
  const surfaceGeo = useMemo(() => new THREE.PlaneGeometry(AQUARIUM_BOUNDS.x * 2, AQUARIUM_BOUNDS.z * 2, 24, 16), [])

  useFrame(({ clock }) => {
    if (reducedMotion || !surfaceRef.current) return
    const t = clock.elapsedTime
    const pos = (surfaceRef.current.geometry as THREE.PlaneGeometry).attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      pos.setZ(i, Math.sin(x * 1.2 + t * 1.5) * 0.06 + Math.cos(y * 1.5 + t) * 0.05)
    }
    pos.needsUpdate = true
  })

  return (
    <group>
      {/* Suelo de arena */}
      <mesh position={[0, FLOOR_Y - 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[AQUARIUM_BOUNDS.x * 2, AQUARIUM_BOUNDS.z * 2]} />
        <meshStandardMaterial color="#8a7a55" roughness={1} />
      </mesh>

      {/* Superficie del agua */}
      <mesh ref={surfaceRef} geometry={surfaceGeo} position={[0, AQUARIUM_BOUNDS.y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <meshStandardMaterial color="#4aa3d8" transparent opacity={0.25} side={THREE.DoubleSide} metalness={0.4} roughness={0.2} />
      </mesh>

      {rocks.map((r, i) => (
        <mesh key={`rock-${i}`} geometry={rockGeo} material={rockMat} position={[r.pos[0], FLOOR_Y + 0.2 * r.scale, r.pos[2]]} scale={r.scale} rotation={[0, r.rotY, 0]} />
      ))}
      {plants.map((p, i) => (
        <mesh key={`plant-${i}`} geometry={plantGeo} material={plantMat} position={[p.pos[0], FLOOR_Y + 0.7 * p.scale, p.pos[2]]} scale={[p.scale, p.scale, p.scale]} rotation={[0.08, p.rotY, 0.05]} />
      ))}
      {corals.map((c, i) => (
        <mesh key={`coral-${i}`} geometry={coralGeo} material={coralMat} position={[c.pos[0], FLOOR_Y + 0.25, c.pos[2]]} scale={c.scale} rotation={[0, c.rotY, 0]} />
      ))}

      {/* Luz submarina */}
      <ambientLight color="#5d8fc4" intensity={1.7} />
      <directionalLight color="#cfe9ff" intensity={2.2} position={[3, 8, 2]} />
      <pointLight color="#2b5f96" intensity={8} position={[0, AQUARIUM_BOUNDS.y - 0.5, 0]} distance={12} />
    </group>
  )
}
