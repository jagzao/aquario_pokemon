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
      {/* Paleta HUD Holográfico (globals.css): --background-deep/--background-mid,
          mismo gradiente que ya usa el fondo 2D — el vacío del túnel se siente
          como continuación literal de la página, no como una escena aparte. */}
      <color attach="background" args={['#01050b']} />
      {/* Niebla = "agua a la distancia". #062334 (casi negro) hacía que el
          extremo del túnel en Explorar fundiera a negro puro en vez de a un
          gradiente de agua (ítem 3 de aquarium-collision-naturalness.md) —
          azul más presente para que la lejanía se lea como profundidad. */}
      <fog attach="fog" args={['#0e4a70', 6, 26]} />

      {/* Cielo submarino: hemi + dir desde arriba, sesgados a cian. La luz clave
          se mantiene casi blanca (solo sesgo cian sutil) para no aplanar el volumen. */}
      <hemisphereLight color="#7fe9f5" groundColor="#01050b" intensity={1.1} />
      <ambientLight color="#3b82f6" intensity={0.25} />
      <directionalLight
        color="#dffbff"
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
      <directionalLight color="#3b82f6" intensity={0.45} position={[-6, 2, 4]} />
      {/* Punto fondo: evita que lejanía quede negra. */}
      <pointLight color="#0e7a94" intensity={1.0} position={[0, -0.5, -5]} distance={18} />
      {/* Remate del extremo del túnel (ítem 3): sin esto, mirar "al frente"
          desde t≈TOUR_T_MAX era vidrio este + background puro (#01050b) —
          el rincón más oscuro del recorrido en Explorar. */}
      <pointLight color="#35c4e8" intensity={1.6} position={[6.2, 0.4, 2.4]} distance={11} />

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
          isMobile={quality.isMobile}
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
