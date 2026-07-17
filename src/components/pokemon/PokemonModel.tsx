import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useGLTF, useAnimations } from '@react-three/drei'
import * as THREE from 'three'
import type { PokemonData } from '../../types/pokemon'
import { useRandomSwimming } from '../../hooks/useRandomSwimming'
import { ErrorBoundary } from '../common/ErrorBoundary'
import { ProceduralPokemonFallback } from './ProceduralPokemonFallback'

function normalizeModel(model: THREE.Group, targetHeight: number, centerOffset: THREE.Vector3, rotationOffset: THREE.Euler) {
  const box = new THREE.Box3().setFromObject(model)
  const size = new THREE.Vector3()
  box.getSize(size)
  const center = new THREE.Vector3()
  box.getCenter(center)
  const scale = targetHeight / Math.max(size.x, size.y, size.z)

  model.position.sub(center).add(centerOffset)
  model.rotation.copy(rotationOffset)
  model.scale.setScalar(scale)
}

type Props = {
  pokemon: PokemonData
  selected: boolean
  reducedMotion: boolean
  onSelect: (id: string) => void
  onRegister: (id: string, ref: React.RefObject<THREE.Group | null>) => void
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

export function PokemonModel({ pokemon, selected, reducedMotion, onSelect, onRegister }: Props) {
  const groupRef = useRef<THREE.Group>(null)
  const modelRef = useRef<THREE.Group>(null)
  const [hovered, setHovered] = useState(false)

  useRandomSwimming(groupRef, pokemon, selected, reducedMotion)

  useEffect(() => {
    onRegister(pokemon.id, groupRef)
    return () => onRegister(pokemon.id, { current: null })
  }, [onRegister, pokemon.id])

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : 'auto'
    return () => {
      document.body.style.cursor = 'auto'
    }
  }, [hovered])

  // Normalize model scale/orientation once after first load
  useEffect(() => {
    const model = modelRef.current
    if (!model) return
    normalizeModel(
      model,
      pokemon.model.targetHeight,
      new THREE.Vector3(...pokemon.model.centerOffset),
      new THREE.Euler(...pokemon.model.rotationOffset),
    )
    model.scale.multiplyScalar(pokemon.model.scaleMultiplier ?? 1)
  }, [pokemon])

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
      {(hovered || selected) && (
        <pointLight
          color="#67e8f9"
          intensity={selected ? 2.2 : 1.1}
          distance={3.5}
          position={[0, 0.6, 0.4]}
        />
      )}

      <group ref={modelRef}>
        <ErrorBoundary label={pokemon.name} fallback={<ProceduralPokemonFallback pokemon={pokemon} />}>
          <Suspense fallback={null}>
            <GLBModel pokemon={pokemon} />
          </Suspense>
        </ErrorBoundary>
      </group>
    </group>
  )
}
