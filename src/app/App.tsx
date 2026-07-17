import { useCallback, useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { POKEMON_LIST } from '../data/pokemon'
import { useResponsiveQuality } from '../hooks/useResponsiveQuality'
import { useWebGLSupport } from '../hooks/useWebGLSupport'
import { AquariumCanvas } from '../components/aquarium/AquariumCanvas'
import { PokemonDetail } from '../components/pokemon/PokemonDetail'
import { AppHeader } from '../components/layout/AppHeader'
import { MobileBottomSheet } from '../components/layout/MobileBottomSheet'
import { CreditsDialog } from '../components/layout/CreditsDialog'
import { ErrorBoundary } from '../components/common/ErrorBoundary'
import { UnsupportedWebGL } from '../components/common/UnsupportedWebGL'

export default function App() {
  const webgl = useWebGLSupport()
  const quality = useResponsiveQuality()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [creditsOpen, setCreditsOpen] = useState(false)
  const [interacted, setInteracted] = useState(false)
  const [needRefresh, setNeedRefresh] = useState<(() => void) | null>(null)

  useEffect(() => {
    const update = registerSW({
      onNeedRefresh() {
        setNeedRefresh(() => () => update(true))
      },
    })
  }, [])

  const handleSelect = useCallback((id: string) => {
    setSelectedId(id)
    setInteracted(true)
  }, [])

  const handleDeselect = useCallback(() => setSelectedId(null), [])

  if (!webgl) return <UnsupportedWebGL />

  const selected = POKEMON_LIST.find((p) => p.id === selectedId) ?? null

  return (
    <div className={selected ? 'app has-detail' : 'app'}>
      <AppHeader onOpenCredits={() => setCreditsOpen(true)} />

      <main className="canvas-wrap">
        <ErrorBoundary
          label="canvas"
          fallback={
            <div className="unsupported">
              <p>Ocurrió un error al mostrar el acuario. Recarga la página para intentarlo de nuevo.</p>
            </div>
          }
        >
          <AquariumCanvas
            quality={quality}
            selectedId={selectedId}
            onSelect={handleSelect}
            onDeselect={handleDeselect}
          />
        </ErrorBoundary>

        {!interacted && <p className="hint">Toca una criatura para conocerla</p>}

        {/* Selección alternativa por teclado */}
        <nav className="keyboard-nav" aria-label="Seleccionar Pokémon">
          {POKEMON_LIST.map((p) => (
            <button
              key={p.id}
              className={selectedId === p.id ? 'kb-chip active' : 'kb-chip'}
              onClick={() => handleSelect(p.id)}
            >
              {p.name}
            </button>
          ))}
        </nav>
      </main>

      <MobileBottomSheet open={selected !== null}>
        {selected && <PokemonDetail pokemon={selected} onClose={handleDeselect} />}
      </MobileBottomSheet>

      {creditsOpen && <CreditsDialog onClose={() => setCreditsOpen(false)} />}

      {needRefresh && (
        <div className="update-toast" role="alert">
          <span>Hay una nueva versión disponible.</span>
          <button onClick={needRefresh}>Actualizar</button>
        </div>
      )}
    </div>
  )
}
