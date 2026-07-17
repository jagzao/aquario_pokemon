import { useEffect, useState } from 'react'

export function useInstallPrompt() {
  const [prompt, setPrompt] = useState<Event | null>(null)
  const [available, setAvailable] = useState(false)

  useEffect(() => {
    function handler(e: Event) {
      e.preventDefault()
      setPrompt(e)
      setAvailable(true)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  async function install() {
    if (!prompt) return
    const deferred = prompt as unknown as { prompt: () => void; userChoice: Promise<{ outcome: string }> }
    deferred.prompt()
    await deferred.userChoice
    setPrompt(null)
    setAvailable(false)
  }

  return { available, install }
}
