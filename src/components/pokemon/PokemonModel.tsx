import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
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
  const targetRef = useRef(new THREE.Vector3())

  useRandomSwimming(groupRef, pokemon, selected, reducedMotion)

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : 'auto'
    return () => {
      document.body.style.cursor = 'auto'
    }
  }, [hovered])

  useFrame(() => {
    if (!groupRef.current) return
    // Reserved hook for future label projection
    void targetRef.current
  })

  const handlePointerDown = useCallback(
    (e: { stopPropagation: () => void }) => {
      e.stopPropagation()
      onSelect(pokemon.id)
    },
    [onSelect, pokemon.id],
  )

  const handlePointerEnter = useCallback(
    (e: { stopPropagation: () => void }) => {
      e.stopPropagation()
      setHovered(true)
    },
    [],
  )

  const handlePointerLeave = useCallback(() => {
    setHovered(false)
  }, [])

  return (
    <group
      ref={groupRef}
      position={pokemon.model.initialPosition}
      onPointerDown={handlePointerDown}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
    >
      <group rotation={pokemon.model.rotation} scale={pokemon.model.scale}>
        {(hovered || selected) && (
          <pointLight
            color="#67e8f9"
            intensity={selected ? 2.2 : 1.1}
            distance={3.5}
            position={[0, 0.6, 0.4]}
          />
        )}

        <ErrorBoundary label={pokemon.name} fallback={<ProceduralPokemonFallback pokemon={pokemon} />}>
          <Suspense fallback={null}>
            <GLBModel pokemon={pokemon} />
          </Suspense>
        </ErrorBoundary>
      </group>
    </group>
  )
}
