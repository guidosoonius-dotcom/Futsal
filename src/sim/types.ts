/** Team 0 is altijd Alphia (de speler), team 1 de tegenstander. */
export type Side = 0 | 1;

/** Scores van 1 tot 10, zie hoofdstuk 4 van het game design document. */
export interface FieldStats {
  speed: number;
  shot: number;
  technique: number;
  defending: number;
  stamina: number;
}

export interface KeeperStats {
  reflex: number;
  reach: number;
  rushing: number;
  throwing: number;
}

export interface Look {
  skin: string;
  hair: string | null;
  hairStyle: 'kort' | 'kuif' | 'krullen' | 'kaal';
  beard: 'geen' | 'stoppel' | 'kort' | 'vol';
  beardColor?: string;
}

export interface FieldPlayerDef {
  name: string;
  stats: FieldStats;
  look: Look;
}

export interface KeeperDef {
  name: string;
  stats: KeeperStats;
  look: Look;
}

/** Voorkeuren van de computer; 1 is neutraal. */
export interface Style {
  shoot: number;
  pass: number;
  dribble: number;
  /** Vanaf waar het team druk zet: -16 is de eigen doellijn, 16 die van de ander. */
  pressLine: number;
}

export interface TeamDef {
  id: string;
  name: string;
  short: string;
  rating: number;
  kit: { shirt: string; shorts: string; socks: string; keeper: string };
  style: Style;
  keeper: KeeperDef;
  /** Precies vier: achterman, twee flanken, spits. */
  field: FieldPlayerDef[];
}

/** Wat de speler op dit moment doet. x en z zijn richtingen op het veld. */
export interface Control {
  x: number;
  z: number;
  a: boolean;
  b: boolean;
  /** Sprinten: de duim voorbij de rand van de joystick. */
  s?: boolean;
}

export type Phase = 'kickoff' | 'play' | 'out' | 'restart' | 'goal' | 'half' | 'end';
export type RestartKind = 'intrap' | 'hoekschop' | 'doelworp';

export interface Player {
  id: number;
  side: Side;
  /** 0 keeper, 1 achterman, 2 en 3 flanken, 4 spits. */
  role: number;
  name: string;
  stats: FieldStats;
  keeper: KeeperStats | null;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Positie in de vorige stap, voor vloeiend beeld. */
  px: number;
  pz: number;
  /** Kijkrichting in radialen; 0 is naar +x. */
  face: number;
  energy: number;
  /** Gewenste beweging van deze stap. */
  wx: number;
  wz: number;
  sprint: boolean;
  /** Aflopende klokjes, in seconden. */
  noTouch: number;
  stun: number;
  lunge: number;
  lungeX: number;
  lungeZ: number;
  tackleCd: number;
  think: number;
  kickAnim: number;
  dive: number;
  diveDir: number;
  run: number;
  nextRun: number;
  /** Doelpositie van de computer. */
  tx: number;
  tz: number;
  goals: number;
  /** Van wie de laatste bal kwam; de computer kaatst liever niet terug. */
  from: number;
}

export interface Ball {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  px: number;
  py: number;
  pz: number;
  owner: number;
  /** De keeper heeft hem in de handen, of het is een spelhervatting. */
  held: boolean;
  kind: 'pass' | 'shot' | 'loose';
  target: number;
  lastTouch: number;
  shooter: number;
  passer: number;
  /** Wie deze bal al heeft proberen te raken, als bits per speler. */
  tried: number;
  age: number;
  /** Hoe lang dezelfde ploeg de bal nu heeft. */
  spell: number;
  /** Tijd tot de dribbelaar de bal weer mag aantikken. */
  touchT: number;
}

export type MatchEvent =
  | { type: 'whistle' }
  | { type: 'buzzer' }
  | { type: 'kick'; power: number }
  | { type: 'touch' }
  | { type: 'bounce'; power: number }
  | { type: 'post' }
  | { type: 'save'; player: number }
  | { type: 'tackle'; player: number; won: boolean }
  | { type: 'goal'; side: Side; scorer: number; assist: number; own: boolean }
  | { type: 'restart'; kind: RestartKind; side: Side };

export interface TeamStats {
  shots: number;
  onTarget: number;
  saves: number;
  passes: number;
  passesOk: number;
  tackles: number;
  possession: number;
}
