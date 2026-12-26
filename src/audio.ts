// Hand-written Web Audio: SFX from oscillators/noise, generative minor-key ambient music.
import { rng } from './core/game';

let ctx: AudioContext | null = null;
let master: GainNode, music: GainNode, verb: ConvolverNode;
let muted = false;

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** Must be called from a user gesture. */
export function initAudio() {
  if (ctx) { if (ctx.state !== 'running') void ctx.resume(); return; } // mobile browsers suspend audio when the app is backgrounded
  ctx = new AudioContext();
  void ctx.resume(); // created inside the gesture handler, so this is allowed
  master = ctx.createGain();
  master.gain.value = 0.7;
  master.connect(ctx.destination);
  // generated reverb impulse: decaying stereo noise
  verb = ctx.createConvolver();
  const len = ctx.sampleRate * 2.5, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
  verb.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.35;
  verb.connect(wet).connect(master);
  music = ctx.createGain();
  music.gain.value = 0.32;
  music.connect(master);
  music.connect(verb);
  startMusic();
}

export function toggleMute() {
  muted = !muted;
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.05);
  return muted;
}

const FLOOR = 0.0001; // exponential ramps need a strictly positive target
const fin = (v: number | undefined, d: number, min = 0) => (v !== undefined && Number.isFinite(v) && v >= min ? v : d);

/** Sanitised envelope for an AudioParam: no NaN/Infinity/negatives reach Web Audio, decay always ends after the attack. */
export function envelope(t: number, vol: number, attack: number, dur: number, f: number, to?: number) {
  const start = fin(t, 0), a = Math.max(0.001, fin(attack, 0.005)), d = Math.max(a + 0.01, fin(dur, 0.1));
  return {
    start, peak: Math.max(FLOOR, Math.min(1, fin(vol, 0))), attackEnd: start + a, end: start + d,
    freq: Math.min(20000, Math.max(20, fin(f, 440))), to: to === undefined ? undefined : Math.min(20000, Math.max(20, fin(to, 440))),
  };
}

function tone(f: number, t: number, dur: number, type: OscillatorType, vol: number, dest: AudioNode, opts: { to?: number; attack?: number; detune?: number; lp?: number } = {}) {
  const e = envelope(t, vol, opts.attack ?? 0.005, dur, f, opts.to);
  const o = ctx!.createOscillator(), g = ctx!.createGain();
  o.type = type;
  o.frequency.setValueAtTime(e.freq, e.start);
  if (e.to) o.frequency.exponentialRampToValueAtTime(e.to, e.end);
  o.detune.value = fin(opts.detune, 0, -1200);
  g.gain.setValueAtTime(FLOOR, e.start);
  g.gain.linearRampToValueAtTime(e.peak, e.attackEnd);
  g.gain.exponentialRampToValueAtTime(FLOOR, e.end);
  let node: AudioNode = o;
  if (opts.lp) { const lp = ctx!.createBiquadFilter(); lp.frequency.value = opts.lp; node = o.connect(lp); }
  node.connect(g).connect(dest);
  o.start(e.start);
  o.stop(e.end + 0.05);
}

function noise(t: number, dur: number, vol: number, freq: number, type: BiquadFilterType = 'bandpass', dest: AudioNode = master, attack = 0.001, to?: number) {
  const e = envelope(t, vol, attack, dur, freq, to);
  const b = ctx!.createBuffer(1, Math.ceil(ctx!.sampleRate * (e.end - e.start)), ctx!.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain();
  s.buffer = b; f.type = type; f.frequency.setValueAtTime(e.freq, e.start);
  if (e.to) f.frequency.exponentialRampToValueAtTime(e.to, e.end);
  g.gain.setValueAtTime(FLOOR, e.start);
  g.gain.linearRampToValueAtTime(e.peak, e.attackEnd);
  g.gain.exponentialRampToValueAtTime(FLOOR, e.end);
  s.connect(f).connect(g).connect(dest);
  g.connect(verb);
  s.start(e.start);
}

/** Timing of Hel's laugh: n 'ha's that speed up, the pitch arcing up and then falling away. Pure, so it can be checked. */
export function laughBursts(n = 9) {
  const out: { t: number; f: number; dur: number }[] = [];
  let t = 0;
  for (let i = 0; i < n; i++) {
    const dur = 0.2 - 0.008 * i;
    out.push({ t, f: 300 + 110 * Math.sin((Math.PI * i) / Math.max(1, n - 1)) - 5 * i, dur });
    t += dur + 0.11 - 0.006 * i;
  }
  return out;
}

/** The failing heart under the end of the runes: seconds after 'leave' starts, each beat later and softer than the one before. Pure, so it can be checked. */
export const HEARTBEATS = [4.2, 4.7, 5.32, 6.1].map((t, i) => ({ t, vol: 0.2 - 0.03 * i }));

let rumble: GainNode | null = null; // the plume's 5 s rumble (and the 5 s of leaving runes, and the swells of a Soul Crush) has its own bus, so the explosion, the fall or a skip can cut it
export type Sfx = 'laugh' | 'laughSoft' | 'leave' | 'toll' | 'hit' | 'chain' | 'heal' | 'rumble' | 'plume' | 'crush' | 'crushCharge' | 'charge' | 'swing' | 'zap' | 'sever' | 'click' | 'death' | 'hurt';
export function sfx(name: Sfx, n = 0) {
  if (!ctx) return;
  const t = ctx.currentTime;
  switch (name) {
    case 'laughSoft': // the same laugh kept behind the teeth: five short bursts, a third as loud, more breath than voice
    case 'laugh': // Hel: a cold, rising-then-falling ha-ha-ha, each 'ha' a breathy vowel (saw through two formant filters) + a puff of noise, in the hall's reverb
      for (const b of laughBursts(name === 'laugh' ? 9 : 5)) {
        const loud = name === 'laugh' ? 1 : 0.3, e = envelope(t + b.t, 0.2 * loud, 0.02, b.dur, b.f, b.f * 0.8), o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(e.freq, e.start);
        o.frequency.exponentialRampToValueAtTime(e.to!, e.end);
        g.gain.setValueAtTime(FLOOR, e.start);
        g.gain.linearRampToValueAtTime(e.peak, e.attackEnd);
        g.gain.exponentialRampToValueAtTime(FLOOR, e.end);
        for (const fr of [850, 1450]) { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fr; bp.Q.value = 5; o.connect(bp).connect(g); }
        g.connect(master); g.connect(verb);
        o.start(e.start); o.stop(e.end + 0.05);
        noise(t + b.t, b.dur * 0.6, name === 'laugh' ? 0.1 : 0.05, 3000);
      }
      break;
    case 'click': tone(880, t, 0.06, 'square', 0.05, master); break;
    case 'hit': noise(t, 0.12, 0.5, 1800); tone(180, t, 0.12, 'triangle', 0.3, master, { to: 60 }); break;
    case 'hurt': noise(t, 0.2, 0.4, 600, 'lowpass'); tone(120, t, 0.2, 'sawtooth', 0.15, master, { to: 50 }); break;
    case 'chain': noise(t, 0.1, 0.4, 2600); tone(midi(72 + Math.min(n, 12) * 2), t, 0.25, 'square', 0.08, master, { lp: 3000 }); break;
    case 'heal': [72, 76, 79, 84].forEach((m, i) => tone(midi(m), t + i * 0.07, 0.6, 'sine', 0.12, verb)); break;
    case 'death': rumble?.gain.setTargetAtTime(0, t, 0.3); tone(220, t, 0.9, 'sawtooth', 0.12, master, { to: 40, lp: 900 }); break;
    case 'leave': // 5 s: thin chimes climbing out of a falling hum, as the runes leave the body, and its heart slowing down
      rumble = ctx.createGain();
      rumble.connect(master); rumble.connect(verb);
      tone(midi(57), t, 5.2, 'sine', 0.1, rumble, { to: midi(45), attack: 0.8 });
      [69, 72, 76, 74, 77, 81, 79, 84, 83, 88].forEach((m, i) => tone(midi(m), t + i * 0.48, 1.4, 'sine', 0.05, rumble!, { attack: 0.03 }));
      for (const b of HEARTBEATS) tone(62, t + b.t, 0.28, 'sine', b.vol, rumble, { to: 36, attack: 0.02 });
      break;
    case 'toll': // one low bell under the death banner
      rumble?.gain.setTargetAtTime(0, t, 0.1);
      [[82, 0.35], [164.8, 0.16], [196, 0.09], [330, 0.05]].forEach(([f, v]) => { tone(f, t, 2.4, 'sine', v, master); tone(f, t, 2.4, 'sine', v, verb); });
      break;
    case 'rumble': // 5 s, rising: the ground shaking before the plume's explosion
      rumble = ctx.createGain();
      rumble.connect(master);
      noise(t, 5.2, 0.7, 140, 'lowpass', rumble, 4.6);
      tone(32, t, 5.2, 'sawtooth', 0.4, rumble, { to: 62, attack: 4.4, lp: 220 });
      for (const d of [0, 14]) tone(midi(45), t, 5.2, 'sawtooth', 0.08, rumble, { to: midi(51), attack: 4.6, detune: d, lp: 900 });
      break;
    case 'plume': // the explosion: a deep boom under the plume's chord
      rumble?.gain.setTargetAtTime(0, t, 0.04);
      noise(t, 1.8, 0.9, 260, 'lowpass');
      tone(75, t, 2.4, 'sine', 0.8, master, { to: 24 });
      [57, 60, 63, 66, 69].forEach((m, i) => tone(midi(m), t + i * 0.12, 2.2, 'sawtooth', 0.06, verb, { lp: 1400, detune: (i % 2) * 12 }));
      noise(t, 2, 0.15, 300, 'lowpass');
      break;
    case 'crushCharge': // 1.5 s: the souls gathering. An open fifth swells and climbs, air rushes in, soft chimes over it; full at frame 40, then near silence for the hit-stop
      rumble = ctx.createGain();
      rumble.connect(master); rumble.connect(verb);
      for (const [m, d] of [[45, 0], [52, 8], [57, -8]]) tone(midi(m), t, 1.9, 'triangle', 0.13, rumble, { to: midi(m + 12), attack: 1.33, detune: d, lp: 1800 });
      noise(t, 1.9, 0.22, 300, 'bandpass', rumble, 1.33, 3200);
      [69, 76, 72, 81, 79, 84, 88].forEach((m, i) => tone(midi(m), t + 0.2 + i * 0.16, 0.7, 'sine', 0.05, rumble!, { attack: 0.03 }));
      rumble.gain.setValueAtTime(1, t + 1.36);
      rumble.gain.linearRampToValueAtTime(FLOOR, t + 1.46);
      break;
    case 'charge': // 0.5 s: a breath drawn in, rising; on the rumble's bus, so the crush (or a skip) cuts it
      rumble = ctx.createGain();
      rumble.connect(master); rumble.connect(verb);
      for (const m of [45, 52]) tone(midi(m), t, 0.5, 'triangle', 0.16, rumble, { to: midi(m + 12), attack: 0.42, lp: 1600 });
      noise(t, 0.5, 0.25, 300, 'bandpass', rumble, 0.42, 2600);
      break;
    case 'swing': noise(t, 0.16, 0.28, 700, 'bandpass', master, 0.05, 2800); break; // a blade through the air
    case 'zap': // a crackle
      for (const d of [0, 35]) tone(110, t, 0.18, 'square', 0.09, master, { to: 70, detune: d, lp: 2200 });
      for (const at of [0, 0.05, 0.1]) noise(t + at, 0.07, 0.22, 5200, 'highpass');
      break;
    case 'sever': // the cut across the world: bright and falling, over a deep boom
      noise(t, 0.6, 0.5, 7000, 'bandpass', master, 0.004, 500);
      tone(midi(96), t, 0.5, 'sawtooth', 0.05, master, { to: midi(72), lp: 6000 });
      tone(85, t, 1.1, 'sine', 0.6, master, { to: 28 });
      break;
    case 'crush':
      rumble?.gain.cancelScheduledValues(t); rumble?.gain.setTargetAtTime(0, t, 0.02);
      noise(t, 0.9, 0.8, 400, 'lowpass');
      tone(90, t, 1.2, 'sawtooth', 0.35, master, { to: 30, lp: 600 });
      [64, 67, 71, 76].forEach((m, i) => tone(midi(m), t + 0.05 * i, 1.5, 'square', 0.05, verb, { lp: 2500 }));
      [76, 81, 84, 88, 93].forEach((m, i) => tone(midi(m), t + 0.35 + 0.11 * i, 1.6, 'sine', 0.06, verb, { attack: 0.02 })); // the freed souls, in the hall
      break;
  }
}

// ---------- generative music ----------
// ponytail: one fixed set of three minor progressions picked by stage; no transitions/stingers.
const PROGS = [
  [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], // Am F C G  (i VI III VII)
  [[57, 60, 64], [50, 53, 57], [53, 57, 60], [52, 56, 59]], // Am Dm F E  (i iv VI V)
  [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]], // Dm Bb C A
];
let prog = PROGS[0], bar = 0, nextBar = 0;
const BAR = 3.2;
const r = rng(7);

export function setMood(stage: number) { prog = PROGS[stage % PROGS.length]; }

function startMusic() {
  nextBar = ctx!.currentTime + 0.1;
  setInterval(() => {
    while (nextBar < ctx!.currentTime + 1) { playBar(nextBar, prog[bar % prog.length]); nextBar += BAR; bar++; }
  }, 250);
}

function playBar(t: number, chord: number[]) {
  // pad "strings": detuned saws through a lowpass, slow swell
  for (const n of chord) for (const d of [-9, 9])
    tone(midi(n - 12), t, BAR + 0.6, 'sawtooth', 0.035, music, { attack: 1.2, detune: d, lp: 700 });
  tone(midi(chord[0] - 24), t, BAR, 'sine', 0.12, music, { attack: 0.4 }); // drone root
  // plucked "harp": arpeggio over two octaves, seeded rests
  const notes = [...chord, ...chord.map(n => n + 12)];
  for (let i = 0; i < 8; i++) {
    if (r() < 0.25) continue;
    const n = notes[Math.floor(r() * notes.length)] + (r() < 0.15 ? 2 : 0);
    const at = t + i * (BAR / 8);
    tone(midi(n), at, 1.4, 'triangle', 0.09, music, { lp: 2400 });
    tone(midi(n + 12), at, 0.5, 'sine', 0.03, music);
  }
}
