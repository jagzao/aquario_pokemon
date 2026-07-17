import * as THREE from 'three'

const quat = new THREE.Quaternion()

/**
 * Construye una rotación de movimiento que apunta hacia `direction`
 * respetando el forwardAxis configurado del modelo.
 *
 * forwardAxis indica hacia dónde apunta el modelo sin rotar:
 *   'z'  => +Z, '-z' => -Z, 'x' => +X, '-x' => -X.
 */
export function movementRotation(
  direction: THREE.Vector3,
  forwardAxis: 'x' | '-x' | 'z' | '-z',
): THREE.Quaternion {
  const dir = direction.clone().normalize()
  if (dir.lengthSq() < 0.0001) return new THREE.Quaternion()

  const target = new THREE.Vector3(0, 0, 1)
  if (forwardAxis === 'z') target.set(0, 0, 1)
  else if (forwardAxis === '-z') target.set(0, 0, -1)
  else if (forwardAxis === 'x') target.set(1, 0, 0)
  else if (forwardAxis === '-x') target.set(-1, 0, 0)

  quat.setFromUnitVectors(target, dir)
  return quat.clone()
}
