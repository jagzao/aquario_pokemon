import { test, expect } from '@playwright/test'

test('carga el acuario con canvas WebGL', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Acuario Virtual' })).toBeVisible()
  await expect(page.locator('canvas')).toBeVisible()
  await expect(page.getByText('Toca una criatura para explorar')).toBeVisible()
})

test('selección por menú de criaturas abre y cambia el detalle', async ({ page }) => {
  await page.goto('/')
  for (const name of ['Squirtle', 'Psyduck', 'Gyarados']) {
    await page.getByRole('button', { name: 'Criaturas' }).click()
    await page.getByRole('navigation', { name: 'Seleccionar criatura' }).getByRole('button', { name }).click()
    await expect(page.getByRole('complementary', { name: `Detalle de ${name}` })).toBeVisible()
    await expect(page.getByRole('heading', { name, level: 2 })).toBeVisible()
    await page.getByRole('button', { name: 'Cerrar detalle' }).click()
    await expect(page.locator('.sheet')).toHaveCount(0)
  }
})

test('cerrar detalle', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Criaturas' }).click()
  await page.getByRole('navigation', { name: 'Seleccionar criatura' }).getByRole('button', { name: 'Squirtle' }).click()
  await page.getByRole('button', { name: 'Cerrar detalle' }).click()
  await expect(page.locator('.sheet')).toHaveCount(0)
})

test('diálogo de créditos con aviso legal', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Créditos y licencias' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByText('Proyecto escolar no oficial, sin fines comerciales', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar créditos' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('manifest PWA y noindex', async ({ page, request }) => {
  await page.goto('/')
  const robots = page.locator('meta[name="robots"]')
  await expect(robots).toHaveAttribute('content', 'noindex, nofollow')
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href')
  expect(manifestHref).toBeTruthy()
  const res = await request.get(new URL(manifestHref!, 'http://localhost:4173').href)
  expect(res.ok()).toBeTruthy()
  const manifest = await res.json()
  expect(manifest.name).toBe('Acuario Virtual')
  expect(manifest.display).toBe('standalone')
  expect(manifest.icons.length).toBeGreaterThanOrEqual(2)
})

test('sin errores críticos de consola', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.goto('/')
  await page.waitForTimeout(3000)
  // Los 404 de GLB pendientes son esperados (fallback procedural)
  const critical = errors.filter((e) => !e.includes('404') && !e.includes('Failed to load resource'))
  expect(critical).toEqual([])
})
