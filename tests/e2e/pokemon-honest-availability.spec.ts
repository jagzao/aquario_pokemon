import { test, expect } from '@playwright/test'

declare global {
  interface Window {
    __getPokemonWorldBox?: (id: string) => { min: number[]; max: number[] } | null
    __clickPokemon?: (id: string) => boolean
  }
}

// Únicos Pokémon con GLB real hoy (ver .agents/memory/tasks/pokemon-honest-availability.md).
const READY_IDS = [
  'squirtle', 'psyduck', 'gyarados', 'lapras', 'blastoise', 'froakie',
  'goldeen', 'greninja', 'manaphy', 'oshawott', 'tentacool', 'tentacruel',
]
const NOT_READY_NAMES = ['Magikarp', 'Vaporeon', 'Toxapex']

test('el contador refleja solo los Pokémon con modelo real cargado', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(3000)
  await expect(page.getByLabel('Pokémon disponibles')).toHaveText(`${READY_IDS.length} / 15`)
})

test('los Pokémon sin modelo real aparecen como "próximamente" y no tienen presencia 3D', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(3000)

  await page.getByRole('button', { name: 'Criaturas' }).click()
  const nav = page.getByRole('navigation', { name: 'Seleccionar criatura' })
  for (const name of NOT_READY_NAMES) {
    const button = nav.getByRole('button', { name: `${name} próximamente` })
    await expect(button).toBeVisible()
    await expect(button).toBeDisabled()
  }

  const boxes = await page.evaluate((names) => {
    const fn = window.__getPokemonWorldBox
    return names.map((n) => ({ name: n, box: fn ? fn(n.toLowerCase()) : null }))
  }, NOT_READY_NAMES)
  for (const { name, box } of boxes) {
    expect(box, `${name} no debería tener presencia 3D en la escena`).toBeNull()
  }
})

for (const id of ['squirtle', 'psyduck']) {
  test(`click real (no por menú) selecciona a ${id}`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.goto('/')
    await page.waitForTimeout(3000)

    // __clickPokemon verifica con un raycast (igual al de un click real) que
    // un pixel de pantalla resuelve sobre `id` y despacha el click sobre ese
    // mismo pixel en el mismo tick de JS — sin esto, el round-trip Node↔
    // navegador entre "calcular posición" y "clickear" le daba tiempo a otra
    // criatura grande a cruzarse por delante. Gyarados es lento y grande y
    // puede tapar a Psyduck por varios segundos seguidos. Además, Squirtle y
    // Psyduck tienen targetSize muy chico a propósito (0.02333), así que su
    // huella en pantalla es minúscula y la grilla necesita más intentos para
    // caer sobre la malla real en algún frame.
    let clicked = false
    for (let attempt = 0; attempt < 150 && !clicked; attempt++) {
      clicked = (await page.evaluate((id) => window.__clickPokemon?.(id) ?? false, id)) === true
      if (!clicked) await page.waitForTimeout(500)
    }
    expect(clicked, `${id}: no se pudo clickear sin oclusión tras varios intentos`).toBe(true)
    await expect(page.getByRole('heading', { name: new RegExp(id, 'i'), level: 2 })).toBeVisible()
  })
}

test('no aparece ningún marcador de debug en producción', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(5000)

  const debugMeshCount = await page.evaluate(() => {
    const scene = window.__aquariumScene as unknown as
      | { traverse: (cb: (obj: { type: string; material?: { color?: { getHexString: () => string } } }) => void) => void }
      | undefined
    if (!scene) return -1
    let count = 0
    scene.traverse((obj) => {
      const mat = obj.material
      if (mat?.color?.getHexString?.() === 'd43f3f') count++
    })
    return count
  })
  expect(debugMeshCount).toBe(0)
})
