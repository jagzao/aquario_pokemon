import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FLOOR_Y } from '../../data/pokemon'
import { pushOutOfTunnelXZ } from '../../behaviors/tunnelPath'

const PATCHES = [
  { x: -4.2, z: 0.2, count: 7, tall: 0.75, color: '#0f5c4e' },
  { x: 3.8, z: -0.8, count: 6, tall: 0.65, color: '#146b57' },
  { x: -2.2, z: 2.6, count: 5, tall: 0.55, color: '#186b4f' },
  { x: 2.4, z: 2.0, count: 6, tall: 0.7, color: '#0d4d45' },
  // ponytail: patches extra para llenar fondo y dar sensación de ecosistema.
  { x: -5.5, z: -1.5, count: 5, tall: 0.6, color: '#11524a' },
  { x: 5.2, z: 2.6, count: 5, tall: 0.6, color: '#0c5447' },
  { x: 0.5, z: -3.4, count: 6, tall: 0.7, color: '#136b54' },
  { x: -3.5, z: 3.4, count: 4, tall: 0.55, color: '#0a4d44' },
]

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function SeaPlants({ density }: { density: number }) {
  const total = Math.round(PATCHES.reduce((acc, p) => acc + p.count, 0) * density)
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const dummyRef = useRef(new THREE.Object3D())

  const instances = useMemo(() => {
    const out: { matrix: THREE.Matrix4; color: THREE.Color; phase: number }[] = []
    const dummy = new THREE.Object3D()
    PATCHES.forEach((patch) => {
      const rand = mulberry32(Math.round(patch.x * 100) + Math.round(patch.z * 100))
      const count = Math.round(patch.count * density)
      for (let i = 0; i < count; i++) {
        const rx = rand()
        const rz = rand()
        let x = patch.x + (rx * 2 - 1) * 0.9
        let z = patch.z + (rz * 2 - 1) * 0.7
        const pos = new THREE.Vector3(x, FLOOR_Y, z)
        pushOutOfTunnelXZ(pos, 0.4)
        x = pos.x
        z = pos.z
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
    const dummy = dummyRef.current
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
