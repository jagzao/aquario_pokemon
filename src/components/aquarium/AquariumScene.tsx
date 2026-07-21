import { useRef } from 'react'
import { OrbitControls } from '@react-three/drei'
import { POKEMON_LIST } from '../../data/pokemon'
import type { Quality } from '../../hooks/useResponsiveQuality'
import type { PokemonAvailability } from '../../types/pokemon'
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
      <color attach="background" args={['#051830']} />
      <fog attach="fog" args={['#0a2740', 9, 34]} />

      <ambientLight color="#3a5d7a" intensity={0.7} />
      <hemisphereLight color="#8fd4f5" groundColor="#06182a" intensity={0.7} />
      <directionalLight color="#dff6ff" intensity={1.3} position={[2, 10, 4]} />
      <pointLight color="#4a9cc7" intensity={2.0} position={[-2.5, 1.5, 3]} distance={16} />
      <pointLight color="#2b6a9c" intensity={1.2} position={[3, -0.5, -2]} distance={14} />
      <spotLight color="#6ecbf5" intensity={1.0} position={[0, 6, 0]} angle={0.5} penumbra={0.6} distance={18} />

      <UnderwaterBackdrop />
      <EnvironmentModels quality={quality} />
      <SandFloor />
      <RockClusters />
      <SeaPlants density={quality.decorDensity} />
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
