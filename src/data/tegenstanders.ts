import type { FieldPlayerDef, FieldStats, Look, Style, TeamDef } from '../sim/types.ts';
import { Rng, clamp } from '../sim/util.ts';

export interface OpponentInfo {
  id: string;
  name: string;
  short: string;
  /** Echte punten na 11 wedstrijden, 5e klasse 02. */
  points: number;
  place: number;
  kit: TeamDef['kit'];
  style: Style;
  note: string;
}

/** Fase 0 heeft drie niveaus; de rest van de poule volgt in fase 2. */
export const OPPONENTS: OpponentInfo[] = [
  {
    id: 'asw-8',
    name: 'ASW 8',
    short: 'ASW 8',
    points: 6,
    place: 11,
    kit: { shirt: '#f5c518', shorts: '#1b1b1b', socks: '#f5c518', keeper: '#5b6470' },
    style: { shoot: 1.35, pass: 0.9, dribble: 1, pressLine: -5 },
    note: 'Schiet graag van ver',
  },
  {
    id: 'rkdeo-4',
    name: 'RKDEO 4',
    short: 'RKDEO',
    points: 19,
    place: 5,
    // Wit shirt: rood lijkt op een klein scherm te veel op oranje.
    kit: { shirt: '#f4f4f4', shorts: '#c4282d', socks: '#c4282d', keeper: '#3c3f45' },
    style: { shoot: 1, pass: 1, dribble: 1.2, pressLine: -2 },
    note: 'Loert op de counter',
  },
  {
    id: 'arc-2',
    name: 'ARC 2',
    short: 'ARC 2',
    points: 33,
    place: 1,
    kit: { shirt: '#1d1b22', shorts: '#1d1b22', socks: '#c4282d', keeper: '#4f8f5b' },
    style: { shoot: 1, pass: 1.1, dribble: 1.05, pressLine: 8 },
    note: 'Nog zonder puntverlies',
  },
];

/** Sterkte uit de echte stand, zie hoofdstuk 6 van het game design document. */
export const ratingFromPoints = (points: number) => 4.5 + (3.5 * (points - 6)) / 27;

const SKINS = ['#f0c4a2', '#e6b08c', '#d99f76', '#b87a52', '#8a5636', '#5f3a26'];
const HAIRS = ['#1f1814', '#3a2b22', '#6b4a33', '#b98d4f', '#8b7f76'];

/** Verzonnen spelers: nooit een echt persoon. */
export function buildOpponent(info: OpponentInfo, seed = 1): TeamDef {
  const rng = new Rng(seed * 7919 + info.points * 104729 + info.place);
  const rating = ratingFromPoints(info.points);
  const pick = <T>(xs: T[]) => xs[Math.floor(rng.next() * xs.length)];
  const look = (): Look => ({
    skin: pick(SKINS),
    hair: pick(HAIRS),
    hairStyle: pick(['kort', 'kort', 'kuif', 'krullen', 'kaal'] as const as unknown as Look['hairStyle'][]),
    beard: pick(['geen', 'geen', 'stoppel', 'kort', 'vol'] as Look['beard'][]),
  });
  // Afwijking per rol: achterman verdedigt, spits schiet.
  const tilt: Partial<FieldStats>[] = [
    { defending: 1.5, shot: -1, technique: -0.5 },
    { speed: 1, technique: 0.5, defending: -1.5 },
    { stamina: 1, technique: 0.5, shot: -1.5 },
    { shot: 1.5, defending: -1.5 },
  ];
  const field: FieldPlayerDef[] = tilt.map((t, i) => {
    const s = (k: keyof FieldStats) => clamp(rating + (t[k] ?? 0) + rng.range(-0.4, 0.4), 1, 10);
    return {
      name: `${info.short} ${[4, 7, 10, 9][i]}`,
      look: look(),
      stats: {
        speed: s('speed'),
        shot: s('shot'),
        technique: s('technique'),
        defending: s('defending'),
        stamina: s('stamina'),
      },
    };
  });
  return {
    id: info.id,
    name: info.name,
    short: info.short,
    rating,
    kit: info.kit,
    style: info.style,
    keeper: {
      name: `${info.short} 1`,
      look: look(),
      stats: { reflex: rating, reach: rating, rushing: rating, throwing: rating },
    },
    field,
  };
}
