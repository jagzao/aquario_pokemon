import { test, expect } from '@playwright/test'

// Regresión directa del bug de teclado: TunnelCameraController.tsx ignoraba todo
// keydown mientras el foco quedaba en un <button> (p. ej. justo después de clickear
// "Explorar") — WASD/flechas quedaban muertas hasta que el usuario clickeaba en
// otro lado. Este test hubiera atrapado esa regresión.
declare global {
  interface Window {
    __getCameraT?: () => number
  }
}

test('WASD mueve la cámara en modo Exploración justo después de clickear "Explorar"', async ({ page }) => {
  await page.goto('/')
  await page.waitForSelector('.dock')
  await page.waitForTimeout(6500)

  await page.getByRole('button', { name: 'Cambiar a exploración libre' }).click()
  await page.waitForTimeout(300)

  const before = await page.evaluate(() => window.__getCameraT?.() ?? null)
  expect(before).not.toBeNull()

  // Sin clickear ni tocar nada más: si el bug del foco reaparece, esto no mueve nada.
  await page.keyboard.down('w')
  await page.waitForTimeout(1200)
  await page.keyboard.up('w')

  const after = await page.evaluate(() => window.__getCameraT?.() ?? null)
  expect(after).not.toBeNull()
  expect(after! - before!).toBeGreaterThan(0.005)
})
