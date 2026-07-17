import { Suspense, memo } from 'react'
import { useGLTF } from '@react-three/drei'
import { ENVIRONMENT_ASSETS } from '../../data/environmentAssets'
import type { Quality } from '../../hooks/useResponsiveQuality'
import { ErrorBoundary } from '../common/ErrorBoundary'
import { EnvironmentAssetModel } from './EnvironmentAssetModel'

function SingleAsset({ asset }: { asset: typeof ENVIRONMENT_ASSETS[number] }) {
  return (
    <ErrorBoundary
      label={asset.id}
      fallback={null}
    >
      <Suspense fallback={null}>
        <EnvironmentAssetModel asset={asset} />
      </Suspense>
    </ErrorBoundary>
  )
}

const MemoAsset = memo(SingleAsset)

type Props = { quality: Quality }

export function EnvironmentModels({ quality }: Props) {
  const visible = ENVIRONMENT_ASSETS.filter((a) => quality.isMobile ? a.mobileVisible : true)

  return (
    <group name="environment-models">
      {visible.map((asset) => (
        <MemoAsset key={asset.id} asset={asset} />
      ))}
    </group>
  )
}

ENVIRONMENT_ASSETS.forEach((a) => {
  try {
    useGLTF.preload(a.path)
  } catch {
    // ignore preload errors for missing files during development
  }
})
