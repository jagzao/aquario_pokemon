#!/usr/bin/env node
/** Captura evidencias reales del túnel (requiere vite preview activo en :4173). */
import { chromium } from '@playwright/test'
import fs from 'node:fs'

const BASE = 'http://localhost:4173'
const OUT = 'docs/evidence'
fs.mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()

async function shot(name, { width, height }, actions) {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.goto(BASE)
  await page.waitForTimeout(4000)
  if (actions) await actions(page)
  await page.screenshot({ path: `${OUT}/${name}.png` })
  await page.close()
  console.log(`✅ ${name}.png`)
}

/** Arrastra sobre el canvas para rotar la mirada. */
async function dragLook(page, dx, dy) {
  const box = await page.locator('canvas').boundingBox()
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx + dx, cy + dy, { steps: 12 })
  await page.mouse.up()
}

const desktop = { width: 1440, height: 900 }
const mobile = { width: 390, height: 844 }

await shot('tunnel-desktop', desktop)
await shot('tunnel-mobile', mobile)

await shot('tunnel-inside', desktop, async (page) => {
  await page.waitForTimeout(6000)
})

await shot('tunnel-squirtle-glass', desktop, async (page) => {
  // pausa y espera a que Squirtle ronde el cristal
  await page.getByRole('button', { name: 'Pausar recorrido' }).click()
  await page.waitForTimeout(16000)
})

await shot('tunnel-gyarados-above', desktop, async (page) => {
  await page.getByRole('button', { name: 'Pausar recorrido' }).click()
  await dragLook(page, 0, 170) // mirada media-alta
  await page.waitForTimeout(25000)
})

await shot('tunnel-psyduck-surface', desktop, async (page) => {
  await page.getByRole('button', { name: 'Pausar recorrido' }).click()
  await dragLook(page, 140, 240)
  await page.waitForTimeout(12000)
})

await shot('tunnel-hotspot', desktop, async (page) => {
  await page.getByRole('button', { name: 'Puntos de interés' }).click()
  await page.getByRole('button', { name: 'Punto de interés: El naufragio' }).click()
  await page.waitForTimeout(700)
})

await shot('pwa-manifest', desktop, async (page) => {
  await page.goto(`${BASE}/manifest.webmanifest`)
  await page.waitForTimeout(500)
})

await browser.close()
