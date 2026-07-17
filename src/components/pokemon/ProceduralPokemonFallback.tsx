import { useEffect } from 'react'
import type { PokemonData } from '../../types/pokemon'

/**
 * Versión procedural simplificada cuando el GLB no existe o falla.
 * Geometrías primitivas de Three.js, sin texturas.
 */
export function ProceduralPokemonFallback({ pokemon }: { pokemon: PokemonData }) {
  useEffect(() => {
    if (import.meta.env.DEV) {
      console.warn(
        `[modelo faltante] No se pudo cargar ${pokemon.model.path}. ` +
          `Mostrando fallback procedural para ${pokemon.name}. ` +
          'Coloca el GLB en public/models/pokemon/ (ver docs/ASSET_SETUP.md).',
      )
    }
  }, [pokemon])

  if (pokemon.id === 'gyarados') {
    return (
      <group>
        {/* Cuerpo serpenteante por segmentos */}
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[0, Math.sin(i * 1.1) * 0.15, i * 0.55]}>
            <sphereGeometry args={[0.42 - i * 0.05, 12, 12]} />
            <meshStandardMaterial color="#3f6fd1" roughness={0.6} />
          </mesh>
        ))}
        {/* Cabeza */}
        <mesh position={[0, 0.15, -0.45]}>
          <sphereGeometry args={[0.5, 12, 12]} />
          <meshStandardMaterial color="#4a7be0" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.55, -0.4]} rotation={[0.4, 0, 0]}>
          <coneGeometry args={[0.18, 0.45, 6]} />
          <meshStandardMaterial color="#e8e4d8" roughness={0.7} />
        </mesh>
        {/* Ojos */}
        <mesh position={[0.28, 0.3, -0.75]}>
          <sphereGeometry args={[0.09, 8, 8]} />
          <meshStandardMaterial color="#d43f3f" />
        </mesh>
        <mesh position={[-0.28, 0.3, -0.75]}>
          <sphereGeometry args={[0.09, 8, 8]} />
          <meshStandardMaterial color="#d43f3f" />
        </mesh>
      </group>
    )
  }

  if (pokemon.id === 'psyduck') {
    return (
      <group>
        <mesh>
          <sphereGeometry args={[0.5, 16, 16]} />
          <meshStandardMaterial color="#f2c94c" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.55, -0.1]}>
          <sphereGeometry args={[0.34, 16, 16]} />
          <meshStandardMaterial color="#f2c94c" roughness={0.7} />
        </mesh>
        {/* Pico */}
        <mesh position={[0, 0.5, -0.38]} rotation={[Math.PI / 2.2, 0, 0]}>
          <cylinderGeometry args={[0.16, 0.2, 0.25, 10]} />
          <meshStandardMaterial color="#e8d9a0" roughness={0.6} />
        </mesh>
        {/* Ojos */}
        <mesh position={[0.13, 0.68, -0.28]}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshStandardMaterial color="#1a1a1a" />
        </mesh>
        <mesh position={[-0.13, 0.68, -0.28]}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshStandardMaterial color="#1a1a1a" />
        </mesh>
      </group>
    )
  }

  // Squirtle
  return (
    <group>
      {/* Caparazón */}
      <mesh position={[0, 0, 0.12]}>
        <sphereGeometry args={[0.42, 14, 14]} />
        <meshStandardMaterial color="#8a5a33" roughness={0.8} />
      </mesh>
      {/* Cuerpo */}
      <mesh position={[0, -0.05, -0.15]}>
        <sphereGeometry args={[0.34, 14, 14]} />
        <meshStandardMaterial color="#79c7e3" roughness={0.6} />
      </mesh>
      {/* Cabeza */}
      <mesh position={[0, 0.4, -0.25]}>
        <sphereGeometry args={[0.28, 14, 14]} />
        <meshStandardMaterial color="#79c7e3" roughness={0.6} />
      </mesh>
      {/* Ojos */}
      <mesh position={[0.11, 0.48, -0.47]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial color="#1a1a1a" />
      </mesh>
      <mesh position={[-0.11, 0.48, -0.47]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial color="#1a1a1a" />
      </mesh>
      {/* Cola */}
      <mesh position={[0, -0.05, 0.55]} rotation={[-0.6, 0, 0]}>
        <coneGeometry args={[0.12, 0.4, 8]} />
        <meshStandardMaterial color="#79c7e3" roughness={0.6} />
      </mesh>
    </group>
  )
}
