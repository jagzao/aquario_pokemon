import { test, expect } from '@playwright/test'

declare global {
  interface Window {
    __getBoneRotation?: (id: string, boneName: string) => number | null
  }
}

const RIGGED = [
  { id: 'squirtle', bones: ['Tail1_040', 'Tail2_041', 'Tail3_042'], maxAmplitude: 0.21 },
  { id: 'psyduck', bones: ['024_Tail1_023', '025_Tail2_024'], maxAmplitude: 0.21 },
]

test('la cola de Squirtle y Psyduck se mueve con el tiempo', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(3000)

  for (const { id, bones } of RIGGED) {
    for (const boneName of bones) {
      const samples: number[] = []
      for (let i = 0; i < 4; i++) {
        await page.waitForTimeout(600)
        const rot = await page.evaluate(
          ([id, boneName]) => window.__getBoneRotation?.(id, boneName) ?? null,
          [id, boneName],
        )
        expect(rot, `${id}/${boneName} no encontrado en el skeleton`).not.toBeNull()
        samples.push(rot as number)
      }
      const distinct = new Set(samples.map((s) => s.toFixed(4))).size
      expect(distinct, `${id}/${boneName} no cambió en 4 muestras`).toBeGreaterThan(1)
    }
  }
})

test('la amplitud de la cola nunca supera 0.21 rad respecto al rango observado', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(3000)

  for (const { id, bones, maxAmplitude } of RIGGED) {
    for (const boneName of bones) {
      const samples: number[] = []
      for (let i = 0; i < 8; i++) {
        await page.waitForTimeout(400)
        const rot = await page.evaluate(
          ([id, boneName]) => window.__getBoneRotation?.(id, boneName) ?? null,
          [id, boneName],
        )
        samples.push(rot as number)
      }
      const span = Math.max(...samples) - Math.min(...samples)
      // span observado <= 2*amplitud (peor caso: la muestra capturó ambos extremos)
      expect(span, `${id}/${boneName} span=${span.toFixed(3)}`).toBeLessThanOrEqual(maxAmplitude * 2 + 0.02)
    }
  }
})

test('Gyarados y las especies con fallback procedural no lanzan errores por boneSway', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.waitForTimeout(4000)

  const boneSwayRelated = errors.filter((e) => /bone|skeleton|boneSway/i.test(e))
  expect(boneSwayRelated).toEqual([])
})

test('un hueso inexistente en la config no rompe la animación del resto', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(3000)

  // Tail1 de Squirtle sí existe y debe seguir animando aunque se pida un hueso inventado
  const rot = await page.evaluate(() => window.__getBoneRotation?.('squirtle', 'Tail1_040') ?? null)
  expect(rot).not.toBeNull()

  const missing = await page.evaluate(() => window.__getBoneRotation!('squirtle', 'HuesoQueNoExiste'))
  expect(missing).toBeNull()
})

test('seleccionar un Pokémon rigged reduce la frecuencia de vaivén de la cola', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(2500)

  async function totalMovement(id: string, boneName: string, samples: number, intervalMs: number) {
    const values: number[] = []
    for (let i = 0; i < samples; i++) {
      await page.waitForTimeout(intervalMs)
      const rot = await page.evaluate(
        ([id, boneName]) => window.__getBoneRotation?.(id, boneName) ?? null,
        [id, boneName],
      )
      values.push(rot as number)
    }
    let total = 0
    for (let i = 1; i < values.length; i++) total += Math.abs(values[i] - values[i - 1])
    return total
  }

  const normalMovement = await totalMovement('squirtle', 'Tail3_042', 10, 200)

  await page.getByRole('button', { name: 'Criaturas' }).click()
  await page
    .getByRole('navigation', { name: 'Seleccionar criatura' })
    .getByRole('button', { name: 'Squirtle' })
    .click()
  await page.waitForTimeout(1000)

  const selectedMovement = await totalMovement('squirtle', 'Tail3_042', 10, 200)

  expect(selectedMovement, `normal=${normalMovement.toFixed(3)} selected=${selectedMovement.toFixed(3)}`).toBeLessThan(
    normalMovement,
  )
})
