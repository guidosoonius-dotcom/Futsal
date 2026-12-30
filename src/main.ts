import './style.css';
import { DEFAULT_FOUR, KEEPER, SQUAD, lineUp } from './data/alphia.ts';
import { OPPONENTS, buildOpponent } from './data/tegenstanders.ts';
import { Geluid } from './geluid.ts';
import { Invoer } from './invoer.ts';
import { Beeld } from './render/beeld.ts';
import { DT } from './sim/constants.ts';
import { Match } from './sim/match.ts';
import type { Control, MatchEvent } from './sim/types.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $('stage');

// --- Bewaren op dit toestel ------------------------------------------------------------

interface Bewaard {
  vier: string[];
  tegen: string;
  gespeeld: number;
  gewonnen: number;
  niveau: string;
  uitleg: number;
  geluid: boolean;
}
const SLEUTEL = 'alphia-1-fase-0';
const data: Bewaard = {
  vier: DEFAULT_FOUR, tegen: OPPONENTS[0].id, gespeeld: 0, gewonnen: 0, niveau: 'normaal', uitleg: 0, geluid: true,
};
try {
  Object.assign(data, JSON.parse(localStorage.getItem(SLEUTEL) ?? '{}'));
} catch {
  // Zonder opslag begint alles gewoon opnieuw.
}
if (new Set(data.vier.filter((n) => SQUAD.some((p) => p.name === n))).size !== 4) data.vier = DEFAULT_FOUR;
/** Hoeveel de tegenstander zich inhoudt; zie `ease` in de wedstrijd. */
const NIVEAUS = [
  { id: 'rustig', naam: 'Rustig', ease: 1.5 },
  { id: 'normaal', naam: 'Normaal', ease: 0.8 },
  { id: 'pittig', naam: 'Pittig', ease: 0 },
];
if (!NIVEAUS.some((n) => n.id === data.niveau)) data.niveau = 'normaal';
function bewaar() {
  try {
    localStorage.setItem(SLEUTEL, JSON.stringify(data));
  } catch {
    // Niet erg.
  }
}

// --- Speelvlak: altijd liggend ----------------------------------------------------------

const beeld = new Beeld($<HTMLCanvasElement>('canvas'));
const geluid = new Geluid();
geluid.aan = data.geluid;
let gekanteld = false;
let W = 0;
let H = 0;

function pasIn() {
  const vw = innerWidth;
  const vh = innerHeight;
  const staand = vh > vw;
  gekanteld = staand && matchMedia('(pointer: coarse)').matches;
  W = gekanteld ? vh : vw;
  H = gekanteld ? vw : staand ? Math.min(vh, Math.round(vw * 0.6)) : vh;
  stage.classList.toggle('gekanteld', gekanteld);
  stage.style.width = `${W}px`;
  stage.style.height = `${H}px`;
  const dy = !gekanteld && staand ? Math.round((vh - H) / 2) : 0;
  stage.style.transform = gekanteld ? `translateX(${vw}px) rotate(90deg)` : `translateY(${dy}px)`;
  beeld.resize(W, H);
}
pasIn();
addEventListener('resize', pasIn);
// De iPhone geeft na het draaien soms pas later de juiste maten door.
addEventListener('orientationchange', () => setTimeout(pasIn, 350));

/** Van schermpunt naar punt op het (mogelijk gekantelde) speelvlak. */
function lokaal(x: number, y: number): [number, number] {
  if (gekanteld) return [y, innerWidth - x];
  const r = stage.getBoundingClientRect();
  return [x - r.left, y - r.top];
}

const invoer = new Invoer(
  { vlak: $('vlak'), basis: $('basis'), pook: $('pook'), a: $('knop-a'), b: $('knop-b') },
  lokaal,
);

// --- Menu ---------------------------------------------------------------------------------

type Scherm = 'menu' | 'spel' | 'pauze' | 'uitslag';
let scherm: Scherm = 'menu';
let match: Match | null = null;

const namen = new Map<string, HTMLButtonElement>();
for (const name of [KEEPER.name, ...SQUAD.map((p) => p.name)]) {
  const b = document.createElement('button');
  b.type = 'button';
  const s = document.createElement('span');
  s.textContent = name;
  b.append(s);
  if (name === KEEPER.name) {
    b.className = 'keeper';
    b.tabIndex = -1;
  } else {
    b.addEventListener('click', () => {
      if (data.vier.includes(name)) return;
      // De speler die er het langst in staat maakt plaats.
      data.vier = [...data.vier.slice(1), name];
      bewaar();
      toonMenu();
    });
  }
  namen.set(name, b);
  $('namen').append(b);
}

for (const o of OPPONENTS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('role', 'radio');
  b.dataset.id = o.id;
  const i = document.createElement('i');
  i.style.background = `linear-gradient(${o.kit.shirt} 55%, ${o.kit.socks} 55%)`;
  const t = document.createElement('div');
  const n = document.createElement('b');
  n.textContent = o.name;
  const s = document.createElement('small');
  s.textContent = o.note;
  t.append(n, s);
  const e = document.createElement('em');
  e.textContent = `Plek ${o.place}`;
  b.append(i, t, e);
  b.addEventListener('click', () => {
    data.tegen = o.id;
    bewaar();
    toonMenu();
  });
  $('tegenstanders').append(b);
}

for (const n of NIVEAUS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('role', 'radio');
  b.dataset.id = n.id;
  b.textContent = n.naam;
  b.addEventListener('click', () => {
    data.niveau = n.id;
    bewaar();
    toonMenu();
  });
  $('niveaus').append(b);
}

function toonMenu() {
  scherm = 'menu';
  invoer.actief = false;
  $('menu').hidden = false;
  $('spel').hidden = true;
  $('kaart').hidden = true;
  for (const [n, b] of namen) b.setAttribute('aria-pressed', String(data.vier.includes(n)));
  for (const b of document.querySelectorAll<HTMLElement>('#tegenstanders button')) {
    b.setAttribute('aria-checked', String(b.dataset.id === data.tegen));
  }
  for (const b of document.querySelectorAll<HTMLElement>('#niveaus button')) {
    b.setAttribute('aria-checked', String(b.dataset.id === data.niveau));
  }
  $('telling').textContent = data.gespeeld
    ? `${data.gespeeld} ${data.gespeeld === 1 ? 'wedstrijd' : 'wedstrijden'} gespeeld, ${data.gewonnen} gewonnen`
    : '';
}

// --- Wedstrijd ------------------------------------------------------------------------------

let rest = 0;
let traag = 0;
let roepT = 0;
let makers: string[] = [];

function begin() {
  geluid.start();
  const info = OPPONENTS.find((o) => o.id === data.tegen) ?? OPPONENTS[0];
  const ease = NIVEAUS.find((n) => n.id === data.niveau)!.ease;
  match = new Match(lineUp(data.vier), buildOpponent(info), (Date.now() % 1e9) | 0, true, ease);
  beeld.startMatch(match);
  makers = [];
  rest = traag = roepT = 0;
  stage.style.setProperty('--tegen', info.kit.shirt);
  const licht = parseInt(info.kit.shirt.slice(1, 3), 16) > 128;
  stage.style.setProperty('--tegen-inkt', licht ? '#201713' : '#fbf5ea');
  $('ons').textContent = match.teams[0].short;
  $('hun').textContent = match.teams[1].short;
  hud = {};
  $('menu').hidden = true;
  $('kaart').hidden = true;
  $('spel').hidden = false;
  $('roep').className = '';
  invoer.los();
  invoer.actief = true;
  scherm = 'spel';
}

function roep(tekst: string, onder = '', soort = '', duur = 2) {
  const r = $('roep');
  r.className = '';
  void r.offsetWidth;
  r.querySelector('strong')!.textContent = tekst;
  r.querySelector('span')!.textContent = onder;
  r.className = `toon ${soort}`;
  roepT = duur;
}

function verwerk(e: MatchEvent, m: Match) {
  switch (e.type) {
    case 'whistle':
      geluid.fluit();
      break;
    case 'buzzer':
      geluid.zoemer();
      if (m.phase === 'half') roep('Rust', 'We wisselen van speelhelft', 'klein', 2.6);
      break;
    case 'kick':
      geluid.trap(e.power);
      break;
    case 'touch':
      geluid.tik();
      break;
    case 'bounce':
      geluid.stuit(e.power);
      break;
    case 'post':
      geluid.paal();
      beeld.bump(0.5);
      roep('Paal!', '', 'klein hun', 0.8);
      break;
    case 'save':
      geluid.redding();
      if (e.player === 0) roep('Gered!', m.players[0].name, 'klein', 0.9);
      break;
    case 'tackle':
      geluid.tackle();
      break;
    case 'restart':
      if (e.kind !== 'doelworp') {
        roep(e.kind === 'intrap' ? 'Intrap' : 'Hoekschop', '', e.side === 0 ? 'klein' : 'klein hun', 0.8);
      }
      break;
    case 'goal': {
      const wie = m.players[e.scorer].name;
      const minuut = Math.min(180, Math.ceil((m.half - 1) * 90 + 90 - m.clock));
      geluid.juich(e.side === 0);
      geluid.zoemer();
      beeld.bump(1);
      traag = 0.5;
      if (e.side === 0) {
        const assist = e.assist >= 0 ? `Op aangeven van ${m.players[e.assist].name}` : '';
        roep(e.own ? 'Doelpunt!' : `${wie}!`, e.own ? 'Eigen doelpunt' : assist, '', 2.4);
        makers.push(e.own ? `eigen doelpunt (${minuut}")` : `${wie} (${minuut}")`);
      } else {
        roep('Tegengoal', e.own ? `Eigen doelpunt van ${wie}` : `${m.teams[1].name} scoort`, 'hun', 2.2);
      }
      break;
    }
  }
}

// --- Aanwijzingen, alleen in de eerste wedstrijd ----------------------------------------------

const TIPS = [
  'Sleep met je linkerduim om te lopen',
  'Duw je duim voorbij de ring om te sprinten',
  'Tik op Pass: de bal gaat naar de witte ring',
  'Rode ring? Dan staat er iemand tussen',
  'Houd Schot even vast en laat los',
  'Houd Tackle vast om de bal af te pakken',
];
let tipKlaar = 0;

function tip(m: Match, c: Control, dt: number): string {
  const t = data.uitleg;
  if (t >= TIPS.length || m.phase !== 'play') return '';
  const aanval = m.attacking(0);
  let klaar = false;
  if (t === 0) klaar = Math.hypot(c.x, c.z) > 0.5;
  else if (t === 1) klaar = !!c.s;
  else if (t === 2) klaar = aanval && c.a;
  else if (t === 3) klaar = aanval;
  else if (t === 4) klaar = m.stats[0].shots > 0;
  else klaar = !aanval && c.b;
  if (klaar) tipKlaar += dt;
  if (tipKlaar > [0.8, 0.5, 0.05, 3, 0.05, 0.05][t]) {
    tipKlaar = 0;
    data.uitleg++;
    bewaar();
    return '';
  }
  if (t >= 2 && t <= 4 && !aanval) return '';
  if (t === 5 && aanval) return '';
  return TIPS[t];
}

// --- Schermonderdelen bijwerken, alleen als er iets verandert ------------------------------------

let hud: Record<string, string> = {};
function zet(id: string, waarde: string, doe: (v: string) => void) {
  if (hud[id] === waarde) return;
  hud[id] = waarde;
  doe(waarde);
}

const pijlen = Array.from({ length: 5 }, () => {
  const d = document.createElement('div');
  d.hidden = true;
  $('pijlen').append(d);
  return d;
});

function tekenHud(m: Match, c: Control, dt: number) {
  zet('stand', `${m.score[0]} - ${m.score[1]}`, (v) => ($('stand').textContent = v));
  const s = Math.ceil(m.clock);
  zet('klok', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, (v) => ($('klok').textContent = v));
  zet('kort', String(s <= 10), (v) => $('bord').classList.toggle('kort', v === 'true'));
  const aanval = m.attacking(0) || m.phase === 'kickoff';
  zet('a', aanval ? 'Pass' : 'Wissel', (v) => ($('knop-a').querySelector('span')!.textContent = v));
  zet('b', aanval ? 'Schot' : 'Tackle', (v) => ($('knop-b').querySelector('span')!.textContent = v));
  zet('lading', String(Math.round(Math.max(0, m.charge) * 50) * 2), (v) => {
    $('knop-b').querySelector('circle')!.style.strokeDasharray = `${v} 100`;
  });
  zet('tip', tip(m, c, dt), (v) => ($('tip').textContent = v));

  const p = m.players[m.controlled];
  const bezig = m.phase === 'play' || m.phase === 'restart' || m.phase === 'out' || m.phase === 'kickoff';
  zet('mijn', String(bezig), (v) => ($('mijn').hidden = v !== 'true'));
  if (bezig) {
    const q = beeld.project(p.x, 2.15, p.z);
    $('mijn').style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px)`;
    zet('naam', p.name, (v) => ($('mijn').querySelector('span')!.textContent = v));
    zet('energie', p.energy.toFixed(2), (v) => {
      $('mijn').querySelector<HTMLElement>('u')!.style.transform = `scaleX(${v})`;
      $('mijn').classList.toggle('moe', p.energy < 0.3);
    });
  }
  // Pijltjes naar teamgenoten buiten beeld
  pijlen.forEach((d, i) => {
    const t = m.players[i];
    const q = bezig && i > 0 && i !== m.controlled ? beeld.project(t.x, 0.8, t.z) : null;
    const buiten = q && (q.x < 6 || q.x > W - 6);
    zet(`pijl${i}`, buiten ? (q.x < 6 ? 'links' : 'rechts') : '', (v) => {
      d.hidden = !v;
      d.className = v;
      d.textContent = t.name[0];
    });
    if (buiten) {
      const x = q.x < 6 ? 30 : W - 30;
      const y = Math.min(H - 170, Math.max(64, q.y));
      d.style.transform = `translate(${x}px, ${y}px)`;
    }
  });
  if (roepT > 0) {
    roepT -= dt;
    if (roepT <= 0) $('roep').className = '';
  }
}

// --- Pauze en uitslag ------------------------------------------------------------------------------

function kaart(titel: string, knop: string) {
  $('kaart').hidden = false;
  $('kaart').querySelector('h2')!.textContent = titel;
  $('verder').textContent = knop;
  $('geluid').textContent = geluid.aan ? 'Geluid uit' : 'Geluid aan';
  invoer.los();
  invoer.actief = false;
}

function pauzeer() {
  if (scherm !== 'spel' || !match) return;
  scherm = 'pauze';
  $('uitslag').textContent = `${match.score[0]} - ${match.score[1]} tegen ${match.teams[1].name}`;
  $('cijfers').replaceChildren();
  $('makers').textContent = '';
  kaart('Pauze', 'Verder spelen');
}

function klaar(m: Match) {
  scherm = 'uitslag';
  const [a, b] = m.score;
  data.gespeeld++;
  if (a > b) data.gewonnen++;
  bewaar();
  $('uitslag').textContent = `${a} - ${b} tegen ${m.teams[1].name}`;
  const [u, t] = m.stats;
  const bezit = Math.round((100 * u.possession) / Math.max(0.1, u.possession + t.possession));
  const proc = (s: typeof u) => Math.round((100 * s.passesOk) / Math.max(1, s.passes));
  const regels: [string, number, number, string][] = [
    ['Schoten', u.shots, t.shots, ''],
    ['Op doel', u.onTarget, t.onTarget, ''],
    ['Balbezit', bezit, 100 - bezit, '%'],
    ['Passes aangekomen', proc(u), proc(t), '%'],
  ];
  $('cijfers').replaceChildren(...regels.map(([naam, x, y, eenheid]) => {
    const rij = document.createElement('div');
    const l = document.createElement('b');
    const r = document.createElement('b');
    l.textContent = `${x}${eenheid}`;
    r.textContent = `${y}${eenheid}`;
    const balk = document.createElement('p');
    const deel = document.createElement('i');
    deel.style.width = `${x + y ? (100 * x) / (x + y) : 50}%`;
    const tekst = document.createElement('span');
    tekst.textContent = naam;
    balk.append(deel, tekst);
    rij.append(l, balk, r);
    return rij;
  }));
  $('makers').textContent = makers.length ? `Doelpunten: ${makers.join(', ')}` : '';
  kaart(a > b ? 'Gewonnen!' : a === b ? 'Gelijkspel' : 'Verloren', 'Nog een wedstrijd');
}

$('speel').addEventListener('click', begin);
$('pauze').addEventListener('click', pauzeer);
$('verder').addEventListener('click', () => {
  if (scherm === 'uitslag') begin();
  else {
    geluid.start();
    $('kaart').hidden = true;
    invoer.actief = true;
    scherm = 'spel';
  }
});
$('terug').addEventListener('click', () => {
  match = null;
  toonMenu();
});
$('geluid').addEventListener('click', () => {
  geluid.aan = data.geluid = !geluid.aan;
  $('geluid').textContent = geluid.aan ? 'Geluid uit' : 'Geluid aan';
  bewaar();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauzeer();
});
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') pauzeer();
});

// --- Lus ----------------------------------------------------------------------------------------------

let vorige = performance.now();
let eindT = 0;
function lus(nu: number) {
  requestAnimationFrame(lus);
  const dt = Math.min(0.1, Math.max(0, (nu - vorige) / 1000));
  vorige = nu;

  if (scherm === 'menu') {
    for (const t of beeld.drawPortrait(dt, data.vier)) {
      const b = namen.get(t.name)!;
      b.style.transform = `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px)`;
    }
    return;
  }
  const m = match!;
  if (scherm === 'spel') {
    // Vlak na een doelpunt loopt de tijd kort langzamer.
    traag = Math.max(0, traag - dt);
    rest += dt * (traag > 0 ? 0.35 : 1);
    while (rest >= DT) {
      rest -= DT;
      m.step(invoer.lees());
      for (const e of m.events.splice(0)) verwerk(e, m);
    }
    if (m.phase === 'end') {
      eindT += dt;
      if (eindT > 1.2) klaar(m);
    } else eindT = 0;
  }
  const c = invoer.kijk();
  beeld.drawMatch(m, rest / DT, scherm === 'spel' ? dt : 0, c);
  tekenHud(m, c, scherm === 'spel' ? dt : 0);
}

toonMenu();
requestAnimationFrame(lus);

// Voor automatische controles in de browser.
if (import.meta.env.DEV || location.hash === '#test') {
  Object.assign(window, { __futsal: { get match() { return match; }, beeld } });
}
