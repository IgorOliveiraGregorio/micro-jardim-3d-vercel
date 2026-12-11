/**
 * Definição declarativa de missões (solo e cooperativas em grupo).
 */
export const TASKS = Object.freeze([
  {
    id: 'task-polen-dalia',
    title: 'Perfume da Clareira',
    description: 'Colete 3 Grãos de Pólen Dourado para despertar Dália.',
    type: 'collect',
    scope: 'solo',
    itemType: 'polen-dourado',
    targetCount: 3,
    giverNpcId: 'npc-dalia',
    rewardPoints: 100
  },
  {
    id: 'task-entrega-tito',
    title: 'Encomenda da Colônia',
    description: 'Colete 2 Sementes Doces na Floresta de Grama e entregue para Tito.',
    type: 'deliver',
    scope: 'solo',
    itemType: 'semente-doce',
    targetCount: 2,
    targetNpcId: 'npc-tito',
    rewardPoints: 150
  },
  {
    id: 'task-orvalho-nino',
    title: 'Chá de Orvalho',
    description: 'Colete 2 Gotas de Orvalho no Vale dos Cogumelos e entregue a Nino.',
    type: 'deliver',
    scope: 'solo',
    itemType: 'gota-orvalho',
    targetCount: 2,
    targetNpcId: 'npc-nino',
    rewardPoints: 140
  },
  {
    id: 'task-explorar-jardim',
    title: 'Cartografia de Inseto',
    description: 'Explore as 4 grandes regiões ao redor da clareira.',
    type: 'explore',
    scope: 'solo',
    targetRegions: [
      'bosque-grama',
      'montanha-quartzo',
      'vale-cogumelos',
      'jardim-girassois'
    ],
    giverNpcId: 'npc-bento',
    rewardPoints: 200
  },
  {
    id: 'task-desafio-esporos',
    title: 'Coro dos Esporos (Grupo)',
    description: 'Em grupo ou solo, ative 3 Esporos Luminosos ao redor da clareira.',
    type: 'challenge',
    scope: 'group',
    itemType: 'esporo-luminoso',
    targetCount: 3,
    giverNpcId: 'npc-lina',
    rewardPoints: 250
  }
]);
