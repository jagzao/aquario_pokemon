import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { AQUARIUM_BOUNDS } from "../../data/pokemon";

type Props = { reducedMotion: boolean };

export function WaterSurface({ reducedMotion }: Props) {
  const meshRef = useRef<THREE.Mesh>(null);
  const frameFlip = useRef(false);
  const geo = useMemo(() => {
    // ponytail: mayor subdivisión → ondas más finas y creíbles desde abajo.
    // 32×22 (736 verts, era 48×32=1568): computeVertexNormals() por frame es
    // el loop JS más caro de la escena en CPUs débiles — mitad de vértices,
    // mismo look de onda (las ondas son suma de senos de baja frecuencia).
    const g = new THREE.PlaneGeometry(
      AQUARIUM_BOUNDS.x * 2.4,
      AQUARIUM_BOUNDS.z * 2.4,
      32,
      22,
    );
    return g;
  }, []);

  useFrame(({ clock }) => {
    if (reducedMotion || !meshRef.current) return;
    const t = clock.elapsedTime;
    const pos = (meshRef.current.geometry as THREE.PlaneGeometry).attributes
      .position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      // Tres ondas superpuestas → feeling de agua real, no oleaje metronómico.
      pos.setZ(
        i,
        Math.sin(x * 0.6 + t * 0.8) * 0.1 +
          Math.cos(y * 0.5 + t * 0.6) * 0.07 +
          Math.sin((x + y) * 0.9 + t * 1.1) * 0.04,
      );
    }
    pos.needsUpdate = true;
    // Normales un frame sí, uno no: iluminación de la superficie a 30Hz
    // (posiciones siguen a 60Hz) — imperceptible, ahorra la mitad del costo
    // de computeVertexNormals en el peor loop por frame.
    frameFlip.current = !frameFlip.current;
    if (frameFlip.current) {
      (meshRef.current.geometry as THREE.PlaneGeometry).computeVertexNormals();
    }
  });

  return (
    <mesh
      ref={meshRef}
      geometry={geo}
      position={[0, AQUARIUM_BOUNDS.y, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <meshStandardMaterial
        color="#7fd8ee"
        transparent
        opacity={0.35}
        side={THREE.DoubleSide}
        metalness={0.6}
        roughness={0.15}
        depthWrite={false}
        emissive="#1596b8"
        emissiveIntensity={0.65}
      />
    </mesh>
  );
}
