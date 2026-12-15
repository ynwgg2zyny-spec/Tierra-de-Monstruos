// Territorios: cada uno es un mapa propio con su terreno, fauna, jefe, moneda y peligro.
// Se viaja entre ellos en tren desde la estación (vías que se construyen tras vencer al jefe).
import { G } from './state.js';

export const BIOME_ORDER = ['jungla', 'desierto', 'montanas', 'lagos', 'cuevas'];

export const COINS = {
  jade: { n: 'jade', c: '#4fbf7a' },
  oro: { n: 'oro', c: '#e8c33a' },
  hielo: { n: 'cristal de hielo', short: 'hielo', c: '#9fe3ff' },
  perla: { n: 'perlas', c: '#f3eee0' },
  gema: { n: 'gemas', c: '#d05ad8' },
};
export const coinName = k => COINS[k].short || COINS[k].n;

// Coste de tender la vía desde la estación de un territorio al siguiente
export const RAIL_COST = { madera: 20, piedra: 15, liana: 8 };
export const RAIL_PRICE = 40;
// Cambio de moneda en el mercado: das 10 de otra moneda y recibes 7 de la local
export const EXCHANGE = [10, 7];

export const BIOMES = {
  jungla: {
    n: 'Jungla', art: 'la Jungla', coin: 'jade', boss: 'gorila',
    terrain: 'jungla', river: true,
    veg: { arbol: 620, gigante: 110, banano: 260, helecho: 900, roca: 260, obsidiana: 55, venenosa: 130 },
    spawn: { mono: [6, 6], pantera: [1, 3] }, terr: 'tigre',
    clim: { off: 0, amp: 20 }, hazard: null,
    sky: { fogDay: '#9cc7b4', skyDay: '#7cc4f5', fogNight: '#0d1622', skyNight: '#0d1a3a', fogRain: '#5d6f6a', skyRain: '#56676c' },
    hemiGround: 0x2d4a22, station: { roof: '#c9673a', wood: '#8a5a33' },
    ruins: { stone: '#8e8676', cap: '#5d7d3a' },
    weather: { name: 'lluvia', msg: 'Se acerca una tormenta tropical. Busca refugio o una hoguera.', chance: 0.45 },
    night: 'Cae la noche. Las panteras salen a cazar…',
    welcome: 'Bienvenido a la Jungla. Habla con el mercader de la estación o empieza a recolectar.',
    shop: [],
  },
  desierto: {
    n: 'Desierto', art: 'el Desierto', coin: 'oro', boss: 'momia',
    terrain: 'desierto', river: false, oases: 5,
    veg: { palmera: 230, cactus: 200, matorral: 420, roca: 300, obsidiana: 60, venenosa: 70 },
    spawn: { chacal: [3, 5], serpiente: [2, 2], forajido: [2, 1] }, terr: 'escorpion',
    clim: { off: 12, amp: 32 }, hazard: 'calor',
    sky: { fogDay: '#e8cf9a', skyDay: '#86c8f0', fogNight: '#17142a', skyNight: '#141a3a', fogRain: '#c79a5e', skyRain: '#b08a5a' },
    hemiGround: 0x8a6a3a, station: { roof: '#d9a441', wood: '#a0703f' },
    ruins: { stone: '#d6b57a', cap: '#b8925a' },
    weather: { name: 'tormenta de arena', msg: '¡Tormenta de arena! Apenas se ve nada. Refúgiate en el campamento.', chance: 0.35, sand: true },
    night: 'Cae la noche en el desierto: hace frío y los chacales cazan en manada.',
    welcome: 'Llegas al Desierto. De día el calor es terrible: busca los oasis, lleva agua y fabrica un turbante.',
    shop: [{ id: 'turbante', n: 'Turbante', d: 'Te protege del calor del desierto.', price: 12, item: 'turbante' }, { id: 'escopeta', n: 'Escopeta', d: 'Mucho daño de cerca y empuja a las fieras. Usa cartuchos.', price: 35, weapon: 'escopeta' }, { id: 'cartuchos', n: 'Cartuchos ×6', d: 'Para la escopeta.', price: 7, give: { cartuchos: 6 } }],
  },
  montanas: {
    n: 'Montañas', art: 'las Montañas', coin: 'hielo', boss: 'yeti',
    terrain: 'montanas', river: true,
    veg: { pino: 560, roca: 360, bayas: 180, hierbaAlta: 600, obsidiana: 80, venenosa: 70 },
    spawn: { cabra: [4, 2], lobo: [2, 5], forajido: [1, 1] }, terr: 'oso',
    clim: { off: -24, amp: 14 }, hazard: 'frio',
    sky: { fogDay: '#cfdde6', skyDay: '#9cc9ec', fogNight: '#101824', skyNight: '#0c1630', fogRain: '#dfe6ea', skyRain: '#b8c4cc' },
    hemiGround: 0x6a7a80, station: { roof: '#6d8fb0', wood: '#6b4a2e' },
    ruins: { stone: '#bfe1f0', cap: '#ffffff' },
    weather: { name: 'nevada', msg: 'Empieza a nevar. El frío aprieta: acércate a una hoguera o abrígate.', chance: 0.45, snow: true },
    night: 'Cae la noche en las montañas. Los lobos aúllan…',
    welcome: 'Llegas a las Montañas. El frío te irá helando: haz hogueras y fabrica un abrigo de pieles.',
    shop: [{ id: 'abrigo', n: 'Abrigo de pieles', d: 'Te protege del frío de la montaña.', price: 14, item: 'abrigo' }, { id: 'rifle', n: 'Rifle', d: 'Gran alcance y mucho daño. Lento de recargar. Usa balas.', price: 40, weapon: 'rifle' }, { id: 'dinamita', n: 'Dinamita ×2', d: 'Explota en área y rompe rocas.', price: 12, give: { dinamita: 2 } }, { id: 'cartuchos', n: 'Cartuchos ×6', d: 'Para la escopeta.', price: 7, give: { cartuchos: 6 } }],
  },
  lagos: {
    n: 'Lagos', art: 'los Lagos', coin: 'perla', boss: 'lago',
    terrain: 'lagos', river: true,
    veg: { sauce: 300, arbol: 220, juncos: 600, bayas: 160, roca: 200, obsidiana: 45, venenosa: 160 },
    spawn: { nutria: [4, 3], rana: [3, 5], forajido: [1, 2] }, terr: 'caiman',
    clim: { off: -2, amp: 18 }, hazard: 'agua',
    sky: { fogDay: '#a9cfc8', skyDay: '#8ccdf0', fogNight: '#0c1820', skyNight: '#0d1a3a', fogRain: '#6b7f80', skyRain: '#5f7378' },
    hemiGround: 0x2d5a4a, station: { roof: '#3f8a8a', wood: '#7a5a3a' },
    ruins: { stone: '#5a4a3a', cap: '#4f7a3a' },
    weather: { name: 'lluvia', msg: 'Llueve sobre los lagos. Busca refugio o una hoguera.', chance: 0.5 },
    night: 'Cae la noche. Las ranas venenosas salen del agua…',
    welcome: 'Llegas a los Lagos. Nadar en aguas profundas agota tu energía: si se acaba, te ahogas. Un flotador ayuda.',
    shop: [{ id: 'flotador', n: 'Flotador', d: 'Nadas sin cansarte en aguas profundas.', price: 12, item: 'flotador' }, { id: 'cartuchos', n: 'Cartuchos ×6', d: 'Para la escopeta.', price: 7, give: { cartuchos: 6 } }, { id: 'dinamita', n: 'Dinamita ×2', d: 'Explota en área y rompe rocas.', price: 12, give: { dinamita: 2 } }],
  },
  cuevas: {
    n: 'Cuevas', art: 'las Cuevas', coin: 'gema', boss: 'murcielago',
    terrain: 'cuevas', river: true, dark: true,
    veg: { setaGigante: 240, estalagmita: 320, hongo: 220, musgo: 600, cristal: 120, roca: 160, venenosa: 90 },
    spawn: { murcielago: [4, 5], arana: [2, 3] }, terr: 'escarabajo',
    clim: { off: -8, amp: 0 }, hazard: 'oscuridad',
    sky: { fogDay: '#120f1a', skyDay: '#0b0912', fogNight: '#0a0810', skyNight: '#07060c', fogRain: '#120f1a', skyRain: '#0b0912' },
    hemiGround: 0x241a30, station: { roof: '#6a4a8a', wood: '#5a4030' },
    ruins: { stone: '#4a3a5a', cap: '#b070ff' },
    weather: null,
    night: null,
    welcome: 'Entras en las Cuevas. Está todo oscuro: lleva siempre una antorcha. Las arañas acechan en las sombras.',
    shop: [{ id: 'dinamita', n: 'Dinamita ×2', d: 'Explota en área y rompe rocas (y cristales).', price: 12, give: { dinamita: 2 } }, { id: 'cartuchos', n: 'Cartuchos ×6', d: 'Para la escopeta.', price: 7, give: { cartuchos: 6 } }],
  },
};

export const biome = () => BIOMES[G.biome || 'jungla'];
export const biomeIndex = id => BIOME_ORDER.indexOf(id);
// Territorios a los que se puede viajar: la Jungla y los que ya tienen vía construida desde el anterior
export function reachable() {
  const out = ['jungla'];
  for (let i = 1; i < BIOME_ORDER.length; i++) { if (G.rails && G.rails[BIOME_ORDER[i - 1]]) out.push(BIOME_ORDER[i]); else break; }
  return out;
}
export const nextBiome = id => BIOME_ORDER[biomeIndex(id) + 1] || null;

/* ---------------- Jefes ---------------- */
// moves: movimiento → fase mínima en la que lo usa
export const BOSSES = {
  gorila: {
    n: 'Gorila gigante', title: 'Guardián de la Jungla', hp: 900, scale: 2.5, r: 2.0, h: 5, spd: 4.2,
    moves: { swipe: 1, slam: 1, charge: 1, rock: 2, summon: 2, jump: 3, frenzy: 3 }, summon: 'monoFurioso', summonCry: '¡UUH-UUH!',
    proj: '#8e8676', rainColor: '#8e8676', trophy: 'colmillo', destroysTrees: true, slamWave: true,
    wake: '¡El Gorila gigante despierta! Rueda para esquivar sus golpes.',
    p2: 'Fase 2: ¡el Gorila lanza rocas y llama a la manada!', p3: 'Fase 3: ¡FURIA! El Gorila destroza la jungla a su alrededor.',
    summonMsg: '¡Monos furiosos acuden en ayuda del Gorila!', home: 'El Gorila vuelve a sus ruinas y recupera fuerzas.',
  },
  momia: {
    n: 'Momia gigante', title: 'Guardiana del Desierto', hp: 1000, scale: 2.4, r: 1.8, h: 5.5, spd: 3.6,
    moves: { swipe: 1, slam: 1, charge: 1, rock: 1, rain: 2, summon: 2, frenzy: 3 }, summon: 'chacal', summonCry: '¡Levantaos!',
    proj: '#c9a24a', rainColor: '#e8cf9a', rainName: 'Pinchos de arena', trophy: 'vendaMomia', slamWave: true,
    wake: '¡La Momia gigante sale de su sarcófago! Cuidado con su maldición de arena.',
    p2: 'Fase 2: ¡la Momia hace brotar pinchos de arena y llama a los chacales!', p3: 'Fase 3: ¡la Momia enloquece y golpea sin parar!',
    summonMsg: '¡Una manada de chacales acude a la llamada de la Momia!', home: 'La Momia vuelve a su templo y recupera fuerzas.',
  },
  yeti: {
    n: 'Yeti', title: 'Guardián de las Montañas', hp: 1150, scale: 2.7, r: 2.1, h: 5.5, spd: 4.6,
    moves: { swipe: 1, slam: 1, charge: 1, rock: 2, summon: 2, jump: 2, frenzy: 3 }, summon: 'lobo', summonCry: '¡AUUUU!',
    proj: '#e8f6ff', rainColor: '#ffffff', trophy: 'pielYeti', slamWave: true,
    wake: '¡El Yeti ruge desde el círculo de hielo! Salta sus ondas y rueda sus cargas.',
    p2: 'Fase 2: ¡el Yeti lanza bolas de hielo, salta sobre ti y llama a los lobos!', p3: 'Fase 3: ¡FURIA HELADA! El Yeti golpea sin descanso.',
    summonMsg: '¡Los lobos acuden al aullido del Yeti!', home: 'El Yeti vuelve a su guarida y recupera fuerzas.',
  },
  lago: {
    n: 'Monstruo del Lago', title: 'Guardián de los Lagos', hp: 1100, scale: 2.4, r: 2.6, h: 7, spd: 0, still: true, reach: 7.5,
    moves: { swipe: 1, rock: 1, charge: 1, rain: 2, summon: 2, screech: 3 }, summon: 'rana', summonCry: '¡GLUB GLUB!',
    proj: '#4fb8d0', rainColor: '#6fd0e0', rainName: 'Tentáculos', trophy: 'escama', slamWave: false,
    wake: '¡El Monstruo del Lago emerge del agua! Cuando se lance a la orilla quedará aturdido: ¡ataca entonces!',
    p2: 'Fase 2: ¡tentáculos salen del suelo y las ranas venenosas le ayudan!', p3: 'Fase 3: ¡el Monstruo ruge y lanza ondas desde el agua!',
    summonMsg: '¡Ranas venenosas saltan del lago!', home: 'El Monstruo se sumerge y recupera fuerzas.',
  },
  murcielago: {
    n: 'Murciélago gigante', title: 'Guardián de las Cuevas', hp: 1200, scale: 2.3, r: 1.8, h: 5, spd: 5.0, fly: 2.6,
    moves: { swipe: 1, charge: 1, screech: 1, jump: 2, rain: 2, summon: 2, frenzy: 3 }, summon: 'murcielago', summonCry: '¡IIIIIIH!',
    proj: '#8a5ad0', rainColor: '#7a6a8a', rainName: 'Estalactitas', trophy: 'ala', slamWave: false,
    wake: '¡El Murciélago gigante despliega sus alas! Su chillido hace ondas: ¡sáltalas!',
    p2: 'Fase 2: ¡caen estalactitas del techo y llegan sus crías!', p3: 'Fase 3: ¡FURIA! El Murciélago ataca sin descanso.',
    summonMsg: '¡Una nube de murciélagos acude al chillido!', home: 'El Murciélago vuelve a su nido y recupera fuerzas.',
  },
};
