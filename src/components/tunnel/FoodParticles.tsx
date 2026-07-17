import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FOOD_WINDOW } from '../../behaviors/worldState'

type Props = {
  feed: { point: [number, number, number]; key: number } | null
}

const COUNT = 10
const tmpM = new THREE.Matrix4()
const tmpV = new THREE.Vector3()

/** Pellets genéricos de comida que caen lentamente desde arriba del punto de alimentación. */
export function FoodParticles({ feed }: Props) {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const start = useRef<number | null>(null)
  const lastKey = useRef<number | null>(null)

  const seeds = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => ({
        x: Math.sin(i * 2.7) * 0.35,
        z: Math.cos(i * 1.9) * 0.35,
        fall: 0.16 + (i % 4) * 0.05,
        phase: i * 1.3,
      })),
    [],
  )

  useFrame((state) => {
    const mesh = meshRef.current
    if (!mesh || !feed) return
    if (lastKey.current !== feed.key) {
      lastKey.current = feed.key
      start.current = state.clock.elapsedTime
    }
    if (start.current === null) start.current = state.clock.elapsedTime
    const t = state.clock.elapsedTime - start.current
    const life = t / FOOD_WINDOW
    mesh.visible = life < 1
    if (!mesh.visible) return
    for (let i = 0; i < COUNT; i++) {
      const s = seeds[i]
      tmpV.set(
        feed.point[0] + s.x + Math.sin(t * 1.5 + s.phase) * 0.05,
        feed.point[1] + 1.4 - t * s.fall,
        feed.point[2] + s.z + Math.cos(t * 1.2 + s.phase) * 0.05,
      )
      const scale = life > 0.75 ? Math.max(0.001, 1 - (life - 0.75) / 0.25) : 1
      tmpM.makeScale(scale, scale, scale)
      tmpM.setPosition(tmpV)
      mesh.setMatrixAt(i, tmpM)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  if (!feed) return null

  return (
    <instancedMesh key={feed.key} ref={meshRef} args={[undefined, undefined, COUNT]} frustumCulled={false}>
      <sphereGeometry args={[0.035, 6, 6]} />
      <meshStandardMaterial color="#d9a066" roughness={0.9} />
    </instancedMesh>
  )
}
