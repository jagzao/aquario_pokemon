import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { POKEMON_LIST } from '../../data/pokemon'
import type { Quality } from '../../hooks/useResponsiveQuality'
import type { TunnelMode } from '../../behaviors/worldState'
import { TUNNEL_CURVE, EYE_HEIGHT } from '../../behaviors/tunnelPath'
import { AquariumScene } from './AquariumScene'
import { LoadingExperience } from './LoadingExperience'

POKEMON_LIST.forEach((p) => useGLTF.preload(p.model.path))

const START = TUNNEL_CURVE.getPointAt(0.03)

type Props = {
  quality: Quality
  selectedId: string | null
  onSelect: (id: string) => void
  onDeselect: () => void
  mode: TunnelMode
  paused: boolean
  followId: string | null
  restartKey: number
  ripple: { point: [number, number, number]; key: number } | null
  feed: { point: [number, number, number]; key: number } | null
  onGlassTouch: (point: [number, number, number]) => void
  onOpenHotspot: (id: string) => void
  onTourEnd: () => void
}

export function AquariumCanvas({ quality, onDeselect, ...sceneProps }: Props) {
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
      camera={{ position: [START.x, START.y + EYE_HEIGHT, START.z], fov: 62, near: 0.05, far: 60 }}
      onPointerMissed={onDeselect}
    >
      <Suspense fallback={<LoadingExperience />}>
        <AquariumScene quality={quality} {...sceneProps} />
      </Suspense>
    </Canvas>
  )
}
