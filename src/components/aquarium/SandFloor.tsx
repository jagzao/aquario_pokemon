import { useMemo, useRef, useLayoutEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { AQUARIUM_BOUNDS, FLOOR_Y } from '../../data/pokemon'
import { pushOutOfTunnelXZ } from '../../behaviors/tunnelPath'

const GEO = new THREE.PlaneGeometry(AQUARIUM_BOUNDS.x * 4.5, AQUARIUM_BOUNDS.z * 4.5, 80, 60)
const positions = GEO.attributes.position as THREE.BufferAttribute
for (let i = 0; i < positions.count; i++) {
  const x = positions.getX(i)
  const y = positions.getY(i)
  // ponytail: relieve rico pero acotado a ~0.30 total. Más alto (>0.4) sepulta
  // criaturas que caminan (Squirtle/Psyduck/Oshawott/Froakie/Manaphy) cuyas
  // mallas quedan a y≈-2.05/-2.20 tras centerOffset.y.
  const d =
    Math.sin(x * 0.4) * 0.1 +
    Math.cos(y * 0.32) * 0.08 +
    Math.sin(x * 0.9 + y * 0.6) * 0.04 +
    Math.cos(x * 1.6 + y * 1.2) * 0.02 +
    Math.sin((x + y) * 0.25) * 0.06
  positions.setZ(i, d)
}
GEO.computeVertexNormals()

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const STONES = Array.from({ length: 36 }, (_, i) => {
  const rand = mulberry32(i * 127 + 31)
  const rx = rand()
  const rz = rand()
  let x = (rx * 2 - 1) * (AQUARIUM_BOUNDS.x - 0.6)
  let z = (rz * 2 - 1) * (AQUARIUM_BOUNDS.z - 0.5)
  const pos = new THREE.Vector3(x, FLOOR_Y, z)
  pushOutOfTunnelXZ(pos, 0.35)
  x = pos.x
  z = pos.z
  const s = 0.12 + rx * 0.18
  return { x, y: FLOOR_Y - 0.02 + rx * 0.03, z, s, rot: rx * Math.PI }
})

// ponytail: shader mínimo de causticas — sin textura externa. Suma de dos
// sinusoidales en XZ que se desplazan con el tiempo, multiplicado por la luz
// base del material Standard. Upgrade: textura Voronoi si se quiere más real.
const causticsVertex = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`
const causticsFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uBaseColor;
  uniform vec3 uCausticColor;
  varying vec3 vWorldPos;
  void main() {
    // Dos capas de ondas sinusoidales en XZ → patrón móvil tipo red de luz.
    float c1 = sin(vWorldPos.x * 1.4 + uTime * 0.9) * sin(vWorldPos.z * 1.2 - uTime * 0.7);
    float c2 = sin((vWorldPos.x + vWorldPos.z) * 1.7 + uTime * 1.2)
             * cos((vWorldPos.x - vWorldPos.z) * 1.5 - uTime * 0.8);
    float caustic = pow(max(0.0, (c1 + c2) * 0.5 + 0.5), 3.0) * 0.45;
    // ponytail: sin fakeLight por normalMatrix (no declarado en ShaderMaterial
    // fragment). La directionalLight de la escena ya da sombreado vía normales
    // del geometry; aquí sólo tinturamos base + caustica.
    vec3 col = uBaseColor + uCausticColor * caustic;
    gl_FragColor = vec4(col, 1.0);
  }
`

export function SandFloor() {
  const instancedRef = useRef<THREE.InstancedMesh>(null)
  const floorMatRef = useRef<THREE.ShaderMaterial | null>(null)

  const stoneGeo = useMemo(() => new THREE.DodecahedronGeometry(1, 0), [])
  const stoneMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#3e4f5e', roughness: 1, flatShading: true }),
    [],
  )

  useLayoutEffect(() => {
    const mesh = instancedRef.current
    if (!mesh) return
    // ponytail: piedras del suelo no interceptan raycast de clicks a pokemon.
    mesh.raycast = () => {}
    const dummy = new THREE.Object3D()
    const rand = mulberry32(1234)
    STONES.forEach((stone, i) => {
      dummy.position.set(stone.x, stone.y, stone.z)
      dummy.scale.setScalar(stone.s)
      dummy.rotation.set(rand() * 0.2, stone.rot, rand() * 0.2)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }, [])

  useFrame(({ clock }) => {
    if (floorMatRef.current) floorMatRef.current.uniforms.uTime.value = clock.elapsedTime
  })

  return (
    <group>
      <mesh
        geometry={GEO}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, FLOOR_Y, 0]}
        receiveShadow
      >
        <shaderMaterial
          ref={floorMatRef}
          uniforms={{
            uTime: { value: 0 },
            uBaseColor: { value: new THREE.Color('#4a5a68') },
            uCausticColor: { value: new THREE.Color('#aef0ff') },
          }}
          vertexShader={causticsVertex}
          fragmentShader={causticsFragment}
        />
      </mesh>
      <instancedMesh
        ref={instancedRef}
        args={[stoneGeo, stoneMat, STONES.length]}
        castShadow
        receiveShadow
      />
    </group>
  )
}
