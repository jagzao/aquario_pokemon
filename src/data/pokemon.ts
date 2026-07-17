import type { PokemonData, RosterEntry } from '../types/pokemon'

/** Límites interiores del acuario (mitad de cada dimensión). */
export const AQUARIUM_BOUNDS = { x: 7, y: 3.2, z: 4.5 } as const
export const WALL_MARGIN = 0.9
export const FLOOR_Y = -2.6

export const POKEMON_LIST: PokemonData[] = [
  {
    id: 'squirtle',
    name: 'Squirtle',
    number: 7,
    category: 'Pokémon Tortuguita',
    types: ['Agua'],
    description:
      'Cuando siente peligro se refugia en su caparazón y lanza chorros de agua a presión. Su caparazón redondeado reduce la resistencia al nadar.',
    stats: { hp: 44, attack: 48, defense: 65, specialAttack: 50, specialDefense: 64, speed: 43 },
    model: {
      path: '/models/pokemon/squirtle.glb',
      targetSize: 1.05,
      sizeAxis: 'height',
      rotationOffset: [0, 0, 0],
      centerOffset: [0, -0.3, 0],
      forwardAxis: 'z',
      scaleMultiplier: 1,
      initialPosition: [2.2, -0.2, 1.6],
    },
    movement: {
      speed: 1.0,
      turnSpeed: 3.2,
      minWaitTime: 0.6,
      maxWaitTime: 1.8,
      bobAmplitude: 0.08,
      bobFrequency: 2.0,
    },
  },
  {
    id: 'psyduck',
    name: 'Psyduck',
    number: 54,
    category: 'Pokémon Pato',
    types: ['Agua'],
    description:
      'Sufre continuos dolores de cabeza. Cuando el dolor se intensifica libera poderes misteriosos, aunque después no recuerda nada.',
    stats: { hp: 50, attack: 52, defense: 48, specialAttack: 65, specialDefense: 50, speed: 55 },
    model: {
      path: '/models/pokemon/psyduck.glb',
      targetSize: 0.9,
      sizeAxis: 'height',
      rotationOffset: [0, 0, 0],
      centerOffset: [0, -0.45, 0],
      forwardAxis: 'z',
      scaleMultiplier: 1,
      initialPosition: [-2.2, 2.2, 0.6],
    },
    movement: {
      speed: 0.55,
      turnSpeed: 2.0,
      minWaitTime: 1.0,
      maxWaitTime: 3,
      bobAmplitude: 0.14,
      bobFrequency: 1.7,
    },
  },
  {
    id: 'gyarados',
    name: 'Gyarados',
    number: 130,
    category: 'Pokémon Atrocidad',
    types: ['Agua', 'Volador'],
    description:
      'Cuando Magikarp evoluciona, sus células cerebrales sufren un cambio que vuelve su carácter extremadamente violento. Es temido por su ferocidad.',
    stats: { hp: 95, attack: 125, defense: 79, specialAttack: 60, specialDefense: 100, speed: 81 },
    model: {
      path: '/models/pokemon/gyarados.glb',
      // Más grande que antes: dentro del túnel debe transmitir escala.
      targetSize: 3.6,
      sizeAxis: 'max',
      rotationOffset: [0, Math.PI / 2, 0],
      centerOffset: [0, 0, 0],
      forwardAxis: 'z',
      scaleMultiplier: 1,
      initialPosition: [-4.2, -1.5, -3.5],
    },
    movement: {
      speed: 0.6,
      turnSpeed: 0.9,
      minWaitTime: 1.2,
      maxWaitTime: 3.5,
      bobAmplitude: 0.08,
      bobFrequency: 0.9,
      bounds: [-5.0, 5.0, -2.0, 0.2, -3.5, -0.5],
    },
  },
]

export const ROSTER: RosterEntry[] = [
  { name: 'Gyarados', available: true },
  { name: 'Squirtle', available: true },
  { name: 'Lapras', available: false },
  { name: 'Greninja', available: false },
  { name: 'Magikarp', available: false },
  { name: 'Blastoise', available: false },
  { name: 'Vaporeon', available: false },
  { name: 'Toxapex', available: false },
  { name: 'Oshawott', available: false },
  { name: 'Psyduck', available: true },
  { name: 'Froakie', available: false },
  { name: 'Goldeen', available: false },
  { name: 'Tentacool', available: false },
  { name: 'Tentacruel', available: false },
  { name: 'Manaphy', available: false },
]

export const AVAILABLE_COUNT = ROSTER.filter((r) => r.available).length
