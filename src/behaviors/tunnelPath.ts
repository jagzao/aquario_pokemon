import * as THREE from 'three'
import { FLOOR_Y } from '../data/pokemon'

/** Geometría lógica del túnel: curva base (a nivel de piso) y envolvente de exclusión. */
export const TUNNEL_FLOOR_Y = FLOOR_Y + 0.06
export const TUNNEL_HALF_WIDTH = 1.0
export const TUNNEL_WALL_HEIGHT = 0.7
export const TUNNEL_ARCH_RADIUS = 1.0
export const TUNNEL_HEIGHT = TUNNEL_WALL_HEIGHT + TUNNEL_ARCH_RADIUS
export const EYE_HEIGHT = 1.32
/** Altura del eje de la cápsula de exclusión (centro vertical del túnel). */
export const TUNNEL_CENTER_Y = TUNNEL_FLOOR_Y + TUNNEL_HEIGHT * 0.45
/** Radio de la cápsula que envuelve el túnel completo. */
export const TUNNEL_CLEAR_RADIUS = 1.3

export const TUNNEL_CURVE = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(-6.3, TUNNEL_FLOOR_Y, 0.8),
    new THREE.Vector3(-3.6, TUNNEL_FLOOR_Y, -0.5),
    new THREE.Vector3(-0.8, TUNNEL_FLOOR_Y, 0.9),
    new THREE.Vector3(2.0, TUNNEL_FLOOR_Y, -0.9),
    new THREE.Vector3(4.6, TUNNEL_FLOOR_Y, -0.2),
    new THREE.Vector3(6.2, TUNNEL_FLOOR_Y, 1.0),
  ],
  false,
  'centripetal',
)

export const TUNNEL_LENGTH = TUNNEL_CURVE.getLength()
export const TOUR_T_MIN = 0.02
export const TOUR_T_MAX = 0.97

const SAMPLE_COUNT = 160
const axisSamples: THREE.Vector3[] = TUNNEL_CURVE.getSpacedPoints(SAMPLE_COUNT).map((p) =>
  new THREE.Vector3(p.x, TUNNEL_CENTER_Y, p.z),
)

const tmpSeg = new THREE.Vector3()
const tmpPt = new THREE.Vector3()

/** Punto más cercano sobre el eje del túnel. Devuelve la distancia; escribe el punto en `out`. */
export function closestAxisPoint(pos: THREE.Vector3, out: THREE.Vector3): number {
  let best = Infinity
  for (let i = 0; i < axisSamples.length - 1; i++) {
    const a = axisSamples[i]
    const b = axisSamples[i + 1]
    tmpSeg.subVectors(b, a)
    const len2 = tmpSeg.lengthSq()
    const t = len2 > 0 ? THREE.MathUtils.clamp(tmpPt.subVectors(pos, a).dot(tmpSeg) / len2, 0, 1) : 0
    tmpPt.copy(a).addScaledVector(tmpSeg, t)
    const d = pos.distanceToSquared(tmpPt)
    if (d < best) {
      best = d
      out.copy(tmpPt)
    }
  }
  return Math.sqrt(best)
}

const tmpAxis = new THREE.Vector3()

export function distanceToTunnel(pos: THREE.Vector3): number {
  return closestAxisPoint(pos, tmpAxis) - TUNNEL_CLEAR_RADIUS
}

/** Empuja `pos` radialmente fuera de la cápsula del túnel si está demasiado cerca. */
export function pushOutOfTunnel(pos: THREE.Vector3, margin: number): void {
  const dist = closestAxisPoint(pos, tmpAxis)
  const minDist = TUNNEL_CLEAR_RADIUS + margin
  if (dist >= minDist) return
  if (dist < 0.001) {
    pos.copy(tmpAxis).add(new THREE.Vector3(0, minDist, 0))
    return
  }
  tmpPt.subVectors(pos, tmpAxis).multiplyScalar(minDist / dist)
  pos.copy(tmpAxis).add(tmpPt)
}

const probe = new THREE.Vector3()
const fwd = new THREE.Vector3()

/**
 * Exclusión para cuerpos largos (Gyarados): además del centro, sondea cabeza y
 * cola a lo largo del eje del cuerpo y corrige la posición del grupo para que
 * ninguna sonda invada la envolvente del túnel.
 */
export function pushBodyOutOfTunnel(group: THREE.Group, halfLength: number, margin: number): void {
  const minDist = TUNNEL_CLEAR_RADIUS + margin
  group.getWorldDirection(fwd)
  for (const s of [-1, 1]) {
    probe.copy(group.position).addScaledVector(fwd, halfLength * s)
    const dist = closestAxisPoint(probe, tmpAxis)
    if (dist < minDist && dist > 0.001) {
      tmpPt.subVectors(probe, tmpAxis).multiplyScalar((minDist - dist) / dist)
      group.position.add(tmpPt)
    }
  }
  pushOutOfTunnel(group.position, margin)
}

const tmpTan = new THREE.Vector3()

/**
 * Punto junto al túnel en el parámetro `t`: desplazado lateralmente `extra` unidades
 * más allá de la envolvente, a la altura `y`.
 */
export function pointBesideTunnel(t: number, side: 1 | -1, extra: number, y: number, out: THREE.Vector3): THREE.Vector3 {
  const tc = THREE.MathUtils.clamp(t, 0.02, 0.98)
  TUNNEL_CURVE.getPointAt(tc, out)
  TUNNEL_CURVE.getTangentAt(tc, tmpTan)
  tmpTan.y = 0
  tmpTan.normalize()
  // right = up × tangent
  const rx = tmpTan.z
  const rz = -tmpTan.x
  out.x += rx * side * (TUNNEL_CLEAR_RADIUS + extra)
  out.z += rz * side * (TUNNEL_CLEAR_RADIUS + extra)
  out.y = y
  return out
}
