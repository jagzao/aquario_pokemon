export type EnvironmentAsset = {
  id: string;
  path: string;
  source: "atomic-realm" | "minipoly";
  licenseId: string;
  category: "wreck" | "coral" | "plant" | "anemone" | "reef" | "rock";
  scale: number;
  rotation: [number, number, number];
  position: [number, number, number];
  /** Si es falso, este asset no se renderiza en móvil. */
  mobileVisible: boolean;
  /** Si es falso, el asset no participa en raycasting. */
  interactive?: boolean;
  /**
   * Radio de exclusión XZ (cilindro) para colisión de Pokémon (ver
   * pushOutOfDecor en useRandomSwimming.ts). Solo en props grandes/altos donde
   * el clipping se nota; coral chico/anémona/plantas lo omiten a propósito.
   * Calibrado contra el AABB mundial real del asset ya posicionado
   * (wreck: 4.63×5.71 XZ, chest: 0.5×0.48).
   */
  collisionRadius?: number;
};

export const ENVIRONMENT_ASSETS: EnvironmentAsset[] = [
  // Single discreet wreck — NW side, fuera del corredor del domo/túnel (todo
  // el AABB a >=4.25u del eje de la curva; antes tocaba el corredor cerca del
  // arranque y forzaba el slide-de-intersección de pushOutOfDecor).
  {
    id: "wreck-main",
    path: "/models/environment/optimized/wreck.glb",
    source: "atomic-realm",
    licenseId: "atomic-wreck",
    category: "wreck",
    scale: 0.18,
    rotation: [Math.PI * 0.03, Math.PI * 0.15, -Math.PI * 0.04],
    position: [-4.2, -2.55, 1.8],
    mobileVisible: true,
    collisionRadius: 2.9,
  },
  // Small chest near wreck as discoverable accent
  {
    id: "chest-near-wreck",
    path: "/models/environment/optimized/chest.glb",
    source: "atomic-realm",
    licenseId: "atomic-chest",
    category: "wreck",
    scale: 0.12,
    rotation: [0, 0.7, 0],
    position: [-2.9, -2.58, 2.8],
    mobileVisible: true,
    interactive: false,
    collisionRadius: 0.5,
  },
  // Remate del arranque del túnel (mismo criterio que el del final): el wreck
  // cubría este extremo desde el SW; al moverlo fuera del corredor del domo
  // (posición NW), el arranque quedó sin remate — tunnel-end-decor.spec lo
  // bloquea. Planta alta + anémona al SW de la curva, fuera del corredor.
  {
    id: "plant-start-left-tall",
    path: "/models/environment/optimized/long-plant.glb",
    source: "atomic-realm",
    licenseId: "atomic-plant",
    category: "plant",
    scale: 0.48,
    rotation: [0, 0.6, -0.03],
    position: [-6.3, -2.58, -0.9],
    mobileVisible: true,
  },
  {
    id: "anemone-start-floor",
    path: "/models/environment/optimized/anemone.glb",
    source: "atomic-realm",
    licenseId: "atomic-anemone",
    category: "anemone",
    scale: 0.26,
    rotation: [0, 0.9, 0],
    position: [-6.4, -2.58, -2.1],
    mobileVisible: false,
  },
  // Midground left — anemone + small coral cluster
  {
    id: "anemone-01",
    path: "/models/environment/optimized/anemone.glb",
    source: "atomic-realm",
    licenseId: "atomic-anemone",
    category: "anemone",
    scale: 0.22,
    rotation: [0, 0.4, 0],
    position: [-3.0, -2.58, 0.8],
    mobileVisible: true,
  },
  {
    id: "coral-small-01",
    path: "/models/environment/optimized/coral-small.glb",
    source: "atomic-realm",
    licenseId: "atomic-coral",
    category: "coral",
    scale: 0.2,
    rotation: [0, 0.2, 0],
    position: [-3.4, -2.58, 1.1],
    mobileVisible: false,
  },
  // Midground right — small coral group
  {
    id: "coral-right-01",
    path: "/models/environment/optimized/coral-small.glb",
    source: "atomic-realm",
    licenseId: "atomic-coral",
    category: "coral",
    scale: 0.22,
    rotation: [0, Math.PI * 0.15, 0],
    position: [3.0, -2.58, 0.8],
    mobileVisible: true,
  },
  {
    id: "coral-small-02",
    path: "/models/environment/optimized/coral-small.glb",
    source: "atomic-realm",
    licenseId: "atomic-coral",
    category: "coral",
    scale: 0.18,
    rotation: [0, -0.3, 0],
    position: [2.5, -2.58, 1.3],
    mobileVisible: false,
  },
  // Foreground plants — framing corners only, not blocking center
  {
    id: "plant-foreground-left",
    path: "/models/environment/optimized/long-plant.glb",
    source: "atomic-realm",
    licenseId: "atomic-plant",
    category: "plant",
    scale: 0.32,
    rotation: [0, 0.2, -0.04],
    // Fuera del corredor del túnel (la curva arranca en x -6.3, z 0.8).
    position: [-6.4, -2.58, 3.4],
    mobileVisible: true,
  },
  {
    id: "plant-foreground-right",
    path: "/models/environment/optimized/long-plant.glb",
    source: "atomic-realm",
    licenseId: "atomic-plant",
    category: "plant",
    scale: 0.3,
    rotation: [0, -0.3, 0.04],
    position: [5.3, -2.58, 2.2],
    mobileVisible: false,
  },
  // Remate del extremo final del túnel (ítem 3 de
  // aquarium-collision-naturalness.md): el diagnóstico (grilla t×dirección)
  // mostró "front"/"up" casi negros en t≈TOUR_T_MAX — nada llenaba la columna
  // de agua media/alta junto al final de la curva. Plantas altas reutilizan
  // el GLB ya cacheado; EnvironmentAssetModel las empuja fuera del corredor
  // del túnel igual que al resto.
  {
    id: "plant-end-right-tall",
    path: "/models/environment/optimized/long-plant.glb",
    source: "atomic-realm",
    licenseId: "atomic-plant",
    category: "plant",
    scale: 0.52,
    rotation: [0, -0.5, 0.03],
    position: [5.3, -2.58, 1.3],
    mobileVisible: true,
  },
  {
    id: "plant-end-left-tall",
    path: "/models/environment/optimized/long-plant.glb",
    source: "atomic-realm",
    licenseId: "atomic-plant",
    category: "plant",
    scale: 0.44,
    rotation: [0, 0.4, -0.03],
    position: [5.5, -2.58, 0.2],
    mobileVisible: false,
  },
  {
    id: "anemone-end-floor",
    path: "/models/environment/optimized/anemone.glb",
    source: "atomic-realm",
    licenseId: "atomic-anemone",
    category: "anemone",
    scale: 0.26,
    rotation: [0, -0.6, 0],
    position: [6.2, -2.58, -0.6],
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
    collisionRadius: 2.2,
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
    collisionRadius: 1.6,
  },
  {
    // Ojo: este id era 'coral-right-01' duplicado del asset activo de arriba —
    // renombrado a 'reef-right-03' (rompía cualquier lookup por id).
    id: 'reef-right-03',
    path: '/models/environment/optimized/reef-03.glb',
    source: 'minipoly',
    licenseId: 'minipoly-reef-03',
    category: 'reef',
    scale: 1.0,
    rotation: [0, Math.PI * 0.15, 0],
    position: [3.4, -2.5, 0.8],
    mobileVisible: true,
    collisionRadius: 1.0,
  },
  */
];

export const ENVIRONMENT_ASSET_PATHS = ENVIRONMENT_ASSETS.map((a) => a.path);
export const ENVIRONMENT_ASSET_PATHS_ESSENTIAL = [
  "/models/environment/optimized/wreck.glb",
  "/models/environment/optimized/anemone.glb",
];
