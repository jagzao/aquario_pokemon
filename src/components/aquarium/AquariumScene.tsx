import { useRef } from 'react'
import { OrbitControls } from '@react-three/drei'
import { POKEMON_LIST } from '../../data/pokemon'
import type { Quality } from '../../hooks/useResponsiveQuality'
import type { PokemonAvailability } from '../../types/pokemon'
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
import { CameraRig } from './CameraRig'
import { EnvironmentModels } from './EnvironmentModels'
import type * as THREE from 'three'

type Props = {
  quality: Quality
  selectedId: string | null
  onSelect: (id: string) => void
  availability: Record<string, PokemonAvailability>
  onModelBroken: (id: string) => void
}

export function AquariumScene({ quality, selectedId, onSelect, availability, onModelBroken }: Props) {
  const pokemonRefs = useRef<Map<string, React.RefObject<THREE.Group | null>>>(new Map())

  const handleRegister = (id: string, ref: React.RefObject<THREE.Group | null>) => {
    pokemonRefs.current.set(id, ref)
  }

  return (
    <>
      <color attach="background" args={['#03152b']} />
      {/* Fog más cercano + tono azul medio: genera gradiente de profundidad natural. */}
      <fog attach="fog" args={['#0a3a66', 7, 30]} />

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

      {POKEMON_LIST.filter((p) => availability[p.id] === 'ready').map((p) => (
        <PokemonModel
          key={p.id}
          pokemon={p}
          selected={selectedId === p.id}
          reducedMotion={quality.reducedMotion}
          onSelect={onSelect}
          onRegister={handleRegister}
          onBroken={onModelBroken}
        />
      ))}

      <CameraRig selectedId={selectedId} reducedMotion={quality.reducedMotion} pokemonRefs={pokemonRefs} />

      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={7}
        maxDistance={17}
        minPolarAngle={Math.PI / 3}
        maxPolarAngle={Math.PI / 1.85}
        minAzimuthAngle={-Math.PI / 2.5}
        maxAzimuthAngle={Math.PI / 2.5}
        target={[0, 0, 0]}
        enableDamping
        dampingFactor={0.04}
      />
    </>
  )
}
