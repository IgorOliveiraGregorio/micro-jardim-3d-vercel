/**
 * Catálogo de espécies de flora do jardim.
 */
export const FLORA_SPECIES = Object.freeze([
  {
    id: 'sequoia-jardim',
    name: 'Sequóia do Jardim',
    category: 'tree',
    trunkColor: 0x6b3f28,
    canopyColor: 0x1f5c34,
    trunkRadius: 4.5,
    height: 76,
    canopyLayers: 4,
    swayStrength: 0.08,
    modelUrl: null
  },
  {
    id: 'carvalho-anciao',
    name: 'Carvalho Ancião',
    category: 'tree',
    trunkColor: 0x523a28,
    canopyColor: 0x2f6f31,
    trunkRadius: 5.0,
    height: 62,
    canopyLayers: 3,
    swayStrength: 0.06,
    modelUrl: null
  },
  {
    id: 'cerejeira-aurora',
    name: 'Cerejeira Aurora',
    category: 'tree',
    trunkColor: 0x4f332c,
    canopyColor: 0xf472b6,
    trunkRadius: 3.7,
    height: 54,
    canopyLayers: 3,
    swayStrength: 0.12,
    modelUrl: null
  },
  {
    id: 'samambaia-gigante',
    name: 'Samambaia Gigante',
    category: 'bush',
    primaryColor: 0x2d7a46,
    secondaryColor: 0x4ade80,
    scaleRange: [2.2, 4.0],
    instanceCount: 38,
    swayStrength: 0.18,
    modelUrl: null
  },
  {
    id: 'trevo-telhado',
    name: 'Trevo-Telhado',
    category: 'canopyLeaf',
    primaryColor: 0x3b8c47,
    secondaryColor: 0x166534,
    scaleRange: [3.2, 5.2],
    instanceCount: 24,
    swayStrength: 0.1,
    modelUrl: null
  },
  {
    id: 'girassol-solar',
    name: 'Girassol Solar',
    category: 'flower',
    stemColor: 0x2e7d32,
    petalColor: 0xfacc15,
    centerColor: 0x451a03,
    scaleRange: [1.4, 2.3],
    instanceCount: 28,
    swayStrength: 0.16,
    modelUrl: null
  },
  {
    id: 'campanula-violeta',
    name: 'Campânula Violeta',
    category: 'flower',
    stemColor: 0x15803d,
    petalColor: 0xa855f7,
    centerColor: 0xfef08a,
    scaleRange: [1.0, 1.8],
    instanceCount: 42,
    swayStrength: 0.22,
    modelUrl: null
  },
  {
    id: 'dente-de-leao',
    name: 'Dente-de-Leão Etéreo',
    category: 'flower',
    stemColor: 0x4d7c0f,
    petalColor: 0xf8fafc,
    centerColor: 0xe2e8f0,
    scaleRange: [1.2, 2.1],
    instanceCount: 34,
    swayStrength: 0.28,
    modelUrl: null
  },
  {
    id: 'amanita-rubi',
    name: 'Amanita Rubi',
    category: 'mushroom',
    stemColor: 0xfef3c7,
    capColor: 0xdc2626,
    spotColor: 0xffffff,
    scaleRange: [1.4, 2.8],
    instanceCount: 30,
    swayStrength: 0.04,
    modelUrl: null
  },
  {
    id: 'cogumelo-luminescente',
    name: 'Cogumelo Luminescente',
    category: 'mushroom',
    stemColor: 0xdbeafe,
    capColor: 0x38bdf8,
    emissiveColor: 0x0ea5e9,
    scaleRange: [1.1, 2.4],
    instanceCount: 36,
    swayStrength: 0.06,
    modelUrl: null
  },
  {
    id: 'grama-floresta',
    name: 'Lâmina de Grama Gigante',
    category: 'grass',
    primaryColor: 0x3f8f3f,
    tipColor: 0x84cc16,
    instanceCount: 2600,
    swayStrength: 0.35,
    modelUrl: null
  }
]);
