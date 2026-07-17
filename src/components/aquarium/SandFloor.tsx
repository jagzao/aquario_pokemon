import { useMemo, useRef, useLayoutEffect } from 'react'
import * as THREE from 'three'
import { AQUARIUM_BOUNDS, FLOOR_Y } from '../../data/pokemon'

const GEO = new THREE.PlaneGeometry(AQUARIUM_BOUNDS.x * 2.1, AQUARIUM_BOUNDS.z * 2.1, 40, 32)
const positions = GEO.attributes.position as THREE.BufferAttribute
for (let i = 0; i < positions.count; i++) {
  const x = positions.getX(i)
  const y = positions.getY(i)
  const d = Math.sin(x * 0.8) * 0.12 + Math.cos(y * 0.6) * 0.1 + Math.sin(x * 1.4 + y) * 0.06
  positions.setZ(i, d)
}
GEO.computeVertexNormals()

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const STONES = Array.from({ length: 28 }, (_, i) => {
  const rand = mulberry32(i * 127 + 31)
  const rx = rand()
  const rz = rand()
  const x = (rx * 2 - 1) * (AQUARIUM_BOUNDS.x - 0.6)
  const z = (rz * 2 - 1) * (AQUARIUM_BOUNDS.z - 0.5)
  const s = 0.12 + rx * 0.16
  return { x, y: FLOOR_Y - 0.02 + rx * 0.03, z, s, rot: rx * Math.PI }
})

export function SandFloor() {
  const instancedRef = useRef<THREE.InstancedMesh>(null)

  const stoneGeo = useMemo(() => new THREE.DodecahedronGeometry(1, 0), [])
  const stoneMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#5c6b7a', roughness: 1, flatShading: true }),
    [],
  )
  const floorMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#2a3f52',
        roughness: 0.95,
        metalness: 0,
      }),
    [],
  )

  useLayoutEffect(() => {
    const mesh = instancedRef.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const rand = mulberry32(1234)
    STONES.forEach((stone, i) => {
      dummy.position.set(stone.x, stone.y, stone.z)
      dummy.scale.setScalar(stone.s)
      dummy.rotation.set(rand() * 0.2, stone.rot, rand() * 0.2)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }, [])

  return (
    <group>
      <mesh geometry={GEO} rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR_Y, 0]} material={floorMat} />
      <instancedMesh ref={instancedRef} args={[stoneGeo, stoneMat, STONES.length]} />
    </group>
  )
}
