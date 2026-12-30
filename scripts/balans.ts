// Laat de computer wedstrijden tegen zichzelf spelen en vergelijk met de
// streefwaarden uit hoofdstuk 3 van het game design document.
import { DEFAULT_FOUR, lineUp } from '../src/data/alphia.ts';
import { OPPONENTS, buildOpponent } from '../src/data/tegenstanders.ts';
import { Match } from '../src/sim/match.ts';
import { robot } from './robot.ts';

const N = Number(process.argv[2] ?? 60);
const pct = (a: number, b: number) => `${Math.round((100 * a) / Math.max(1, b))}%`.padStart(5);

const RONDES: [string, boolean, number][] = [
  ['Computer tegen computer', false, 0],
  ['\nRobot aan de knoppen, niveau Rustig', true, 1.5],
  ['\nRobot aan de knoppen, niveau Normaal', true, 0.8],
  ['\nRobot aan de knoppen, niveau Pittig', true, 0],
];
for (const [titel, human, ease] of RONDES) {
  console.log(titel);
  console.log('tegenstander   winst gelijk verlies | goals  voor tegen | schoten  op doel  gered | passes  raak | bezit | tackles');
  for (const info of OPPONENTS) {
    const s = { w: 0, d: 0, l: 0, gf: 0, ga: 0, sh: 0, on: 0, sv: 0, pa: 0, ok: 0, poss: 0, tot: 0, tk: 0, shU: 0 };
    for (let i = 0; i < N; i++) {
      const m = new Match(lineUp(DEFAULT_FOUR), buildOpponent(info), 1000 + i, human, ease);
      const bot = robot(i);
      let guard = 0;
      while (m.phase !== 'end') {
        m.step(human ? bot(m) : { x: 0, z: 0, a: false, b: false });
        m.events.length = 0;
        if (++guard > 60 * 600) throw new Error('Wedstrijd eindigt niet');
      }
      const [a, b] = m.score;
      if (a > b) s.w++;
      else if (a === b) s.d++;
      else s.l++;
      s.gf += a;
      s.ga += b;
      for (const t of m.stats) {
        s.sh += t.shots;
        s.on += t.onTarget;
        s.sv += t.saves;
        s.pa += t.passes;
        s.ok += t.passesOk;
        s.tk += t.tackles;
        s.tot += t.possession;
      }
      s.shU += m.stats[0].shots;
      s.poss += m.stats[0].possession;
    }
    const f = (v: number) => (v / N).toFixed(1).padStart(5);
    console.log(
      `${info.name.padEnd(13)} ${pct(s.w, N)} ${pct(s.d, N)}  ${pct(s.l, N)}  | ${f(s.gf + s.ga)} ${f(s.gf)} ${f(s.ga)} | ` +
      `${f(s.sh)} (${f(s.shU)}) ${pct(s.on, s.sh)}  ${pct(s.sv, s.on)} | ${f(s.pa)} ${pct(s.ok, s.pa)} | ${pct(s.poss, s.tot)} | ${f(s.tk)}`,
    );
  }
}
