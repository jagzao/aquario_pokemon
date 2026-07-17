import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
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
      gl={{ antialias: quality.antialias, powerPreference: 'high-performance' }}
      shadows={false}
      camera={{ position: [0, 1.2, 12], fov: 55, near: 0.1, far: 60 }}
      onPointerMissed={onDeselect}
    >
      <Suspense fallback={<LoadingExperience />}>
        <AquariumScene quality={quality} selectedId={selectedId} onSelect={onSelect} />
      </Suspense>
    </Canvas>
  )
}
