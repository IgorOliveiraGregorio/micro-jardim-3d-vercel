/**
 * Definição declarativa dos NPCs do jardim.
 */
export const NPCS = Object.freeze([
  {
    id: 'npc-dalia',
    name: 'Dália, a Flor Sensível',
    archetype: 'flower',
    position: { x: 8, z: -2 },
    radius: 2.0,
    behavior: 'bloom-on-approach',
    colors: {
      stem: 0x22c55e,
      petals: 0xf43f5e,
      center: 0xfde047
    },
    modelUrl: null,
    dialogue: {
      greeting: 'Oh! Passinhos leves nas minhas raízes... Você trouxe o aroma do sol da Alameda?',
      questHint: 'Se coletar 3 Grãos de Pólen Dourado, posso despertar o perfume da clareira!',
      thanks: 'Que pólen radiante! Minhas pétalas nunca brilharam tanto.'
    },
    relatedTaskId: 'task-polen-dalia'
  },
  {
    id: 'npc-tito',
    name: 'Tito, a Formiga Carregadora',
    archetype: 'ant',
    position: { x: -7, z: 4 },
    radius: 1.5,
    behavior: 'patrol-carry',
    patrolRadius: 3.2,
    colors: {
      body: 0x7c2d12,
      accent: 0xb45309,
      cargo: 0xfef3c7
    },
    modelUrl: null,
    dialogue: {
      greeting: 'Sem tempo a perder! A colônia precisa estocar sementes antes da próxima chuva de orvalho.',
      questHint: 'Traga 2 Sementes Doces da Floresta de Grama Alta e entregue aqui comigo.',
      thanks: 'Entrega registrada! Você carrega como uma formiga de elite.'
    },
    relatedTaskId: 'task-entrega-tito'
  },
  {
    id: 'npc-bento',
    name: 'Bento, o Besouro Guardião',
    archetype: 'beetle',
    position: { x: 25, z: -18 },
    radius: 1.8,
    behavior: 'guard-bob',
    colors: {
      shell: 0x1e3a8a,
      shine: 0x60a5fa,
      legs: 0x111827
    },
    modelUrl: null,
    dialogue: {
      greeting: 'Bem-vindo aos pés da Montanha de Quartzo, pequeno viajante.',
      questHint: 'Os verdadeiros exploradores conhecem os quatro cantos do jardim. Visite cada região!',
      thanks: 'Impressionante! Você conhece este jardim melhor do que os pássaros lá em cima.'
    },
    relatedTaskId: 'task-explorar-jardim'
  },
  {
    id: 'npc-lina',
    name: 'Lina, a Joaninha Mensageira',
    archetype: 'ladybug',
    position: { x: 2, z: 14 },
    radius: 1.4,
    behavior: 'hover-flutter',
    colors: {
      shell: 0xef4444,
      spots: 0x111827,
      head: 0x1f2937
    },
    modelUrl: null,
    dialogue: {
      greeting: 'Oi, oi! Estou coordenando o coro de esporos luminosos com todo mundo no jardim!',
      questHint: 'Esta missão é em grupo: ativem 3 Esporos Luminosos espalhados perto da clareira!',
      thanks: 'Conseguimos juntos! O jardim inteiro vibrou com a luz dos esporos.'
    },
    relatedTaskId: 'task-desafio-esporos'
  },
  {
    id: 'npc-nino',
    name: 'Nino, a Lagarta Filósofa',
    archetype: 'caterpillar',
    position: { x: -19, z: 28 },
    radius: 1.6,
    behavior: 'wiggle-rest',
    colors: {
      body: 0x84cc16,
      stripes: 0x365314,
      antennae: 0xfacc15
    },
    modelUrl: null,
    dialogue: {
      greeting: 'De baixo de um cogumelo, até uma gota de água parece um oceano...',
      questHint: 'Colete 2 Gotas de Orvalho Puro aqui no Vale dos Cogumelos e traga para meu chá.',
      thanks: 'Ah, frescor puro. Nada como orvalho colhido na sombra.'
    },
    relatedTaskId: 'task-orvalho-nino'
  }
]);
