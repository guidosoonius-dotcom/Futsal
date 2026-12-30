import type { Control } from './sim/types.ts';

export type Knop = 'a' | 'b';

interface Delen {
  vlak: HTMLElement;
  basis: HTMLElement;
  pook: HTMLElement;
  a: HTMLElement;
  b: HTMLElement;
}

const STRAAL = 50;
/** Voorbij de rand van de ring sprint je; de ring loopt pas nog verder naar buiten mee. */
const SPRINT_AAN = 66;
const SPRINT_UIT = 56;
const MEE = 80;

/**
 * Joystick links, twee knoppen rechts, plus toetsenbord om op een computer te testen.
 * De joystick verschijnt waar de duim landt. Rechts telt elke aanraking voor de
 * dichtstbijzijnde knop, zodat je niet hoeft te kijken.
 */
export class Invoer {
  actief = false;
  private stickId = -1;
  private bx = 0;
  private by = 0;
  private sx = 0;
  private sy = 0;
  private sprint = false;
  private knopId: Record<Knop, number> = { a: -1, b: -1 };
  /** Een heel korte tik mag tussen twee rekenstappen niet verloren gaan. */
  private tik: Record<Knop, boolean> = { a: false, b: false };
  private toets = new Set<string>();
  private el: Delen;
  private lokaal: (x: number, y: number) => [number, number];

  constructor(el: Delen, lokaal: (x: number, y: number) => [number, number]) {
    this.el = el;
    this.lokaal = lokaal;
    el.vlak.addEventListener('pointerdown', (e) => this.neer(e));
    el.vlak.addEventListener('pointermove', (e) => this.beweeg(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      el.vlak.addEventListener(t, (e) => this.op(e.pointerId));
    }
    // Voorkomt inzoomen, scrollen en het vergrootglas op de iPhone.
    el.vlak.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    el.vlak.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => {
      if (!this.actief) return;
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.toets.add(e.code);
      if (e.code === 'KeyJ') this.tik.a = true;
      if (e.code === 'KeyK' || e.code === 'Space') this.tik.b = true;
    });
    addEventListener('keyup', (e) => this.toets.delete(e.code));
    addEventListener('blur', () => this.los());
  }

  los() {
    this.toets.clear();
    this.op(this.stickId);
    this.op(this.knopId.a);
    this.op(this.knopId.b);
    this.tik.a = this.tik.b = false;
  }

  private neer(e: PointerEvent) {
    if (!this.actief) return;
    e.preventDefault();
    const [x, y] = this.lokaal(e.clientX, e.clientY);
    try {
      this.el.vlak.setPointerCapture(e.pointerId);
    } catch {
      // Zonder vastpakken werkt het ook, alleen minder ver buiten beeld.
    }
    if (x < this.el.vlak.clientWidth * 0.46) {
      if (this.stickId >= 0) return;
      this.stickId = e.pointerId;
      this.bx = x;
      this.by = y;
      this.sx = this.sy = 0;
      this.el.basis.classList.add('vast');
      this.teken();
      return;
    }
    const naar = (k: HTMLElement) =>
      Math.hypot(k.offsetLeft + k.offsetWidth / 2 - x, k.offsetTop + k.offsetHeight / 2 - y);
    const knop: Knop = naar(this.el.a) < naar(this.el.b) ? 'a' : 'b';
    if (this.knopId[knop] >= 0) return;
    this.knopId[knop] = e.pointerId;
    this.tik[knop] = true;
    this.el[knop].classList.add('in');
  }

  private beweeg(e: PointerEvent) {
    if (e.pointerId !== this.stickId) return;
    const [x, y] = this.lokaal(e.clientX, e.clientY);
    let dx = x - this.bx;
    let dy = y - this.by;
    const l = Math.hypot(dx, dy);
    if (l > MEE) {
      // De basis loopt mee, zodat omkeren altijd meteen werkt.
      const k = (l - MEE) / l;
      this.bx += dx * k;
      this.by += dy * k;
      dx = x - this.bx;
      dy = y - this.by;
    }
    const ver = Math.hypot(dx, dy);
    this.sprint = ver > (this.sprint ? SPRINT_UIT : SPRINT_AAN);
    const n = Math.max(STRAAL, ver);
    this.sx = dx / n;
    this.sy = dy / n;
    this.teken();
  }

  private op(id: number) {
    if (id < 0) return;
    if (id === this.stickId) {
      this.stickId = -1;
      this.sx = this.sy = 0;
      this.sprint = false;
      this.el.basis.classList.remove('vast', 'sprint');
      this.el.basis.style.transform = '';
      this.el.pook.style.transform = '';
    }
    for (const k of ['a', 'b'] as Knop[]) {
      if (id === this.knopId[k]) {
        this.knopId[k] = -1;
        this.el[k].classList.remove('in');
      }
    }
  }

  private teken() {
    const b = this.el.basis;
    b.style.transform = `translate(${this.bx - b.offsetLeft - b.offsetWidth / 2}px, ${this.by - b.offsetTop - b.offsetHeight / 2}px)`;
    b.classList.toggle('sprint', this.sprint);
    const r = this.sprint ? SPRINT_AAN : STRAAL;
    this.el.pook.style.transform = `translate(${this.sx * r}px, ${this.sy * r}px)`;
  }

  /** Huidige stand zonder de tikken te verbruiken, voor het beeld. */
  kijk(): Control {
    const t = this.toets;
    const as = (min: string[], plus: string[]) =>
      (plus.some((k) => t.has(k)) ? 1 : 0) - (min.some((k) => t.has(k)) ? 1 : 0);
    let x = this.sx + as(['ArrowLeft', 'KeyA'], ['ArrowRight', 'KeyD']);
    let z = this.sy + as(['ArrowUp', 'KeyW'], ['ArrowDown', 'KeyS']);
    const l = Math.hypot(x, z);
    if (l > 1) {
      x /= l;
      z /= l;
    }
    return {
      x: l < 0.12 ? 0 : x,
      z: l < 0.12 ? 0 : z,
      a: this.knopId.a >= 0 || t.has('KeyJ') || this.tik.a,
      b: this.knopId.b >= 0 || t.has('KeyK') || t.has('Space') || this.tik.b,
      s: this.sprint || t.has('ShiftLeft') || t.has('ShiftRight'),
    };
  }

  /** Stand voor één rekenstap. */
  lees(): Control {
    const c = this.kijk();
    this.tik.a = this.tik.b = false;
    return c;
  }
}
