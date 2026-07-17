import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { PokemonData } from '../types/pokemon'
import { pushOutOfTunnel } from './tunnelPath'

/**
 * Comportamiento preparado para Greninja (aún sin modelo en el repositorio,
 * ver docs/POKEMON_MODEL_AUDIT.md). No se monta en producción: el roster lo
 * marca como no disponible. Cuando exista el GLB, registrar el hook en
 * useRandomSwimming como los demás.
 *
 * Diseño previsto: reposa sobre una roca cerca del arrecife derecho, salta al
 * agua, nada en zona media y reacciona al usuario acercándose al cristal.
 */
export function useGreninjaBehavior(
  groupRef: React.RefObject<THREE.Group | null>,
  pokemon: PokemonData,
) {
  const isGreninja = pokemon.id === 'greninja'

  useFrame((state, delta) => {
    if (!isGreninja) return
    const group = groupRef.current
    if (!group) return
    // Placeholder mínimo: flota con oscilación suave sin atravesar el túnel.
    group.position.y += Math.sin(state.clock.elapsedTime * 1.2) * 0.05 * delta
    pushOutOfTunnel(group.position, 0.3)
  })
}
