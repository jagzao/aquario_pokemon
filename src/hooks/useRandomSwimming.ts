import * as THREE from 'three'
import type { PokemonData } from '../types/pokemon'
import { usePsyduckBehavior } from './usePsyduckBehavior'
import { useSquirtleBehavior } from './useSquirtleBehavior'
import { useGyaradosBehavior } from './useGyaradosBehavior'

const positions = new Map<string, THREE.Vector3>()

export function useRandomSwimming(
  groupRef: React.RefObject<THREE.Group | null>,
  pokemon: PokemonData,
  selected: boolean,
  reducedMotion: boolean,
) {
  // Always call the same hooks in the same order; each hook decides internally by pokemon.id.
  usePsyduckBehavior(groupRef, pokemon, selected, reducedMotion, positions)
  useSquirtleBehavior(groupRef, pokemon, selected, reducedMotion, positions)
  useGyaradosBehavior(groupRef, pokemon, selected, reducedMotion, positions)
}
