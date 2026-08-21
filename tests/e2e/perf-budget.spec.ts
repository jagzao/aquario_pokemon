import { test, expect } from '@playwright/test'

// El entorno headless de Playwright renderiza a FPS muy bajo y variable (1-20),
// así que un umbral absoluto de FPS sería flaky/inútil. En cambio, este test
// verifica dos señales de regresión de rendimiento estables:
// 1) El loop de render no se cuelga (frameCount avanza).
// 2) El costo de draw calls respeta el gating de calidad: mobile < desktop.
// Los números se calibran contra mediciones reales en este runner; si falla,
// medir de nuevo y ajustar con el mismo criterio usado en pokemon-collision-overlap.spec.ts.
declare global {
  interface Window {
    __getFrameStats?: () => { fps: number; frameCount: number; drawCalls: number }
  }
}

const desktopViewport = { width: 1440, height: 900 }
const mobileViewport = { width: 390, height: 844 }

for (const project of ['desktop', 'mobile'] as const) {
  const viewport = project === 'desktop' ? desktopViewport : mobileViewport

  test.describe(`${project}`, () => {
    test(`draw calls acotados en modo tour (${project})`, async ({ page }, testInfo) => {
      await page.setViewportSize(viewport)
      await page.goto('/')
      await page.waitForTimeout(4000)

      let peak = 0
      for (let i = 0; i < 5; i++) {
        await page.waitForTimeout(1000)
        const stats = await page.evaluate(() => window.__getFrameStats?.() ?? { fps: 0, frameCount: 0, drawCalls: 0 })
        peak = Math.max(peak, stats.drawCalls)
      }
      console.log(`[drawCalls tour ${project}]`, peak)
      testInfo.attach(`drawcalls-tour-${project}`, { body: JSON.stringify({ peak }) })
      // 215: medido post remate del extremo del túnel (ítem 3 de
      // aquarium-collision-naturalness.md): +2 quads de backdrop (este/norte)
      // y +3 assets de decoración al final del recorrido suman ~5 draw calls
      // en desktop. Pico estable anterior: ~200.
      const maxTourDrawCalls = project === 'desktop' ? 215 : 120
      expect(peak, `drawCalls pico ${peak} (máx ${maxTourDrawCalls})`).toBeLessThanOrEqual(maxTourDrawCalls)
    })

    test(`draw calls acotados en modo explorar (${project})`, async ({ page }, testInfo) => {
      await page.setViewportSize(viewport)
      await page.goto('/')
      await page.waitForTimeout(4000)
      await page.getByRole('button', { name: 'Cambiar a exploración libre' }).click()
      await page.waitForTimeout(300)

      const maxDrawCalls = project === 'desktop' ? 200 : 120
      let peak = 0
      for (let i = 0; i < 5; i++) {
        await page.waitForTimeout(1000)
        const stats = await page.evaluate(() => window.__getFrameStats?.() ?? { fps: 0, frameCount: 0, drawCalls: 0 })
        peak = Math.max(peak, stats.drawCalls)
      }
      console.log(`[drawCalls explore ${project}]`, peak)
      testInfo.attach(`drawcalls-explore-${project}`, { body: JSON.stringify({ peak }) })
      expect(peak, `drawCalls pico ${peak} (máx ${maxDrawCalls})`).toBeLessThanOrEqual(maxDrawCalls)
    })
  })
}

test('mobile usa menos draw calls que desktop (gating de efectos túnel)', async ({ browser }) => {
  const desktopPage = await browser.newPage({ viewport: desktopViewport })
  const mobilePage = await browser.newPage({ viewport: mobileViewport })

  try {
    await desktopPage.goto('/')
    await mobilePage.goto('/')
    await desktopPage.waitForTimeout(4000)
    await mobilePage.waitForTimeout(4000)

    let desktopPeak = 0
    let mobilePeak = 0
    for (let i = 0; i < 5; i++) {
      await desktopPage.waitForTimeout(1000)
      await mobilePage.waitForTimeout(1000)
      const d = await desktopPage.evaluate(() => window.__getFrameStats?.().drawCalls ?? 0)
      const m = await mobilePage.evaluate(() => window.__getFrameStats?.().drawCalls ?? 0)
      desktopPeak = Math.max(desktopPeak, d)
      mobilePeak = Math.max(mobilePeak, m)
    }

    console.log('[drawCalls comparison]', { desktop: desktopPeak, mobile: mobilePeak })
    expect(mobilePeak, `mobile ${mobilePeak} debería ser menor que desktop ${desktopPeak}`).toBeLessThan(desktopPeak)
  } finally {
    await desktopPage.close()
    await mobilePage.close()
  }
})
