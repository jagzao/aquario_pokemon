import { useRef } from 'react'
import { POKEMON_LIST } from '../../data/pokemon'
import type { Quality } from '../../hooks/useResponsiveQuality'
import type { TunnelMode } from '../../behaviors/worldState'
import { PokemonModel } from '../pokemon/PokemonModel'
import { SandFloor } from './SandFloor'
import { RockClusters } from './RockClusters'
import { SeaPlants } from './SeaPlants'
import { UnderwaterLightRays } from './UnderwaterLightRays'
import { SuspendedParticles } from './SuspendedParticles'
import { BubbleParticles } from './BubbleParticles'
import { WaterSurface } from './WaterSurface'
import { AquariumBounds } from './AquariumBounds'
import { UnderwaterBackdrop } from './UnderwaterBackdrop'
import { EnvironmentModels } from './EnvironmentModels'
import { AquariumTunnel } from '../tunnel/AquariumTunnel'
import { TunnelCameraController } from '../tunnel/TunnelCameraController'
import { TunnelHotspots } from '../tunnel/TunnelHotspots'
import { FoodParticles } from '../tunnel/FoodParticles'
import type * as THREE from 'three'

type Props = {
  quality: Quality
  selectedId: string | null
  onSelect: (id: string) => void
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

export function AquariumScene({
  quality,
  selectedId,
  onSelect,
  mode,
  paused,
  followId,
  restartKey,
  ripple,
  feed,
  onGlassTouch,
  onOpenHotspot,
  onTourEnd,
}: Props) {
  const pokemonRefs = useRef<Map<string, React.RefObject<THREE.Group | null>>>(new Map())

  const handleRegister = (id: string, ref: React.RefObject<THREE.Group | null>) => {
    pokemonRefs.current.set(id, ref)
  }

  return (
    <>
      <color attach="background" args={['#051830']} />
      <fog attach="fog" args={['#0a2740', 5, 24]} />

      {/* Base ambient */}
      <ambientLight color="#3a5d7a" intensity={0.6} />
      <hemisphereLight color="#8fd4f5" groundColor="#06182a" intensity={0.6} />

      {/* Top light favoring Psyduck surface zone */}
      <directionalLight color="#dff6ff" intensity={1.0} position={[1.5, 9, 3]} />
      <pointLight color="#fff4c2" intensity={1.2} position={[-1.5, 2.4, 1.5]} distance={8} />

      {/* Mid light for Squirtle readability */}
      <pointLight color="#67e8f9" intensity={1.0} position={[2.2, -0.3, 2.2]} distance={7} />

      {/* Back light for Gyarados against backdrop */}
      <pointLight color="#4a9cc7" intensity={1.6} position={[-2.0, -1.0, -3.0]} distance={14} />
      <spotLight color="#6ecbf5" intensity={0.9} position={[-3, 4, -4]} angle={0.5} penumbra={0.7} distance={16} />

      <UnderwaterBackdrop />
      <EnvironmentModels quality={quality} />
      <SandFloor />
      <RockClusters />
      <SeaPlants density={quality.decorDensity} />
      <WaterSurface reducedMotion={quality.reducedMotion} />
      <UnderwaterLightRays />
      <SuspendedParticles count={Math.floor(quality.bubbleCount * 0.5)} reducedMotion={quality.reducedMotion} />
      <BubbleParticles count={quality.bubbleCount} reducedMotion={quality.reducedMotion} />
      <AquariumBounds />

      <AquariumTunnel
        isMobile={quality.isMobile}
        reducedMotion={quality.reducedMotion}
        ripple={ripple}
        onGlassTouch={onGlassTouch}
      />
      <TunnelHotspots onOpen={onOpenHotspot} reducedMotion={quality.reducedMotion} />
      <FoodParticles feed={feed} />

      {POKEMON_LIST.map((p) => (
        <PokemonModel
          key={p.id}
          pokemon={p}
          selected={selectedId === p.id}
          reducedMotion={quality.reducedMotion}
          onSelect={onSelect}
          onRegister={handleRegister}
        />
      ))}

      <TunnelCameraController
        mode={mode}
        paused={paused}
        followId={followId}
        restartKey={restartKey}
        reducedMotion={quality.reducedMotion}
        pokemonRefs={pokemonRefs}
        onTourEnd={onTourEnd}
      />
    </>
  )
}
