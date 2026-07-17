import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FLOOR_Y } from '../../data/pokemon'

const PATCHES = [
  { x: -3.8, z: 0.6, count: 14, tall: 1.5, color: '#0f5c4e' },
  { x: 3.6, z: -1.2, count: 10, tall: 1.3, color: '#146b57' },
  { x: -2.2, z: 2.8, count: 8, tall: 1.1, color: '#186b4f' },
  { x: 2.8, z: 2.2, count: 11, tall: 1.4, color: '#0d4d45' },
  { x: 0.8, z: -3.0, count: 9, tall: 1.2, color: '#1a5e52' },
]

export function SeaPlants({ density }: { density: number }) {
  const total = Math.round(PATCHES.reduce((acc, p) => acc + p.count, 0) * density)
  const meshRef = useRef<THREE.InstancedMesh>(null)

  const instances = useMemo(() => {
    const out: { matrix: THREE.Matrix4; color: THREE.Color; phase: number }[] = []
    const dummy = new THREE.Object3D()
    PATCHES.forEach((patch) => {
      const count = Math.round(patch.count * density)
      for (let i = 0; i < count; i++) {
        const a = Math.sin(i * 12.7 + patch.x) * 43758.5453
        const b = Math.cos(i * 31.1 + patch.z) * 26443.8329
        const rx = a - Math.floor(a)
        const rz = b - Math.floor(b)
        const x = patch.x + (rx * 2 - 1) * 0.9
        const z = patch.z + (rz * 2 - 1) * 0.7
        const height = patch.tall * (0.7 + rx * 0.5)
        const lean = (rz - 0.5) * 0.6
        dummy.position.set(x, FLOOR_Y + height * 0.5, z)
        dummy.scale.set(0.06 + rx * 0.02, height, 0.06 + rx * 0.02)
        dummy.rotation.set(lean * 0.4, rx * Math.PI * 2, lean * 0.2)
        dummy.updateMatrix()
        out.push({
          matrix: dummy.matrix.clone(),
          color: new THREE.Color(patch.color).offsetHSL(0, 0, (rx - 0.5) * 0.1),
          phase: rx * Math.PI * 2,
        })
      }
    })
    return out
  }, [density])

  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.85,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      }),
    [],
  )

  const baseGeo = useMemo(() => new THREE.CylinderGeometry(0.04, 0.07, 1, 5, 4, true), [])

  useFrame(({ clock }) => {
    if (!meshRef.current) return
    const dummy = new THREE.Object3D()
    instances.forEach((inst, i) => {
      const t = clock.elapsedTime * 0.8 + inst.phase
      dummy.position.setFromMatrixPosition(inst.matrix)
      dummy.rotation.set(0, Math.sin(t) * 0.08, 0)
      dummy.scale.setFromMatrixScale(inst.matrix)
      dummy.updateMatrix()
      meshRef.current!.setMatrixAt(i, dummy.matrix)
      meshRef.current!.setColorAt(i, inst.color)
    })
    meshRef.current.instanceMatrix.needsUpdate = true
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true
  })

  return (
    <instancedMesh
      ref={meshRef}
      args={[baseGeo, mat, total]}
      castShadow={false}
      receiveShadow={false}
    />
  )
}
