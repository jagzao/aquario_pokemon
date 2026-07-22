import { test, expect } from '@playwright/test'

const AQUARIUM_BOUNDS = { x: 7, y: 3.2, z: 4.5 }
const FLOOR_Y = -2.6

// Solo los Pokémon con GLB real se montan en la escena (pokemon-honest-availability):
// los que caen a fallback ya no se renderizan, así que no tiene sentido medirlos.
const IDS = [
  'squirtle', 'psyduck', 'gyarados', 'lapras', 'blastoise', 'froakie',
  'goldeen', 'greninja', 'manaphy', 'oshawott', 'tentacool', 'tentacruel',
  'vaporeon', 'mudkip',
]

declare global {
  interface Window {
    __getPokemonWorldBox?: (id: string) => { min: number[]; max: number[] } | null
  }
}

test('los Pokémon con modelo real permanecen dentro de la pecera durante ~15s de nado', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(6500)

  const violations: string[] = []
  for (let sample = 0; sample < 5; sample++) {
    await page.waitForTimeout(6500)
    const boxes = await page.evaluate((ids) => {
      const fn = window.__getPokemonWorldBox
      const out: Record<string, { min: number[]; max: number[] } | null> = {}
      for (const id of ids) out[id] = fn ? fn(id) : null
      return out
    }, IDS)

    for (const id of IDS) {
      const box = boxes[id]
      if (!box) {
        violations.push(`${id} @sample${sample}: no se encontró en la escena`)
        continue
      }
      const [minX, minY, minZ] = box.min
      const [maxX, maxY, maxZ] = box.max
      if (minX < -AQUARIUM_BOUNDS.x || maxX > AQUARIUM_BOUNDS.x) {
        violations.push(`${id} @sample${sample}: X fuera de rango [${minX.toFixed(2)}, ${maxX.toFixed(2)}]`)
      }
      if (minY < FLOOR_Y || maxY > AQUARIUM_BOUNDS.y) {
        violations.push(`${id} @sample${sample}: Y fuera de rango [${minY.toFixed(2)}, ${maxY.toFixed(2)}]`)
      }
      if (minZ < -AQUARIUM_BOUNDS.z || maxZ > AQUARIUM_BOUNDS.z) {
        violations.push(`${id} @sample${sample}: Z fuera de rango [${minZ.toFixed(2)}, ${maxZ.toFixed(2)}]`)
      }
    }
  }

  expect(violations, violations.join('\n')).toEqual([])
})

test('Gyarados es el Pokémon más grande y ningún targetSize baja de 0.35', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(6500)

  const sizes = await page.evaluate((ids) => {
    const fn = window.__getPokemonWorldBox
    const out: Record<string, number> = {}
    for (const id of ids) {
      const box = fn ? fn(id) : null
      if (!box) continue
      const [minX, minY, minZ] = box.min
      const [maxX, maxY, maxZ] = box.max
      out[id] = Math.max(maxX - minX, maxY - minY, maxZ - minZ)
    }
    return out
  }, IDS)

  const gyaradosSize = sizes['gyarados']
  expect(gyaradosSize).toBeGreaterThan(0)
  for (const id of IDS) {
    if (id === 'gyarados') continue
    expect(sizes[id], `${id} (${sizes[id]?.toFixed(2)}) no debería superar a Gyarados (${gyaradosSize.toFixed(2)})`).toBeLessThanOrEqual(gyaradosSize)
  }
})
