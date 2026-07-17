export type PokemonData = {
  id: string
  name: string
  number: number
  category: string
  types: string[]
  description: string
  audioPath?: string
  stats: {
    hp: number
    attack: number
    defense: number
    specialAttack: number
    specialDefense: number
    speed: number
  }
  model: {
    path: string
    scale: number
    rotation: [number, number, number]
    initialPosition: [number, number, number]
  }
  movement: {
    speed: number
    turnSpeed: number
    minWaitTime: number
    maxWaitTime: number
    bobAmplitude: number
    bobFrequency: number
    /** [minX, maxX, minY, maxY, minZ, maxZ] región propia dentro del acuario */
    bounds?: [number, number, number, number, number, number]
  }
}

export type RosterEntry = {
  name: string
  available: boolean
}
