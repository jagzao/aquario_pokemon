import { useRef } from 'react'
import { POKEMON_LIST } from '../../data/pokemon'
import type { Quality } from '../../hooks/useResponsiveQuality'
import type { PokemonAvailability } from '../../types/pokemon'
import type { TunnelMode } from '../../behaviors/worldState'
import { PokemonModel } from '../pokemon/PokemonModel'
import { SandFloor } from './SandFloor'
import { RockClusters } from './RockClusters'
import { SeaPlants } from './SeaPlants'
import { CoralScatter } from './CoralScatter'
import { UnderwaterLightRays } from './UnderwaterLightRays'
import { SuspendedParticles } from './SuspendedParticles'
import { BubbleParticles } from './BubbleParticles'
import { WaterSurface } from './WaterSurface'
import { AquariumBounds } from './AquariumBounds'
import { UnderwaterBackdrop } from './UnderwaterBackdrop'
import { EnvironmentModels } from './EnvironmentModels'
import { AquariumTunnel } from '../tunnel/AquariumTunnel'
import { TunnelHotspots } from '../tunnel/TunnelHotspots'
import { TunnelFloorSign } from '../tunnel/TunnelFloorSign'
import { FoodParticles } from '../tunnel/FoodParticles'
import { TunnelCameraController } from '../tunnel/TunnelCameraController'
import type * as THREE from 'three'

type Props = {
  quality: Quality
  selectedId: string | null
  onSelect: (id: string) => void
  availability: Record<string, PokemonAvailability>
  onModelBroken: (id: string) => void
  mode: TunnelMode
  paused: boolean
  tourRestartKey: number
  followId: string | null
  onTourEnd: () => void
  onOpenHotspot: (id: string) => void
  onGlassTouch: (point: [number, number, number]) => void
  feed: { point: [number, number, number]; key: number } | null
  ripple: { point: [number, number, number]; key: number } | null
}

export function AquariumScene({
  quality,
  selectedId,
  onSelect,
  availability,
  onModelBroken,
  mode,
  paused,
  tourRestartKey,
  followId,
  onTourEnd,
  onOpenHotspot,
  onGlassTouch,
  feed,
  ripple,
}: Props) {
  const pokemonRefs = useRef<Map<string, React.RefObject<THREE.Group | null>>>(new Map())

  const handleRegister = (id: string, ref: React.RefObject<THREE.Group | null>) => {
    pokemonRefs.current.set(id, ref)
  }

  return (
    <>
      <color attach="background" args={['#03152b']} />
      {/* Fog denso: fondo de pecera gigante, gradiente de profundidad. */}
      <fog attach="fog" args={['#0a3a66', 6, 26]} />

      {/* Cielo submarino: hemi brillante + dir desde arriba con sombras suaves. */}
      <hemisphereLight color="#bfe9ff" groundColor="#0a1f3a" intensity={1.1} />
      <ambientLight color="#5d8fc4" intensity={0.25} />
      <directionalLight
        color="#eaf6ff"
        intensity={2.0}
        position={[1.5, 11, 3]}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={30}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-bias={-0.0008}
        shadow-normalBias={0.04}
      />
      {/* Fill frío desde lateral izquierdo para leer siluetas. */}
      <directionalLight color="#7fb6dc" intensity={0.45} position={[-6, 2, 4]} />
      {/* Punto fondo: evita que lejanía quede negra. */}
      <pointLight color="#2b5f96" intensity={1.0} position={[0, -0.5, -5]} distance={18} />

      <UnderwaterBackdrop />
      <EnvironmentModels quality={quality} />
      <SandFloor />
      <RockClusters />
      <SeaPlants density={quality.decorDensity} />
      <CoralScatter density={quality.decorDensity} />
      <WaterSurface reducedMotion={quality.reducedMotion} />
      <UnderwaterLightRays />
      <SuspendedParticles count={Math.floor(quality.bubbleCount * 0.6)} reducedMotion={quality.reducedMotion} />
      <BubbleParticles count={quality.bubbleCount} reducedMotion={quality.reducedMotion} />
      <AquariumBounds />

      <AquariumTunnel
        isMobile={quality.isMobile}
        reducedMotion={quality.reducedMotion}
        ripple={ripple}
        onGlassTouch={onGlassTouch}
      />
      <TunnelHotspots onOpen={onOpenHotspot} reducedMotion={quality.reducedMotion} />
      <TunnelFloorSign />
      <FoodParticles feed={feed} />

      {POKEMON_LIST.filter((p) => availability[p.id] === 'ready').map((p) => (
        <PokemonModel
          key={p.id}
          pokemon={p}
          selected={selectedId === p.id}
          reducedMotion={quality.reducedMotion}
          onSelect={onSelect}
          onRegister={handleRegister}
          onBroken={onModelBroken}
          allRefs={pokemonRefs}
        />
      ))}

      <TunnelCameraController
        mode={mode}
        paused={paused}
        followId={followId}
        restartKey={tourRestartKey}
        reducedMotion={quality.reducedMotion}
        pokemonRefs={pokemonRefs}
        onTourEnd={onTourEnd}
      />
    </>
  )
}
