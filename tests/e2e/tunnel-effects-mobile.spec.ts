import { test, expect } from '@playwright/test'

// Confirma que los efectos nuevos del túnel (rim glow, banda de escaneo) se
// gatean en mobile según el propio `useResponsiveQuality`, y que el grid del
// piso permanece en ambos.
declare global {
  interface Window {
    __aquariumScene?: import('three').Scene
    __aquariumIsMobile?: boolean
  }
}

async function getSceneReport(page: import('@playwright/test').Page) {
  return page.evaluate(() => ({
    isMobile: window.__aquariumIsMobile ?? window.matchMedia('(max-width: 768px), (pointer: coarse)').matches,
    rim: window.__aquariumScene?.getObjectByName('tunnel-rim-glow') ?? null,
    scan: window.__aquariumScene?.getObjectByName('tunnel-scan-band') ?? null,
    floor: window.__aquariumScene?.getObjectByName('tunnel-floor-grid') ?? null,
    glass: window.__aquariumScene?.getObjectByName('tunnel-glass') ?? null,
  }))
}

for (const viewportName of ['desktop', 'mobile'] as const) {
  const viewport = viewportName === 'desktop' ? { width: 1440, height: 900 } : { width: 390, height: 844 }

  test(`efectos túnel respetan isMobile en ${viewportName}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/')
    await page.waitForTimeout(3000)

    const report = await getSceneReport(page)
    expect(report.floor).not.toBeNull()
    expect(report.glass).not.toBeNull()

    if (report.isMobile) {
      expect(report.rim, 'rim glow no debe existir cuando isMobile es true').toBeNull()
      expect(report.scan, 'scan band no debe existir cuando isMobile es true').toBeNull()
    } else {
      expect(report.rim, 'rim glow debe existir cuando isMobile es false').not.toBeNull()
      expect(report.scan, 'scan band debe existir cuando isMobile es false').not.toBeNull()
    }
  })
}
