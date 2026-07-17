export type EnvironmentAsset = {
  id: string
  path: string
  source: 'atomic-realm' | 'minipoly'
  licenseId: string
  category: 'wreck' | 'coral' | 'plant' | 'anemone' | 'reef' | 'rock'
  scale: number
  rotation: [number, number, number]
  position: [number, number, number]
  /** Si es falso, este asset no se renderiza en móvil. */
  mobileVisible: boolean
  /** Si es falso, el asset no participa en raycasting. */
  interactive?: boolean
}

export const ENVIRONMENT_ASSETS: EnvironmentAsset[] = [
  // Background — shipwreck left, tilted and partly buried
  {
    id: 'wreck-main',
    path: '/models/environment/optimized/wreck.glb',
    source: 'atomic-realm',
    licenseId: 'atomic-wreck',
    category: 'wreck',
    scale: 0.18,
    rotation: [Math.PI * 0.03, Math.PI * 0.15, -Math.PI * 0.04],
    position: [-4.2, -2.55, -2.6],
    mobileVisible: true,
  },
  // Background — pirate ship far right, farther back
  {
    id: 'pirate-ship-back',
    path: '/models/environment/optimized/pirate-ship.glb',
    source: 'atomic-realm',
    licenseId: 'atomic-pirate-ship',
    category: 'wreck',
    scale: 0.15,
    rotation: [Math.PI * 0.02, -Math.PI * 0.35, -Math.PI * 0.01],
    position: [4.8, -2.2, -4.2],
    mobileVisible: false,
  },
  // Chest near wreck as a small discoverable accent
  {
    id: 'chest-near-wreck',
    path: '/models/environment/optimized/chest.glb',
    source: 'atomic-realm',
    licenseId: 'atomic-chest',
    category: 'wreck',
    scale: 0.12,
    rotation: [0, 0.7, 0],
    position: [-2.9, -2.58, -1.6],
    mobileVisible: true,
    interactive: false,
  },
  // Midground left — anemones and small coral
  {
    id: 'anemone-01',
    path: '/models/environment/optimized/anemone.glb',
    source: 'atomic-realm',
    licenseId: 'atomic-anemone',
    category: 'anemone',
    scale: 0.22,
    rotation: [0, 0.4, 0],
    position: [-3.0, -2.58, 0.8],
    mobileVisible: true,
  },
  {
    id: 'anemone-02',
    path: '/models/environment/optimized/anemone.glb',
    source: 'atomic-realm',
    licenseId: 'atomic-anemone',
    category: 'anemone',
    scale: 0.18,
    rotation: [0, -0.6, 0],
    position: [-2.5, -2.58, 1.2],
    mobileVisible: false,
  },
  {
    id: 'coral-small-01',
    path: '/models/environment/optimized/coral-small.glb',
    source: 'atomic-realm',
    licenseId: 'atomic-coral',
    category: 'coral',
    scale: 0.2,
    rotation: [0, 0.2, 0],
    position: [-3.4, -2.58, 1.1],
    mobileVisible: true,
  },
  // Midground right — coral group (atomic, until MiniPoly is downloaded)
  {
    id: 'coral-right-01',
    path: '/models/environment/optimized/coral-small.glb',
    source: 'atomic-realm',
    licenseId: 'atomic-coral',
    category: 'coral',
    scale: 0.22,
    rotation: [0, Math.PI * 0.15, 0],
    position: [3.0, -2.58, 0.8],
    mobileVisible: true,
  },
  {
    id: 'coral-small-02',
    path: '/models/environment/optimized/coral-small.glb',
    source: 'atomic-realm',
    licenseId: 'atomic-coral',
    category: 'coral',
    scale: 0.18,
    rotation: [0, -0.3, 0],
    position: [2.5, -2.58, 1.3],
    mobileVisible: true,
  },
  // Foreground — plants partially entering from corners
  {
    id: 'plant-foreground-left',
    path: '/models/environment/optimized/long-plant.glb',
    source: 'atomic-realm',
    licenseId: 'atomic-plant',
    category: 'plant',
    scale: 0.35,
    rotation: [0, 0.2, -0.04],
    position: [-5.6, -2.58, 2.4],
    mobileVisible: true,
  },
  {
    id: 'plant-foreground-right',
    path: '/models/environment/optimized/long-plant.glb',
    source: 'atomic-realm',
    licenseId: 'atomic-plant',
    category: 'plant',
    scale: 0.32,
    rotation: [0, -0.3, 0.04],
    position: [5.3, -2.58, 2.2],
    mobileVisible: false,
  },
  // Background fill plants
  {
    id: 'plant-back-left',
    path: '/models/environment/optimized/long-plant.glb',
    source: 'atomic-realm',
    licenseId: 'atomic-plant',
    category: 'plant',
    scale: 0.28,
    rotation: [0, -0.4, 0.03],
    position: [-5.0, -2.55, -1.0],
    mobileVisible: false,
  },
  // ponytail: MiniPoly reef assets disabled until manually downloaded.
  // Re-enable when reef-01..reef-03 glbs exist in optimized/.
  /*
  {
    id: 'reef-right-main',
    path: '/models/environment/optimized/reef-01.glb',
    source: 'minipoly',
    licenseId: 'minipoly-reef-01',
    category: 'reef',
    scale: 1.8,
    rotation: [0, -Math.PI * 0.25, 0],
    position: [4.6, -2.3, -3.0],
    mobileVisible: true,
  },
  {
    id: 'reef-right-back',
    path: '/models/environment/optimized/reef-02.glb',
    source: 'minipoly',
    licenseId: 'minipoly-reef-02',
    category: 'reef',
    scale: 1.4,
    rotation: [0, Math.PI * 0.4, 0],
    position: [5.2, -2.4, -1.8],
    mobileVisible: false,
  },
  {
    id: 'coral-right-01',
    path: '/models/environment/optimized/reef-03.glb',
    source: 'minipoly',
    licenseId: 'minipoly-reef-03',
    category: 'reef',
    scale: 1.0,
    rotation: [0, Math.PI * 0.15, 0],
    position: [3.4, -2.5, 0.8],
    mobileVisible: true,
  },
  */
]

export const ENVIRONMENT_ASSET_PATHS = ENVIRONMENT_ASSETS.map((a) => a.path)
export const ENVIRONMENT_ASSET_PATHS_ESSENTIAL = [
  '/models/environment/optimized/wreck.glb',
  '/models/environment/optimized/anemone.glb',
]
