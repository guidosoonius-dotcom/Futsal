import type { FieldPlayerDef, KeeperDef, Style, TeamDef } from '../sim/types.ts';

// LET OP: rollen en scores zijn willekeurig verdeeld, zodat er een speelbaar team
// staat. Ze zeggen niets over hoe de echte spelers spelen. Iedereen telt op tot 30.

export const KEEPER: KeeperDef = {
  name: 'Ernst-Jan',
  stats: { reflex: 8, reach: 8, rushing: 7, throwing: 7 },
  look: { skin: '#e3a981', hair: '#2b211c', hairStyle: 'kort', beard: 'kort' },
};

export const SQUAD: FieldPlayerDef[] = [
  {
    name: 'Marius',
    stats: { speed: 5, shot: 5, technique: 9, defending: 5, stamina: 6 },
    look: { skin: '#e6b08c', hair: '#8b7f76', hairStyle: 'kort', beard: 'geen' },
  },
  {
    name: 'Steven',
    stats: { speed: 4, shot: 9, technique: 5, defending: 6, stamina: 6 },
    look: { skin: '#e3a981', hair: '#2a1f1a', hairStyle: 'kort', beard: 'vol' },
  },
  {
    name: 'Sander',
    stats: { speed: 5, shot: 5, technique: 5, defending: 9, stamina: 6 },
    look: { skin: '#e6b08c', hair: '#6b4a33', hairStyle: 'kort', beard: 'vol', beardColor: '#7a5138' },
  },
  {
    name: 'Rachid',
    stats: { speed: 6, shot: 5, technique: 4, defending: 6, stamina: 9 },
    look: { skin: '#c58a63', hair: null, hairStyle: 'kaal', beard: 'stoppel', beardColor: '#6a4a38' },
  },
  {
    name: 'Jonathan',
    stats: { speed: 9, shot: 6, technique: 6, defending: 3, stamina: 6 },
    look: { skin: '#dba077', hair: '#33241c', hairStyle: 'krullen', beard: 'stoppel', beardColor: '#8a6048' },
  },
  {
    name: 'Guido',
    stats: { speed: 6, shot: 6, technique: 6, defending: 6, stamina: 6 },
    look: { skin: '#e6b08c', hair: '#3a2b22', hairStyle: 'kuif', beard: 'geen' },
  },
  {
    name: 'Alex',
    stats: { speed: 6, shot: 6, technique: 8, defending: 4, stamina: 6 },
    look: { skin: '#e3a981', hair: '#2e231d', hairStyle: 'kort', beard: 'geen' },
  },
];

const STYLE: Style = { shoot: 1, pass: 1, dribble: 1, pressLine: 2 };

/** Zet vier gekozen spelers op hun plek: beste verdediger achter, beste schutter voorin. */
export function lineUp(names: string[]): TeamDef {
  const rest = names.map((n) => SQUAD.find((p) => p.name === n)!).filter(Boolean);
  if (rest.length !== 4) throw new Error('Kies precies vier veldspelers');
  const take = (score: (p: FieldPlayerDef) => number) => {
    rest.sort((a, b) => score(b) - score(a));
    return rest.shift()!;
  };
  const back = take((p) => p.stats.defending * 2 - p.stats.shot);
  const front = take((p) => p.stats.shot * 2 - p.stats.defending);
  return {
    id: 'alphia-1',
    name: 'Alphia 1',
    short: 'ALPHIA',
    rating: 6,
    kit: { shirt: '#f26a1b', shorts: '#18181b', socks: '#f4f2ee', keeper: '#1f6fd6' },
    style: STYLE,
    keeper: KEEPER,
    field: [back, rest[0], rest[1], front],
  };
}

export const DEFAULT_FOUR = ['Sander', 'Guido', 'Alex', 'Steven'];
