import * as THREE from 'three'
import { AQUARIUM_BOUNDS, FLOOR_Y, WALL_MARGIN } from '../data/pokemon'

export const AQUARIUM = {
  minX: -AQUARIUM_BOUNDS.x + WALL_MARGIN,
  maxX: AQUARIUM_BOUNDS.x - WALL_MARGIN,
  minY: FLOOR_Y + WALL_MARGIN,
  maxY: AQUARIUM_BOUNDS.y - WALL_MARGIN,
  minZ: -AQUARIUM_BOUNDS.z + WALL_MARGIN,
  maxZ: AQUARIUM_BOUNDS.z - WALL_MARGIN,
}

export function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min)
}

export function clampToAquarium(v: THREE.Vector3, margin = 0): void {
  v.x = THREE.MathUtils.clamp(v.x, AQUARIUM.minX + margin, AQUARIUM.maxX - margin)
  v.y = THREE.MathUtils.clamp(v.y, AQUARIUM.minY + margin, AQUARIUM.maxY - margin)
  v.z = THREE.MathUtils.clamp(v.z, AQUARIUM.minZ + margin, AQUARIUM.maxZ - margin)
}

export function pickTargetInBox(out: THREE.Vector3, box: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number }) {
  out.set(randomBetween(box.minX, box.maxX), randomBetween(box.minY, box.maxY), randomBetween(box.minZ, box.maxZ))
}

export function steerToward(group: THREE.Group, dir: THREE.Vector3, turnSpeed: number, delta: number, forwardAxis: 'x' | '-x' | 'z' | '-z') {
  const target = directionToForward(dir, forwardAxis)
  group.quaternion.slerp(target, Math.min(1, turnSpeed * delta))
}

export function directionToForward(dir: THREE.Vector3, forwardAxis: 'x' | '-x' | 'z' | '-z'): THREE.Quaternion {
  const d = dir.clone().normalize()
  if (d.lengthSq() < 0.0001) return new THREE.Quaternion()
  const modelForward = new THREE.Vector3(0, 0, 1)
  if (forwardAxis === '-z') modelForward.set(0, 0, -1)
  if (forwardAxis === 'x') modelForward.set(1, 0, 0)
  if (forwardAxis === '-x') modelForward.set(-1, 0, 0)
  return new THREE.Quaternion().setFromUnitVectors(modelForward, d)
}

export function avoidOthers(group: THREE.Group, ownId: string, positions: Map<string, THREE.Vector3>, minDist: number, outDir: THREE.Vector3) {
  for (const [id, other] of positions) {
    if (id === ownId) continue
    const d = group.position.distanceTo(other)
    if (d < minDist && d > 0.001) {
      const push = new THREE.Vector3().subVectors(group.position, other).normalize()
      outDir.addScaledVector(push, (minDist - d) / minDist)
    }
  }
}
