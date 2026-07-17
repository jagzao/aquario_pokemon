import { useMemo } from 'react'
import * as THREE from 'three'
import { AQUARIUM_BOUNDS, FLOOR_Y } from '../../data/pokemon'

const W = AQUARIUM_BOUNDS.x * 2
const H = AQUARIUM_BOUNDS.y - FLOOR_Y
const D = AQUARIUM_BOUNDS.z * 2
const CY = (AQUARIUM_BOUNDS.y + FLOOR_Y) / 2

/** Límites visuales del acuario: aristas de cristal. */
export function AquariumBounds() {
  const edges = useMemo(() => {
    const box = new THREE.BoxGeometry(W, H, D)
    const geo = new THREE.EdgesGeometry(box)
    box.dispose()
    return geo
  }, [])

  return (
    <group position={[0, CY, 0]}>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color="#3b82c4" transparent opacity={0.35} />
      </lineSegments>
    </group>
  )
}
