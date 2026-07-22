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
    /** Dimensión objetivo en unidades del mundo para normalizar escala. */
    targetSize: number
    /** Eje que define la dimensión objetivo. */
    sizeAxis: 'height' | 'length' | 'width' | 'max'
    /** Rotación adicional después de cargar el modelo (radianes). */
    rotationOffset: [number, number, number]
    /** Offset de centro para alinear el modelo con su pivote. */
    centerOffset: [number, number, number]
    /** Eje hacia el que apunta naturalmente el modelo antes de rotar. */
    forwardAxis: 'x' | '-x' | 'z' | '-z'
    /** Escala manual final; se aplica sobre autoScale. */
    scaleMultiplier?: number
    /** Si se define, ignora auto-scale y usa este valor fijo. */
    manualScale?: number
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
  /**
   * Vaivén procedural de huesos (ej. cola) para GLB rigged sin clips de animación.
   * Ausente para especies sin esqueleto o sin config declarada — degrada en silencio.
   */
  boneSway?: BoneSwayBone[]
}

export type BoneSwayBone = {
  /** Nombre del hueso tal como aparece en el GLB (skeleton.bones[i].name). */
  boneName: string
  axis: 'x' | 'y' | 'z'
  /** Amplitud máxima en radianes respecto a la rotación de reposo. */
  amplitude: number
  /** Fase (radianes) sumada a `time * frecuencia`, progresiva por segmento. */
  phaseOffset: number
}

/** Orden de exhibición curado; la disponibilidad real se calcula en runtime, nunca aquí. */
export type RosterEntry = {
  name: string
}

/** Estado real de carga de un modelo, derivado en runtime — nunca hardcodeado. */
export type PokemonAvailability = 'ready' | 'placeholder' | 'missing' | 'broken'

/** Entrada de roster con disponibilidad ya resuelta, lista para mostrar en UI. */
export type LiveRosterEntry = {
  name: string
  available: boolean
}
