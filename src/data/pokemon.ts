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
      targetSize: 1.0,
      sizeAxis: 'height',
      rotationOffset: [0, Math.PI / 2, 0],
      centerOffset: [0, -0.35, 0],
      forwardAxis: 'z',
      scaleMultiplier: 1,
      initialPosition: [-2.0, -0.15, 1.0],
    },
    movement: {
      speed: 1.2,
      turnSpeed: 3.5,
      minWaitTime: 0.8,
      maxWaitTime: 2.2,
      bobAmplitude: 0.06,
      bobFrequency: 2.2,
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
      targetSize: 1.1,
      sizeAxis: 'height',
      rotationOffset: [0, -Math.PI / 2, 0],
      centerOffset: [0, -0.45, 0],
      forwardAxis: 'z',
      scaleMultiplier: 1,
      initialPosition: [2.0, -0.7, 0.6],
    },
    movement: {
      speed: 0.7,
      turnSpeed: 2,
      minWaitTime: 1.5,
      maxWaitTime: 4,
      bobAmplitude: 0.18,
      bobFrequency: 1.6,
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
      targetSize: 4.0,
      sizeAxis: 'length',
      rotationOffset: [0, -Math.PI / 2, 0],
      centerOffset: [0, -0.3, 0],
      forwardAxis: 'z',
      scaleMultiplier: 1,
      initialPosition: [-0.5, 0.6, -2.4],
    },
    movement: {
      speed: 0.9,
      turnSpeed: 1.2,
      minWaitTime: 0.8,
      maxWaitTime: 2.5,
      bobAmplitude: 0.12,
      bobFrequency: 1.2,
      bounds: [-5.0, 5.0, -0.2, 2.2, -3.8, -0.8],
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
