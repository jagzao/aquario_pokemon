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
    /** Altura deseada en unidades del mundo para normalizar escala. */
    targetHeight: number
    /** Rotación adicional después de cargar el modelo (radianes). */
    rotationOffset: [number, number, number]
    /** Offset de centro para alinear el modelo con su pivote. */
    centerOffset: [number, number, number]
    /** Escala manual final si no se desea auto-escala; se aplica sobre autoScale. */
    scaleMultiplier?: number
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
