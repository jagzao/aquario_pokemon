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

  // setFromUnitVectors es matemáticamente degenerado (elige un eje perpendicular
  // arbitrario) cuando dir es antiparalelo a target — no produce NaN (three.js
  // tiene un branch determinístico para ese caso), pero sí puede saltar de eje
  // entre llamadas si dir cruza por -target de forma discontinua. En este código
  // no es visible: la dirección viene de la tangente de una curva Catmull-Rom
  // (nunca salta a la opuesta de golpe) y el giro se aplica con slerp amortiguado
  // (ver useRandomSwimming.ts). Si en el futuro se agrega un modo de steering
  // directo/instantáneo (no basado en curva), revisar este caso de nuevo.
  quat.setFromUnitVectors(target, dir)
  return quat.clone()
}
