import * as THREE from 'three'
import { AQUARIUM_BOUNDS, FLOOR_Y } from '../../data/pokemon'

const DEBUG_AQUARIUM_BOUNDS = false

const vertices = new Float32Array([
  -AQUARIUM_BOUNDS.x, FLOOR_Y, -AQUARIUM_BOUNDS.z,
  AQUARIUM_BOUNDS.x, FLOOR_Y, -AQUARIUM_BOUNDS.z,
  AQUARIUM_BOUNDS.x, AQUARIUM_BOUNDS.y, -AQUARIUM_BOUNDS.z,
  -AQUARIUM_BOUNDS.x, AQUARIUM_BOUNDS.y, -AQUARIUM_BOUNDS.z,
  -AQUARIUM_BOUNDS.x, FLOOR_Y, AQUARIUM_BOUNDS.z,
  AQUARIUM_BOUNDS.x, FLOOR_Y, AQUARIUM_BOUNDS.z,
  AQUARIUM_BOUNDS.x, AQUARIUM_BOUNDS.y, AQUARIUM_BOUNDS.z,
  -AQUARIUM_BOUNDS.x, AQUARIUM_BOUNDS.y, AQUARIUM_BOUNDS.z,
])

const indices = new Uint16Array([
  0, 1, 1, 5, 5, 4, 4, 0,
  3, 2, 2, 6, 6, 7, 7, 3,
  0, 3, 1, 2, 5, 6, 4, 7,
])

const geo = new THREE.BufferGeometry()
geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3))
geo.setIndex(new THREE.BufferAttribute(indices, 1))

export function AquariumBounds() {
  if (!DEBUG_AQUARIUM_BOUNDS) return null

  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color="#1f3a52" transparent opacity={0.2} />
    </lineSegments>
  )
}
