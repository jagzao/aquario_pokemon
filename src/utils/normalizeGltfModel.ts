import * as THREE from 'three'
export type NormalizedModelConfig = {
  targetSize: number
  sizeAxis: 'height' | 'length' | 'width' | 'max'
  rotationOffset: [number, number, number]
  centerOffset: [number, number, number]
  scaleMultiplier?: number
  /** If set, bypasses auto-scale and uses this fixed scalar directly. */
  manualScale?: number
}

/**
 * Normaliza un modelo GLB/GLTF clonado.
 * - Centra su bounding box.
 * - Escala según sizeAxis para alcanzar targetSize.
 * - Aplica rotationOffset y centerOffset.
 * - No modifica la escena original cacheada.
 */
export function normalizeGltfModel(
  cloned: THREE.Object3D,
  config: NormalizedModelConfig,
): void {
  const box = new THREE.Box3().setFromObject(cloned)
  const size = new THREE.Vector3()
  const center = new THREE.Vector3()
  box.getSize(size)
  box.getCenter(center)

  const axis = config.sizeAxis
  const measured =
    axis === 'height'
      ? size.y
      : axis === 'length'
        ? size.z
        : axis === 'width'
          ? size.x
          : Math.max(size.x, size.y, size.z)

  const autoScale = config.targetSize / Math.max(measured, 0.001)
  const scale = config.manualScale ?? autoScale

  // position es una traslación en espacio del padre, no afectada por el scale
  // que se aplica más abajo (ese solo escala a los hijos) — hay que compensar
  // el centro manualmente por el factor de escala antes de restarlo, o el
  // offset queda en unidades crudas del modelo (p. ej. cientos de unidades en
  // exports con el pivote lejos de la malla).
  cloned.position.copy(center).multiplyScalar(-scale).add(new THREE.Vector3(...config.centerOffset))
  cloned.rotation.set(...config.rotationOffset)
  cloned.scale.setScalar(scale * (config.scaleMultiplier ?? 1))
}
