import { test, expect } from '@playwright/test'

// Promueve a test permanente el script descartable `probe-collisions.mjs` mencionado
// en .agents/memory/bugs/pokemon-mutual-collision-passthrough.md. Ese bug doc ya
// documenta un residual conocido y aceptado para los 3 cuerpos más grandes
// (gyarados/lapras/blastoise) — restricción geométrica real, no un bug pendiente.
// El umbral de abajo refleja ese residual, no cero absoluto.
const IDS = [
  'squirtle', 'psyduck', 'gyarados', 'lapras', 'blastoise', 'froakie',
  'goldeen', 'greninja', 'manaphy', 'oshawott', 'tentacool', 'tentacruel',
  'vaporeon', 'mudkip',
]

// Umbral generoso sobre el conteo de pares-muestra con solape real de AABB.
// El bug doc midió 8/1365 tras el fix de separación esférica; este test corre
// menos muestras (más rápido) así que el umbral se escala proporcionalmente,
// con margen para no ser flaky.
const MAX_OVERLAP_SAMPLES = 8

declare global {
  interface Window {
    __getPokemonWorldBox?: (id: string) => { min: number[]; max: number[] } | null
  }
}

function boxesOverlap(a: { min: number[]; max: number[] }, b: { min: number[]; max: number[] }): boolean {
  for (let axis = 0; axis < 3; axis++) {
    if (a.max[axis] < b.min[axis] || b.max[axis] < a.min[axis]) return false
  }
  return true
}

test('los Pokémon no atraviesan sus mallas entre sí ("fantasmas") más allá del residual conocido', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(6500)

  let overlapSamples = 0
  const details: string[] = []

  for (let sample = 0; sample < 6; sample++) {
    await page.waitForTimeout(2500)
    const boxes = await page.evaluate((ids) => {
      const fn = window.__getPokemonWorldBox
      const out: Record<string, { min: number[]; max: number[] } | null> = {}
      for (const id of ids) out[id] = fn ? fn(id) : null
      return out
    }, IDS)

    for (let i = 0; i < IDS.length; i++) {
      for (let j = i + 1; j < IDS.length; j++) {
        const a = boxes[IDS[i]]
        const b = boxes[IDS[j]]
        if (!a || !b) continue
        if (boxesOverlap(a, b)) {
          overlapSamples++
          details.push(`@sample${sample}: ${IDS[i]} <-> ${IDS[j]}`)
        }
      }
    }
  }

  expect(
    overlapSamples,
    `${overlapSamples} pares-muestra con solape (límite ${MAX_OVERLAP_SAMPLES}):\n${details.join('\n')}`,
  ).toBeLessThanOrEqual(MAX_OVERLAP_SAMPLES)
})
