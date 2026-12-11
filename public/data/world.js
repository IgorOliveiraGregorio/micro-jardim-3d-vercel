/**
 * Configurações espaciais do jardim em escala de inseto.
 * Compartilhado entre cliente (renderização) e servidor (validação autoritativa).
 */
export const WORLD_CONFIG = Object.freeze({
  radius: 85,
  spawnPoint: { x: 0, z: 6 },
  defaultRoomId: 'jardim-principal',
  interactRadius: 4.5,
  collectRespawnMs: 15000
});

/**
 * Altura determinística do terreno para manter cliente e servidor sincronizados.
 */
export function getTerrainHeight(x, z) {
  const waveA = Math.sin(x * 0.045) * Math.cos(z * 0.045) * 1.4;
  const waveB = Math.sin((x + z) * 0.09) * 0.45;
  const centerFlatness = Math.min(1, Math.hypot(x, z) / 14);
  return (waveA + waveB) * centerFlatness;
}

export const WORLD_REGIONS = Object.freeze([
  {
    id: 'clareira-central',
    name: 'Clareira das Raízes',
    x: 0,
    z: 0,
    radius: 14,
    description: 'Ponto de encontro cercado por folhas-telhado e luz filtrada.'
  },
  {
    id: 'bosque-grama',
    name: 'Floresta de Grama Alta',
    x: -28,
    z: -18,
    radius: 16,
    description: 'Lâminas verdes que se erguem como arranha-céus ao vento.'
  },
  {
    id: 'montanha-quartzo',
    name: 'Montanha de Quartzo',
    x: 34,
    z: -24,
    radius: 15,
    description: 'Seixos colossais empilhados como picos rochosos.'
  },
  {
    id: 'vale-cogumelos',
    name: 'Vale dos Cogumelos Luminosos',
    x: -24,
    z: 32,
    radius: 16,
    description: 'Chapéus gigantes de fungos que formam catedrais úmidas.'
  },
  {
    id: 'jardim-girassois',
    name: 'Alameda dos Girassóis',
    x: 30,
    z: 28,
    radius: 16,
    description: 'Caules titânicos que sustentam sóis dourados no céu.'
  }
]);

export const STATIC_OBSTACLES = Object.freeze([
  { id: 'tree-sequoia-1', kind: 'tree', speciesId: 'sequoia-jardim', x: -18, z: -28, radius: 4.8, scale: 1.15 },
  { id: 'tree-carvalho-1', kind: 'tree', speciesId: 'carvalho-anciao', x: 24, z: -36, radius: 5.2, scale: 1.05 },
  { id: 'tree-cerejeira-1', kind: 'tree', speciesId: 'cerejeira-aurora', x: -38, z: 12, radius: 3.9, scale: 1.0 },
  { id: 'tree-carvalho-2', kind: 'tree', speciesId: 'carvalho-anciao', x: 42, z: 10, radius: 4.6, scale: 0.95 },
  { id: 'tree-sequoia-2', kind: 'tree', speciesId: 'sequoia-jardim', x: 6, z: 46, radius: 5.0, scale: 1.2 },
  { id: 'tree-cerejeira-2', kind: 'tree', speciesId: 'cerejeira-aurora', x: -46, z: -38, radius: 4.1, scale: 1.1 },

  { id: 'rock-peak-1', kind: 'rock', x: 34, z: -24, radius: 6.5, height: 11.5, color: 0x8b8c89 },
  { id: 'rock-peak-2', kind: 'rock', x: 42, z: -18, radius: 4.2, height: 7.2, color: 0x7a7d78 },
  { id: 'rock-moss-1', kind: 'rock', x: -14, z: 22, radius: 3.6, height: 5.5, color: 0x6f7a6d },
  { id: 'rock-creek-1', kind: 'rock', x: 16, z: 20, radius: 3.0, height: 4.2, color: 0x8d887f }
]);

export const WORLD_COLLECTIBLES = Object.freeze([
  { id: 'polen-1', type: 'polen-dourado', label: 'Grão de Pólen Dourado', x: 12, z: 8, color: 0xfacc15 },
  { id: 'polen-2', type: 'polen-dourado', label: 'Grão de Pólen Dourado', x: 26, z: 22, color: 0xfacc15 },
  { id: 'polen-3', type: 'polen-dourado', label: 'Grão de Pólen Dourado', x: 33, z: 32, color: 0xfacc15 },
  { id: 'polen-4', type: 'polen-dourado', label: 'Grão de Pólen Dourado', x: 20, z: 35, color: 0xfacc15 },

  { id: 'orvalho-1', type: 'gota-orvalho', label: 'Gota de Orvalho Puro', x: -18, z: 26, color: 0x38bdf8 },
  { id: 'orvalho-2', type: 'gota-orvalho', label: 'Gota de Orvalho Puro', x: -27, z: 34, color: 0x38bdf8 },
  { id: 'orvalho-3', type: 'gota-orvalho', label: 'Gota de Orvalho Puro', x: -32, z: 22, color: 0x38bdf8 },

  { id: 'semente-1', type: 'semente-doce', label: 'Semente Doce', x: -22, z: -12, color: 0xd97706 },
  { id: 'semente-2', type: 'semente-doce', label: 'Semente Doce', x: -31, z: -21, color: 0xd97706 },
  { id: 'semente-3', type: 'semente-doce', label: 'Semente Doce', x: -12, z: -16, color: 0xd97706 },

  { id: 'esporo-1', type: 'esporo-luminoso', label: 'Esporo Luminoso Norte', x: -8, z: -8, color: 0xc084fc },
  { id: 'esporo-2', type: 'esporo-luminoso', label: 'Esporo Luminoso Leste', x: 18, z: -10, color: 0xc084fc },
  { id: 'esporo-3', type: 'esporo-luminoso', label: 'Esporo Luminoso Sul', x: 4, z: 18, color: 0xc084fc }
]);
