import * as THREE from 'three'

export type TunnelMode = 'tour' | 'explore' | 'follow'

/**
 * Estado mutable compartido entre React (handlers de UI) y los useFrame de la
 * escena. Se lee/escribe cada frame, por eso no es React state.
 */
export const worldState = {
  mode: 'tour' as TunnelMode,
  /** Progreso de la cámara sobre la curva del túnel [0..1]. */
  cameraT: 0.03,
  cameraPos: new THREE.Vector3(-6, -1.2, 0.8),
  /** Último toque sobre el cristal (segundos de performance.now()/1000). */
  glassTouch: { point: new THREE.Vector3(), at: -Infinity },
  /** Última comida activada. */
  food: { point: new THREE.Vector3(), at: -Infinity },
  /** Joystick virtual móvil, normalizado [-1..1]. */
  joystick: { x: 0, y: 0 },
}

export const nowSeconds = () => performance.now() / 1000

export const GLASS_TOUCH_WINDOW = 4
export const FOOD_WINDOW = 8

export function glassTouchActive(): boolean {
  return nowSeconds() - worldState.glassTouch.at < GLASS_TOUCH_WINDOW
}

export function foodActive(): boolean {
  return nowSeconds() - worldState.food.at < FOOD_WINDOW
}
