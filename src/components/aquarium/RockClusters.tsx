import { useMemo, useRef, useLayoutEffect } from 'react'
import * as THREE from 'three'
import { FLOOR_Y } from '../../data/pokemon'
import { pushOutOfTunnelXZ } from '../../behaviors/tunnelPath'

const CLUSTERS: { x: number; z: number; count: number; scale: number; hue: number }[] = [
  { x: -4.2, z: -2.4, count: 5, scale: 0.8, hue: 0 },
  { x: 4.5, z: 1.8, count: 4, scale: 0.65, hue: 20 },
  { x: -1.8, z: 3.0, count: 3, scale: 0.55, hue: -15 },
  { x: 2.2, z: -3.2, count: 4, scale: 0.7, hue: 35 },
]

const BASE_GEO = new THREE.DodecahedronGeometry(1, 0)

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function RockClusters() {
  const total = CLUSTERS.reduce((acc, c) => acc + c.count, 0)
  const meshRef = useRef<THREE.InstancedMesh>(null)

  const data = useMemo(() => {
    const out: { matrix: THREE.Matrix4; color: THREE.Color }[] = []
    const dummy = new THREE.Object3D()
    const base = new THREE.Color('#41566b')
    CLUSTERS.forEach((cluster) => {
      const rand = mulberry32(cluster.count * 1000 + Math.round(cluster.x * 100) + Math.round(cluster.z * 100))
      for (let i = 0; i < cluster.count; i++) {
        const angle = (i / cluster.count) * Math.PI * 2 + cluster.hue * 0.01
        const radius = 0.2 + Math.sin(i * 3.1) * 0.25
      let x = cluster.x + Math.cos(angle) * radius
      let z = cluster.z + Math.sin(angle) * radius
      const pos = new THREE.Vector3(x, FLOOR_Y, z)
      pushOutOfTunnelXZ(pos, 0.45)
      x = pos.x
      z = pos.z
      const y = FLOOR_Y + 0.15 + (i % 2) * 0.25 * cluster.scale
      const s = (0.35 + rand() * 0.35) * cluster.scale
      dummy.position.set(x, y, z)
      dummy.scale.set(s * (0.8 + rand() * 0.5), s * (0.6 + rand() * 0.6), s * (0.9 + rand() * 0.4))
      dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI)
      dummy.updateMatrix()
      out.push({ matrix: dummy.matrix.clone(), color: base.clone().offsetHSL(0, 0, (rand() - 0.5) * 0.12) })

      }
    })
    return out
  }, [])

  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }),
    [],
  )

  useLayoutEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    // ponytail: decor no intercepta raycast de clicks a pokemon.
    mesh.raycast = () => {}
    data.forEach((d, i) => {
      mesh.setMatrixAt(i, d.matrix)
      mesh.setColorAt(i, d.color)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [data])

  return (
    <instancedMesh
      ref={meshRef}
      args={[BASE_GEO, mat, total]}
      castShadow={false}
      receiveShadow={false}
    />
  )
}
