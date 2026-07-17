import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import type { EnvironmentAsset } from '../../data/environmentAssets'

export function EnvironmentAssetModel({ asset }: { asset: EnvironmentAsset }) {
  const { scene } = useGLTF(asset.path)
  const cloned = useMemo(() => {
    const c = scene.clone()
    // ponytail: cloned scene shares geometry/material with cached GLTF; safe for static env assets.
    c.scale.setScalar(asset.scale)
    c.rotation.set(...asset.rotation)
    c.position.set(...asset.position)
    c.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = false
        child.receiveShadow = false
        ;(child as THREE.Mesh).frustumCulled = true
      }
    })
    return c
  }, [scene, asset])

  return (
    <primitive
      object={cloned}
      // Exclude from raycast to avoid blocking Pokémon selection
      raycast={() => null}
    />
  )
}
