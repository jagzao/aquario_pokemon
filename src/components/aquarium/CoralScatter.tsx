import { useMemo, useRef, useLayoutEffect } from 'react'
import * as THREE from 'three'
import { AQUARIUM_BOUNDS, FLOOR_Y } from '../../data/pokemon'
import { pushOutOfTunnelXZ } from '../../behaviors/tunnelPath'
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const PALETTE = ['#d4596b', '#e07a5f', '#c2568a', '#9b5de5', '#f2cc8f', '#e07a5f', '#d4596b', '#b56576']

type Instance = { m: THREE.Matrix4; c: THREE.Color }

function buildInstances(count: number, seedOffset: number): Instance[] {
  const rand = mulberry32(seedOffset)
  const out: Instance[] = []
  for (let i = 0; i < count; i++) {
    const rx = rand()
    const rz = rand()
    // Mantén lejos del borde y agrupado en clusters suaves (3 grupos).
    const clusterAngle = (i % 3) * (Math.PI * 2 / 3) + seedOffset
    const cx = Math.cos(clusterAngle) * 2.5
    const cz = Math.sin(clusterAngle) * 1.8
    const x = THREE.MathUtils.clamp(cx + (rx * 2 - 1) * 2.5, -AQUARIUM_BOUNDS.x + 0.8, AQUARIUM_BOUNDS.x - 0.8)
    const z = THREE.MathUtils.clamp(cz + (rz * 2 - 1) * 2.0, -AQUARIUM_BOUNDS.z + 0.8, AQUARIUM_BOUNDS.z - 0.8)
    const s = 0.25 + rx * 0.3
    const obj = new THREE.Object3D()
    const pos = new THREE.Vector3(x, FLOOR_Y + s * 0.35, z)
    pushOutOfTunnelXZ(pos, 0.4)
    obj.position.copy(pos)
    obj.scale.setScalar(s)
    obj.rotation.set(rand() * 0.2, rx * Math.PI * 2, rand() * 0.15)
    obj.updateMatrix()
    const c = new THREE.Color(PALETTE[i % PALETTE.length]).offsetHSL(0, 0, (rx - 0.5) * 0.08)
    out.push({ m: obj.matrix.clone(), c })
  }
  return out
}

export function CoralScatter({ density = 1 }: { density?: number }) {
  const fingerRef = useRef<THREE.InstancedMesh>(null)
  const urchinRef = useRef<THREE.InstancedMesh>(null)

  const fingerCount = Math.round(18 * density)
  const urchinCount = Math.round(10 * density)

  const fingers = useMemo(() => buildInstances(fingerCount, 11), [fingerCount])
  const urchins = useMemo(() => buildInstances(urchinCount, 79), [urchinCount])

  const fingerGeo = useMemo(() => new THREE.TorusKnotGeometry(0.18, 0.06, 24, 6, 2, 3), [])
  const urchinGeo = useMemo(() => new THREE.IcosahedronGeometry(0.18, 0), [])
  const fingerMat = useMemo(
    () => new THREE.MeshStandardMaterial({ roughness: 0.75, flatShading: true }),
    [],
  )
  const urchinMat = useMemo(
    () => new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }),
    [],
  )

  useLayoutEffect(() => {
    const mesh = fingerRef.current
    if (!mesh) return
    // ponytail: corales no interceptan raycast de clicks (pokemon chicos).
    mesh.raycast = () => {}
    fingers.forEach((inst, i) => {
      mesh.setMatrixAt(i, inst.m)
      mesh.setColorAt(i, inst.c)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [fingers])

  useLayoutEffect(() => {
    const mesh = urchinRef.current
    if (!mesh) return
    mesh.raycast = () => {}
    urchins.forEach((inst, i) => {
      mesh.setMatrixAt(i, inst.m)
      mesh.setColorAt(i, inst.c)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [urchins])

  return (
    <group>
      <instancedMesh
        ref={fingerRef}
        args={[fingerGeo, fingerMat, fingerCount]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={urchinRef}
        args={[urchinGeo, urchinMat, urchinCount]}
        castShadow
        receiveShadow
      />
    </group>
  )
}
