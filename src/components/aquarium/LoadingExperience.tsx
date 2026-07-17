import { Html, useProgress } from '@react-three/drei'

export function LoadingExperience() {
  const { progress } = useProgress()
  return (
    <Html center>
      <div className="loading-overlay" role="status">
        <div className="loading-spinner" />
        <p>Preparando el acuario…</p>
        <p className="loading-percent">{Math.round(progress)}%</p>
      </div>
    </Html>
  )
}
