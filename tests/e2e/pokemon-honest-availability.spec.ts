import { test, expect } from '@playwright/test'

declare global {
  interface Window {
    __getPokemonWorldBox?: (id: string) => { min: number[]; max: number[] } | null
    __getPokemonScreenPosition?: (id: string) => { x: number; y: number } | null
  }
}

// Únicos Pokémon con GLB real hoy (ver .agents/memory/tasks/pokemon-honest-availability.md).
const READY_IDS = ['squirtle', 'psyduck', 'gyarados', 'lapras']
const NOT_READY_NAMES = [
  'Greninja', 'Magikarp', 'Blastoise', 'Vaporeon', 'Toxapex',
  'Oshawott', 'Froakie', 'Goldeen', 'Tentacool', 'Tentacruel', 'Manaphy',
]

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

test('click real (no por menú) selecciona a Squirtle y a Psyduck', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(3000)

  for (const id of ['squirtle', 'psyduck']) {
    const pos = await page.evaluate((id) => window.__getPokemonScreenPosition?.(id) ?? null, id)
    expect(pos, `${id}: sin posición en pantalla`).not.toBeNull()
    await page.mouse.click(pos!.x, pos!.y)
    await expect(page.getByRole('heading', { name: new RegExp(id, 'i'), level: 2 })).toBeVisible()
    await page.getByRole('button', { name: 'Cerrar detalle' }).click()
  }
})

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
