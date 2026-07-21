import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useMemo, useState } from 'react'
import { Billboard, useGLTF, useAnimations } from '@react-three/drei'
import * as THREE from 'three'
import { SkeletonUtils } from 'three-stdlib'
import type { PokemonData } from '../../types/pokemon'
import { useRandomSwimming } from '../../hooks/useRandomSwimming'
import { useBoneSway } from '../../hooks/useBoneSway'
import { ErrorBoundary } from '../common/ErrorBoundary'
import { ProceduralPokemonFallback } from './ProceduralPokemonFallback'
import { normalizeGltfModel } from '../../utils/normalizeGltfModel'
import { POKEMON_MODEL_DEFAULTS } from '../../utils/modelConfig'

type Props = {
  pokemon: PokemonData
  selected: boolean
  reducedMotion: boolean
  onSelect: (id: string) => void
  onRegister: (id: string, ref: React.RefObject<THREE.Group | null>) => void
}

function DevFallbackMarker() {
  if (!import.meta.env.DEV) return null
  // Billboard cancela la orientación del grupo padre (que rota para encarar el
  // rumbo de nado); sin esto, este plano barre un arco enorme por cada giro,
  // atravesando paredes/piso visualmente. El offset se mantiene chico para
  // acotar el radio de barrido que sí hereda de la posición del padre.
  return (
    <Billboard position={[0, 0.45, 0]}>
      <mesh>
        <planeGeometry args={[0.6, 0.12]} />
        <meshBasicMaterial color="#d43f3f" transparent opacity={0.9} depthTest={false} />
      </mesh>
    </Billboard>
  )
}

export function PokemonModel({ pokemon, selected, reducedMotion, onSelect, onRegister }: Props) {
  const groupRef = useRef<THREE.Group>(null)
  const [hovered, setHovered] = useState(false)
  const defaults = POKEMON_MODEL_DEFAULTS[pokemon.id]
  // Memoizado: si se recrea en cada render, dispara de nuevo la normalización del
  // GLB (ver NormalizedPokemonModel) cada vez que cambia hover/selección.
  const config = useMemo(() => ({ ...defaults, ...pokemon.model }), [defaults, pokemon])

  useRandomSwimming(groupRef, pokemon, selected, reducedMotion)

  useEffect(() => {
    onRegister(pokemon.id, groupRef)
    return () => onRegister(pokemon.id, { current: null })
  }, [onRegister, pokemon.id])

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : 'auto'
    return () => {
      document.body.style.cursor = 'auto'
    }
  }, [hovered])

  const handleError = useCallback(() => {
    if (import.meta.env.DEV) {
      console.warn(`[fallback activo] ${pokemon.name} (${pokemon.model.path})`)
    }
  }, [pokemon])

  const handlePointerDown = useCallback(
    (e: { stopPropagation: () => void }) => {
      e.stopPropagation()
      onSelect(pokemon.id)
    },
    [onSelect, pokemon.id],
  )

  const handlePointerEnter = useCallback(
    (e: { stopPropagation: () => void }) => {
      e.stopPropagation()
      setHovered(true)
    },
    [],
  )

  const handlePointerLeave = useCallback(() => {
    setHovered(false)
  }, [])

  return (
    <group
      ref={groupRef}
      name={pokemon.id}
      position={pokemon.model.initialPosition}
      onPointerDown={handlePointerDown}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
    >
      {(hovered || selected) && (
        <pointLight
          color="#67e8f9"
          intensity={selected ? 2.2 : 1.1}
          distance={3.5}
          position={[0, 0.6, 0.4]}
        />
      )}

      <ErrorBoundary
        label={pokemon.name}
        fallback={
          <>
            <DevFallbackMarker />
            <ProceduralPokemonFallback pokemon={pokemon} />
          </>
        }
        onError={handleError}
      >
        <Suspense fallback={null}>
          <NormalizedPokemonModel pokemon={pokemon} config={config} selected={selected} />
        </Suspense>
      </ErrorBoundary>
    </group>
  )
}

function NormalizedPokemonModel({
  pokemon,
  config,
  selected,
}: {
  pokemon: PokemonData
  config: PokemonData['model']
  selected: boolean
}) {
  const { scene, animations } = useGLTF(pokemon.model.path)
  const groupRef = useRef<THREE.Group>(null)
  const skinnedMeshRef = useRef<THREE.SkinnedMesh | null>(null)
  const { actions, names } = useAnimations(animations, groupRef)

  useBoneSway(skinnedMeshRef, pokemon.boneSway, pokemon.movement.speed, selected)

  useEffect(() => {
    if (names.length > 0) {
      const action = actions[names[0]]
      action?.reset().fadeIn(0.3).play()
      return () => {
        action?.fadeOut(0.3)
      }
    }
  }, [actions, names])

  // Clonar y normalizar en el mismo paso: normalizeGltfModel mide y transforma el
  // objeto in-place, así que debe correr exactamente una vez sobre un clon recién
  // creado a partir de `scene` (el original cacheado, nunca transformado). Si se
  // separa en un useEffect aparte, cualquier re-render (incl. el doble-invoke de
  // StrictMode) vuelve a medir un objeto ya transformado y compone la escala/rotación.
  const cloned = useMemo(() => {
    const c = SkeletonUtils.clone(scene)
    c.traverse((child) => {
      const m = child as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = false
        m.receiveShadow = false
      }
    })
    normalizeGltfModel(c, {
      targetSize: config.targetSize,
      sizeAxis: config.sizeAxis,
      rotationOffset: config.rotationOffset,
      centerOffset: config.centerOffset,
      scaleMultiplier: config.scaleMultiplier,
    })
    return c
  }, [scene, config])

  useLayoutEffect(() => {
    let found: THREE.SkinnedMesh | null = null
    cloned.traverse((child) => {
      if (!found && (child as THREE.SkinnedMesh).isSkinnedMesh) found = child as THREE.SkinnedMesh
    })
    skinnedMeshRef.current = found
  }, [cloned])

  return (
    <group ref={groupRef}>
      <primitive object={cloned} />
    </group>
  )
}
