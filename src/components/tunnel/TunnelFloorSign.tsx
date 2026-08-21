import { useMemo } from 'react'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { TUNNEL_CURVE, TUNNEL_FLOOR_Y } from '../../behaviors/tunnelPath'

// Cerca del final del recorrido: se lee justo antes de que aparezca la pantalla de cierre.
const SIGN_T = 0.86

export function TunnelFloorSign() {
  const { position, yaw } = useMemo(() => {
    const p = TUNNEL_CURVE.getPointAt(SIGN_T, new THREE.Vector3())
    p.y = TUNNEL_FLOOR_Y + 0.03
    const tangent = TUNNEL_CURVE.getTangentAt(SIGN_T, new THREE.Vector3())
    return { position: p, yaw: Math.atan2(tangent.x, tangent.z) }
  }, [])

  return (
    <group position={position} rotation={[-Math.PI / 2, 0, yaw + Math.PI]}>
      <Html transform occlude={false} distanceFactor={1.7} zIndexRange={[10, 0]} pointerEvents="none">
        <div className="tunnel-floor-sign">
          <p>Diseñamos experiencias que sorprenden.</p>
          <p>Tecnología inmersiva, mundos animados.</p>
          <p>Este acuario es una muestra de lo que hacemos.</p>
        </div>
      </Html>
    </group>
  )
}
