import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { POKEMON_LIST } from '../../data/pokemon'
import type { Quality } from '../../hooks/useResponsiveQuality'
import { AquariumScene } from './AquariumScene'
import { LoadingExperience } from './LoadingExperience'

POKEMON_LIST.forEach((p) => useGLTF.preload(p.model.path))

type Props = {
  quality: Quality
  selectedId: string | null
  onSelect: (id: string) => void
  onDeselect: () => void
}

export function AquariumCanvas({ quality, selectedId, onSelect, onDeselect }: Props) {
  return (
    <Canvas
      frameloop="always"
      dpr={quality.dpr}
      gl={{
        antialias: quality.antialias,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.15,
        outputColorSpace: THREE.SRGBColorSpace,
      }}
      shadows={false}
      camera={{ position: [0, 1.2, 12], fov: 55, near: 0.1, far: 60 }}
      onPointerMissed={onDeselect}
      onCreated={(state) => {
        // Expone la escena para inspección en tests e2e (Playwright); sin costo en runtime.
        const w = window as unknown as {
          __aquariumScene?: THREE.Scene
          __getPokemonWorldBox?: (id: string) => { min: number[]; max: number[] } | null
          __getBoneRotation?: (id: string, boneName: string) => number | null
        }
        w.__aquariumScene = state.scene
        w.__getPokemonWorldBox = (id) => {
          const obj = state.scene.getObjectByName(id)
          if (!obj) return null
          const box = new THREE.Box3().setFromObject(obj)
          return { min: box.min.toArray(), max: box.max.toArray() }
        }
        w.__getBoneRotation = (id, boneName) => {
          const obj = state.scene.getObjectByName(id)
          if (!obj) return null
          let found: THREE.Bone | null = null
          obj.traverse((child) => {
            if (found) return
            const skinned = child as THREE.SkinnedMesh
            if (skinned.isSkinnedMesh) {
              const bone = skinned.skeleton.bones.find((b) => b.name === boneName)
              if (bone) found = bone
            }
          })
          return found ? (found as THREE.Bone).rotation.y : null
        }
      }}
    >
      <Suspense fallback={<LoadingExperience />}>
        <AquariumScene quality={quality} selectedId={selectedId} onSelect={onSelect} />
      </Suspense>
    </Canvas>
  )
}
