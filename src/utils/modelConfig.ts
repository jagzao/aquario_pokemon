import type { PokemonData } from '../types/pokemon'

/**
 * Configuración visual por Pokémon, calibrada contra bounding box real de cada GLB.
 * Proporciones: Psyduck base 0.9, Squirtle 1.15x Psyduck ≈ 1.05, Gyarados longitud ~3.5.
 */
export const POKEMON_MODEL_DEFAULTS: Record<
  string,
  Pick<
    PokemonData['model'],
    'targetSize' | 'sizeAxis' | 'rotationOffset' | 'centerOffset' | 'forwardAxis' | 'scaleMultiplier' | 'manualScale'
  >
> = {
  psyduck: {
    targetSize: 0.9,
    sizeAxis: 'height',
    rotationOffset: [0, 0, 0],
    centerOffset: [0, -0.35, 0],
    forwardAxis: 'z',
    scaleMultiplier: 1,
  },
  squirtle: {
    targetSize: 1.05,
    sizeAxis: 'height',
    rotationOffset: [0, 0, 0],
    centerOffset: [0, -0.2, 0],
    forwardAxis: 'z',
    scaleMultiplier: 1,
  },
  gyarados: {
    // GLB real: bbox no representa escala visual. Se fuerza escala manual.
    targetSize: 1.6,
    sizeAxis: 'max',
    rotationOffset: [0, Math.PI / 2, 0],
    centerOffset: [0, 0, 0],
    forwardAxis: 'z',
    scaleMultiplier: 1,
    manualScale: 0.09,
  },
}
