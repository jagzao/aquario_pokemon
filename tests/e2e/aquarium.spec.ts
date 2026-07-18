import { test, expect, type Page } from '@playwright/test'

async function gotoApp(page: Page) {
  await page.goto('/')
  await expect(page.locator('canvas')).toBeVisible()
}

test('carga la app con canvas WebGL y túnel en modo tour', async ({ page }) => {
  await gotoApp(page)
  await expect(page.getByRole('heading', { name: 'Acuario Virtual' })).toBeVisible()
  await expect(page.locator('.mode-chip')).toHaveAttribute('data-mode', 'tour')
  await expect(page.getByText('El recorrido avanza solo', { exact: false })).toBeVisible()
})

test('tour guiado: pausar y reanudar', async ({ page }) => {
  await gotoApp(page)
  await page.getByRole('button', { name: 'Pausar recorrido' }).click()
  await expect(page.getByRole('button', { name: 'Reanudar recorrido' })).toBeVisible()
  await page.getByRole('button', { name: 'Reanudar recorrido' }).click()
  await expect(page.getByRole('button', { name: 'Pausar recorrido' })).toBeVisible()
})

test('tour guiado: reiniciar disponible', async ({ page }) => {
  await gotoApp(page)
  await page.getByRole('button', { name: 'Reiniciar recorrido' }).click()
  await expect(page.locator('.mode-chip')).toHaveAttribute('data-mode', 'tour')
})

test('cambio a exploración libre y regreso al tour', async ({ page }) => {
  await gotoApp(page)
  await page.getByRole('button', { name: 'Cambiar a exploración libre' }).click()
  await expect(page.locator('.mode-chip')).toHaveAttribute('data-mode', 'explore')
  await page.getByRole('button', { name: 'Volver al recorrido guiado' }).click()
  await expect(page.locator('.mode-chip')).toHaveAttribute('data-mode', 'tour')
})

test('modo seguimiento y volver al túnel', async ({ page }) => {
  await gotoApp(page)
  await page.getByRole('button', { name: 'Seguir criatura' }).click()
  await page.getByRole('button', { name: 'Seguir a Squirtle' }).click()
  await expect(page.locator('.mode-chip')).toHaveAttribute('data-mode', 'follow')
  await page.getByRole('button', { name: 'Volver al túnel' }).click()
  await expect(page.locator('.mode-chip')).toHaveAttribute('data-mode', 'tour')
})

for (const name of ['Squirtle', 'Psyduck', 'Gyarados']) {
  test(`abre detalle de ${name} desde el menú`, async ({ page }) => {
    await gotoApp(page)
    await page.getByRole('button', { name: 'Criaturas', exact: true }).click()
    const rosterButton = page.getByRole('navigation', { name: 'Seleccionar criatura' }).getByRole('button', { name })
    await expect(rosterButton).toBeVisible()
    await rosterButton.click()
    await expect(page.getByRole('complementary', { name: `Detalle de ${name}` })).toBeVisible()
    await expect(page.getByRole('heading', { name, level: 2 })).toBeVisible()
  })
}

test('cerrar detalle', async ({ page }) => {
  await gotoApp(page)
  await page.getByRole('button', { name: 'Criaturas', exact: true }).click()
  await page.getByRole('navigation', { name: 'Seleccionar criatura' }).getByRole('button', { name: 'Squirtle' }).click()
  await page.getByRole('button', { name: 'Cerrar detalle' }).click()
  await expect(page.locator('.sheet')).toHaveCount(0)
})

test('interacción con el cristal produce onda', async ({ page }) => {
  await gotoApp(page)
  await page.waitForTimeout(2500)
  const canvas = page.locator('canvas')
  const box = await canvas.boundingBox()
  expect(box).toBeTruthy()
  // clic hacia el lateral del túnel (el cristal rodea toda la vista)
  await page.mouse.click(box!.x + box!.width * 0.75, box!.y + box!.height * 0.45)
  await expect(page.getByTestId('glass-ripple')).toBeAttached({ timeout: 5000 })
})

test('hotspot muestra información educativa y cierra', async ({ page }) => {
  await gotoApp(page)
  await page.getByRole('button', { name: 'Puntos de interés' }).click()
  await page.getByRole('button', { name: 'Punto de interés: El naufragio' }).click()
  const card = page.getByRole('dialog', { name: 'Punto de interés: El naufragio' })
  await expect(card).toBeVisible()
  await expect(card.getByText('arrecifes artificiales', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar punto de interés' }).click()
  await expect(card).toHaveCount(0)
})

test('alimentar respeta cooldown', async ({ page }) => {
  await gotoApp(page)
  const feed = page.getByRole('button', { name: 'Alimentar criaturas' })
  await expect(feed).toBeEnabled()
  await feed.click()
  await expect(feed).toBeDisabled()
})

test('diálogo de créditos con aviso legal', async ({ page }) => {
  await gotoApp(page)
  await page.getByRole('button', { name: 'Créditos y licencias' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByText('Proyecto escolar no oficial, sin fines comerciales', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar créditos' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('manifest PWA válido y noindex', async ({ page, request }) => {
  await page.goto('/')
  const robots = page.locator('meta[name="robots"]')
  await expect(robots).toHaveAttribute('content', 'noindex, nofollow')
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href')
  expect(manifestHref).toBeTruthy()
  const res = await request.get(new URL(manifestHref!, 'http://localhost:4173').href)
  expect(res.ok()).toBeTruthy()
  const manifest = await res.json()
  expect(manifest.name).toBe('Acuario Virtual')
  expect(manifest.short_name).toBe('Acuario 3D')
  expect(manifest.display).toBe('standalone')
  expect(manifest.lang).toBe('es-MX')
  expect(manifest.icons.length).toBeGreaterThanOrEqual(3)
  expect(manifest.screenshots?.length).toBeGreaterThanOrEqual(2)
})

test('service worker se registra', async ({ page }) => {
  await page.goto('/')
  const registered = await page.waitForFunction(
    async () => (await navigator.serviceWorker.getRegistration()) !== undefined,
    undefined,
    { timeout: 15000 },
  )
  expect(registered).toBeTruthy()
})

test('no muestra botón de instalar sin beforeinstallprompt', async ({ page }) => {
  await gotoApp(page)
  await expect(page.getByRole('button', { name: 'Instalar aplicación' })).toHaveCount(0)
})

test('sin scroll accidental', async ({ page }) => {
  await gotoApp(page)
  const noScroll = await page.evaluate(
    () => document.documentElement.scrollHeight <= window.innerHeight + 1,
  )
  expect(noScroll).toBe(true)
})

test('joystick visible en exploración móvil', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'solo móvil')
  await gotoApp(page)
  await page.getByRole('button', { name: 'Cambiar a exploración libre' }).click()
  await expect(page.getByTestId('joystick')).toBeVisible()
})

test('sin fallbacks activos, sin errores críticos ni 404 de assets', async ({ page }) => {
  const errors: string[] = []
  const warnings: string[] = []
  const notFound: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
    if (msg.type() === 'warning') warnings.push(msg.text())
  })
  page.on('response', (res) => {
    if (res.status() === 404) notFound.push(res.url())
  })
  await page.goto('/')
  await expect(page.locator('canvas')).toBeVisible()
  await page.waitForTimeout(4000)

  expect(notFound.filter((u) => u.includes('/models/') || u.includes('.png'))).toEqual([])
  expect(warnings.filter((w) => w.includes('fallback activo'))).toEqual([])
  const critical = errors.filter((e) => !e.includes('404') && !e.includes('Failed to load resource'))
  expect(critical).toEqual([])
})
