import { OrbitControls } from '@react-three/drei'
import { POKEMON_LIST } from '../../data/pokemon'
import type { Quality } from '../../hooks/useResponsiveQuality'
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

type Props = {
  quality: Quality
  selectedId: string | null
  onSelect: (id: string) => void
}

export function AquariumScene({ quality, selectedId, onSelect }: Props) {
  return (
    <>
      <color attach="background" args={['#010713']} />
      <fog attach="fog" args={['#03182b', 7, 30]} />

      <ambientLight color="#2b4d6e" intensity={0.55} />
      <hemisphereLight color="#6ecbf5" groundColor="#041220" intensity={0.55} />
      <directionalLight color="#bfe8ff" intensity={1.2} position={[2, 10, 4]} />
      <pointLight color="#3a8cc7" intensity={1.5} position={[-3, 2, 3]} distance={14} />
      <pointLight color="#2b6a9c" intensity={1.0} position={[3, -1, -3]} distance={12} />

      <UnderwaterBackdrop />
      <SandFloor />
      <RockClusters />
      <SeaPlants density={quality.decorDensity} />
      <WaterSurface reducedMotion={quality.reducedMotion} />
      <UnderwaterLightRays />
      <SuspendedParticles count={Math.floor(quality.bubbleCount * 0.6)} reducedMotion={quality.reducedMotion} />
      <BubbleParticles count={quality.bubbleCount} reducedMotion={quality.reducedMotion} />
      <AquariumBounds />

      {POKEMON_LIST.map((p) => (
        <PokemonModel
          key={p.id}
          pokemon={p}
          selected={selectedId === p.id}
          reducedMotion={quality.reducedMotion}
          onSelect={onSelect}
        />
      ))}

      <CameraRig selectedId={selectedId} reducedMotion={quality.reducedMotion} />

      <OrbitControls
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
