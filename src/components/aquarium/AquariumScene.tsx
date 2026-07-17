import { OrbitControls } from '@react-three/drei'
import { POKEMON_LIST } from '../../data/pokemon'
import type { Quality } from '../../hooks/useResponsiveQuality'
import { PokemonModel } from '../pokemon/PokemonModel'
import { AquariumEnvironment } from './AquariumEnvironment'
import { AquariumBounds } from './AquariumBounds'
import { BubbleParticles } from './BubbleParticles'

type Props = {
  quality: Quality
  selectedId: string | null
  onSelect: (id: string) => void
}

export function AquariumScene({ quality, selectedId, onSelect }: Props) {
  return (
    <>
      <color attach="background" args={['#02101f']} />
      <fog attach="fog" args={['#03182e', 8, 26]} />

      <AquariumEnvironment decorDensity={quality.decorDensity} reducedMotion={quality.reducedMotion} />
      <AquariumBounds />
      <BubbleParticles count={quality.bubbleCount} reducedMotion={quality.reducedMotion} />

      {POKEMON_LIST.map((p) => (
        <PokemonModel
          key={p.id}
          pokemon={p}
          selected={selectedId === p.id}
          reducedMotion={quality.reducedMotion}
          onSelect={onSelect}
        />
      ))}

      <OrbitControls
        enablePan={false}
        minDistance={6}
        maxDistance={16}
        minPolarAngle={Math.PI / 3.2}
        maxPolarAngle={Math.PI / 1.9}
        minAzimuthAngle={-Math.PI / 3}
        maxAzimuthAngle={Math.PI / 3}
        target={[0, 0, 0]}
      />
    </>
  )
}
