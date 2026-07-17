#!/usr/bin/env node
/** Captura evidencias reales de la app corriendo (requiere vite preview activo en :4173). */
import { chromium } from '@playwright/test'
import fs from 'node:fs'

const BASE = 'http://localhost:4173'
const OUT = 'docs/evidence'
fs.mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()

async function shot(name, { width, height }, actions) {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.goto(BASE)
  await page.waitForTimeout(3500)
  if (actions) await actions(page)
  await page.screenshot({ path: `${OUT}/${name}.png` })
  await page.close()
  console.log(`✅ ${name}.png`)
}

const desktop = { width: 1440, height: 900 }
const mobile = { width: 390, height: 844 }

await shot('desktop-1440x900', desktop)
await shot('mobile-390x844', mobile)

for (const name of ['Squirtle', 'Psyduck', 'Gyarados']) {
  await shot(`desktop-${name.toLowerCase()}-seleccionado`, desktop, async (page) => {
    await page.getByRole('button', { name: 'Criaturas' }).click()
    await page.getByRole('navigation', { name: 'Seleccionar criatura' }).getByRole('button', { name }).click()
    await page.waitForTimeout(1200)
  })
}

await shot('mobile-squirtle-seleccionado', mobile, async (page) => {
  await page.getByRole('button', { name: 'Criaturas' }).click()
  await page.getByRole('navigation', { name: 'Seleccionar criatura' }).getByRole('button', { name: 'Squirtle' }).click()
  await page.waitForTimeout(1200)
})

await shot('creditos', desktop, async (page) => {
  await page.getByRole('button', { name: 'Créditos y licencias' }).click()
  await page.waitForTimeout(400)
})

const res = await fetch(`${BASE}/manifest.webmanifest`)
fs.writeFileSync(`${OUT}/manifest-capturado.json`, JSON.stringify(await res.json(), null, 2))
console.log('✅ manifest-capturado.json')

await browser.close()
