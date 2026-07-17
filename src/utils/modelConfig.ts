import type { PokemonData } from '../types/pokemon'

/**
 * Configuración visual por Pokémon.
 * Ajustada tras inspeccionar cada GLB real.
 */
export const POKEMON_MODEL_DEFAULTS: Record<
  string,
  Pick<
    PokemonData['model'],
    'targetSize' | 'sizeAxis' | 'rotationOffset' | 'centerOffset' | 'forwardAxis' | 'scaleMultiplier'
  >
> = {
  squirtle: {
    targetSize: 1.0,
    sizeAxis: 'height',
    rotationOffset: [0, Math.PI / 2, 0],
    centerOffset: [0, -0.35, 0],
    forwardAxis: 'z',
    scaleMultiplier: 1,
  },
  psyduck: {
    targetSize: 1.1,
    sizeAxis: 'height',
    rotationOffset: [0, -Math.PI / 2, 0],
    centerOffset: [0, -0.45, 0],
    forwardAxis: 'z',
    scaleMultiplier: 1,
  },
  gyarados: {
    targetSize: 4.0,
    sizeAxis: 'length',
    rotationOffset: [0, -Math.PI / 2, 0],
    centerOffset: [0, -0.3, 0],
    forwardAxis: 'z',
    scaleMultiplier: 1,
  },
}
