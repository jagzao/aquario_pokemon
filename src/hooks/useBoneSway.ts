import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { BoneSwayBone } from '../types/pokemon'

/** Nunca queda completamente congelada, incluso con velocidad efectiva ~0. */
const MIN_FREQUENCY = 0.6

type CachedBone = { bone: THREE.Bone; config: BoneSwayBone; restRotation: number }
type Cache = { mesh: THREE.SkinnedMesh; bones: CachedBone[] }

/**
 * Vaivén procedural de huesos (ej. cola) para GLB rigged sin clips grabados.
 * Busca los huesos por nombre una sola vez (se invalida si el SkinnedMesh
 * cambia, ej. HMR) y aplica una rotación seno por frame sobre el eje
 * declarado, con fase progresiva por segmento. Huesos no encontrados en el
 * GLB se omiten en silencio — nunca rompe el render.
 */
export function useBoneSway(
  meshRef: React.RefObject<THREE.SkinnedMesh | null>,
  config: BoneSwayBone[] | undefined,
  baseSpeed: number,
  selected: boolean,
) {
  const cacheRef = useRef<Cache | null>(null)

  useFrame(({ clock }) => {
    if (!config || config.length === 0) return
    const mesh = meshRef.current
    if (!mesh || !mesh.skeleton) return

    if (cacheRef.current === null || cacheRef.current.mesh !== mesh) {
      const bones: CachedBone[] = []
      for (const boneConfig of config) {
        const bone = mesh.skeleton.bones.find((b) => b.name === boneConfig.boneName)
        if (!bone) continue
        bones.push({ bone, config: boneConfig, restRotation: bone.rotation[boneConfig.axis] })
      }
      cacheRef.current = { mesh, bones }
    }

    const speedFactor = selected ? 0.35 : 1
    const frequency = Math.max(MIN_FREQUENCY, baseSpeed * speedFactor * 3)
    const time = clock.elapsedTime

    for (const { bone, config: boneConfig, restRotation } of cacheRef.current.bones) {
      bone.rotation[boneConfig.axis] =
        restRotation + Math.sin(time * frequency + boneConfig.phaseOffset) * boneConfig.amplitude
    }
  })
}
