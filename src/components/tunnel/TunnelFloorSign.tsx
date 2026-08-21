import { useMemo } from "react";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import {
  TUNNEL_CURVE,
  TUNNEL_FLOOR_Y,
  pointBesideTunnel,
} from "../../behaviors/tunnelPath";

// Cerca del final del recorrido: se lee justo antes de que aparezca la pantalla de cierre.
const SIGN_T = 0.86;

export function TunnelFloorSign() {
  const { position, yaw } = useMemo(() => {
    // Parada a un costado del corredor (no bloquea el paso), elevada a la
    // altura de la vista (EYE_HEIGHT ≈ 0.62 sobre el piso del túnel): el
    // usuario no tiene que agacharse a leerla como cuando estaba en el piso.
    const p = pointBesideTunnel(
      SIGN_T,
      -1,
      0.35,
      TUNNEL_FLOOR_Y + 1.1,
      new THREE.Vector3(),
    );
    const tangent = TUNNEL_CURVE.getTangentAt(SIGN_T, new THREE.Vector3());
    // Encara al visitante que avanza: la cara frontal (+Z local del Html)
    // apunta CONTRA la dirección de avance (tangente + π).
    return { position: p, yaw: Math.atan2(tangent.x, tangent.z) + Math.PI };
  }, []);

  return (
    <group position={position} rotation={[0, yaw, 0]}>
      <Html
        transform
        occlude={false}
        distanceFactor={1.7}
        zIndexRange={[10, 0]}
        pointerEvents="none"
      >
        <div className="tunnel-floor-sign">
          <p>Diseñamos experiencias que sorprenden.</p>
          <p>Tecnología inmersiva, mundos animados.</p>
          <p>Este acuario es una muestra de lo que hacemos.</p>
        </div>
      </Html>
    </group>
  );
}
