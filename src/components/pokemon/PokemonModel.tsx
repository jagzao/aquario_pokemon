import { Suspense, useEffect, useRef, useState } from 'react'
import { useGLTF, useAnimations } from '@react-three/drei'
import * as THREE from 'three'
import type { PokemonData } from '../../types/pokemon'
import { useRandomSwimming } from '../../hooks/useRandomSwimming'
import { ErrorBoundary } from '../common/ErrorBoundary'
import { ProceduralPokemonFallback } from './ProceduralPokemonFallback'

type Props = {
  pokemon: PokemonData
  selected: boolean
  reducedMotion: boolean
  onSelect: (id: string) => void
}

function GLBModel({ pokemon }: { pokemon: PokemonData }) {
  const { scene, animations } = useGLTF(pokemon.model.path)
  const groupRef = useRef<THREE.Group>(null)
  const { actions, names } = useAnimations(animations, groupRef)

  useEffect(() => {
    if (names.length > 0) {
      const action = actions[names[0]]
      action?.reset().fadeIn(0.3).play()
      return () => {
        action?.fadeOut(0.3)
      }
    }
  }, [actions, names])

  return (
    <group ref={groupRef}>
      <primitive object={scene} />
    </group>
  )
}

export function PokemonModel({ pokemon, selected, reducedMotion, onSelect }: Props) {
  const groupRef = useRef<THREE.Group>(null)
  const [hovered, setHovered] = useState(false)

  useRandomSwimming(groupRef, pokemon, reducedMotion)

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : 'auto'
    return () => {
      document.body.style.cursor = 'auto'
    }
  }, [hovered])

  const highlight = hovered || selected
  const s = pokemon.model.scale * (highlight ? 1.08 : 1)

  return (
    <group
      ref={groupRef}
      position={pokemon.model.initialPosition}
      onPointerDown={(e) => {
        e.stopPropagation()
        onSelect(pokemon.id)
      }}
      onPointerEnter={(e) => {
        e.stopPropagation()
        setHovered(true)
      }}
      onPointerLeave={() => setHovered(false)}
    >
      <group rotation={pokemon.model.rotation} scale={s}>
        <ErrorBoundary label={pokemon.name} fallback={<ProceduralPokemonFallback pokemon={pokemon} />}>
          <Suspense fallback={null}>
            <GLBModel pokemon={pokemon} />
          </Suspense>
        </ErrorBoundary>
      </group>
      {/* Anillo indicador de selección, no toca los materiales originales */}
      {highlight && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5 * pokemon.model.scale, 0]}>
          <ringGeometry args={[0.7 * pokemon.model.scale, 0.85 * pokemon.model.scale, 32]} />
          <meshBasicMaterial
            color={selected ? '#4dc3ff' : '#9fd4f5'}
            transparent
            opacity={selected ? 0.85 : 0.4}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  )
}
