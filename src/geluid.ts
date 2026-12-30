/** Kleine geluidjes, live gemaakt zodat er niets geladen hoeft te worden. */
export class Geluid {
  aan = true;
  private ctx: AudioContext | null = null;
  private ruis: AudioBuffer | null = null;

  /** Moet vanuit een tik worden aangeroepen; eerder mag het van de iPhone niet. */
  start() {
    try {
      this.ctx ??= new AudioContext();
      void this.ctx.resume();
      if (!this.ruis) {
        const n = this.ctx.sampleRate;
        this.ruis = this.ctx.createBuffer(1, n, n);
        const d = this.ruis.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      }
    } catch {
      this.ctx = null;
    }
  }

  private env(vol: number, duur: number, aanzet = 0.004) {
    const c = this.ctx!;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.linearRampToValueAtTime(vol, c.currentTime + aanzet);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duur);
    g.connect(c.destination);
    return g;
  }

  private toon(type: OscillatorType, f0: number, f1: number, duur: number, vol: number) {
    if (!this.ctx || !this.aan) return;
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(f1, c.currentTime + duur);
    o.connect(this.env(vol, duur));
    o.start();
    o.stop(c.currentTime + duur);
  }

  private sis(freq: number, q: number, duur: number, vol: number, aanzet = 0.002) {
    if (!this.ctx || !this.aan || !this.ruis) return;
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.ruis;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    s.connect(f).connect(this.env(vol, duur, aanzet));
    s.start(0, Math.random() * 0.5);
    s.stop(c.currentTime + duur);
  }

  trap(kracht: number) {
    this.toon('sine', 170 + kracht * 90, 55, 0.12, 0.25 + kracht * 0.4);
    this.sis(1600, 0.8, 0.05, 0.12 + kracht * 0.25);
  }
  /** Voet tegen de bal tijdens het dribbelen. */
  tik() {
    this.toon('sine', 190, 90, 0.05, 0.09);
  }
  stuit(kracht: number) {
    this.toon('sine', 140, 60, 0.09, 0.22 * kracht);
  }
  tackle() {
    // Piepende schoen
    this.toon('triangle', 1900, 2600, 0.09, 0.07);
    this.sis(900, 1, 0.08, 0.2);
  }
  paal() {
    this.toon('triangle', 620, 590, 0.5, 0.35);
    this.toon('sine', 1480, 1400, 0.35, 0.16);
  }
  redding() {
    this.toon('sine', 120, 50, 0.16, 0.5);
    this.sis(500, 0.7, 0.12, 0.35);
  }
  fluit() {
    this.toon('square', 2150, 2220, 0.24, 0.06);
    this.toon('square', 2290, 2240, 0.24, 0.05);
  }
  zoemer() {
    this.toon('sawtooth', 235, 230, 0.8, 0.16);
    this.toon('square', 118, 116, 0.8, 0.1);
  }
  juich(voorOns: boolean) {
    this.sis(voorOns ? 1100 : 500, 0.5, voorOns ? 1.9 : 0.9, voorOns ? 0.4 : 0.14, 0.15);
  }
}
