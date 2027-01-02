/* ═══════════════════════════════════════════════════════════════
    «ХОККЕЙ: ЛЕДОВАЯ БИТВА» — оригинальный чиптюн и эффекты (WebAudio).

    Ледовая арена: энергичный synth-хоккей с шагающим басом, органными
    аккордами и атакой барабанов; в овертайме темп выше и тревожнее.
    Звуки: свисток, щелчок клюшки, пас, удар о борт, сейв вратаря,
    силовой приём, сирена гола с рёвом трибун, финальные джинглы.
    ═══════════════════════════════════════════════════════════════ */
(function () {
'use strict';

const NOTE = { C: 0, CS: 1, D: 2, DS: 3, E: 4, F: 5, FS: 6, G: 7, GS: 8, A: 9, AS: 10, B: 11 };
function semiOf(n) {
  const m = /^([A-G]S?)(-?\d)$/.exec(n);
  if (!m) return -1;
  return NOTE[m[1]] + (parseInt(m[2], 10) + 1) * 12;
}
function freq(semi) { return semi < 0 ? 0 : 440 * Math.pow(2, (semi - 69) / 12); }

const TRACKS = {
  /* титул: арена гудит, торжественный синтвейв-марш */
  title: {
    bpm: 104, swing: 0.06,
    bass: 'A2 . A2 . E3 . A2 . F2 . F2 . C3 . F2 .  G2 . G2 . D3 . G2 . E2 . E2 . B2 . E2 .',
    lead: 'A4 . E5 . C5 . A4 . F4 . C5 . A4 .  G4 . D5 . B4 . G4 . E4 . B4 . G4 .',
    hat: 'h . h . h . h h h . h . h . h h h . h . h . h h h . h . h .',
    drum: 'k . . s . . k . k . . s . . s . k . . s . . k . k . s . s .',
  },
  /* матч: быстрый хоккейный драйв */
  game: {
    bpm: 140, swing: 0.04,
    bass: 'A2 A2 . A2 E3 . A2 . A2 A2 . A2 G2 . E2 .  F2 F2 . F2 C3 . F2 . G2 G2 . G2 D3 . B2 .',
    lead: 'A4 . C5 E5 . D5 C5 . A4 . E5 . C5 . A4 .  F4 . A4 C5 . B4 A4 . G4 . D5 . B4 . G4 .',
    hat: 'h . h h h . h . h . h h h . h . h . h h h . h . h . h h h . h .',
    drum: 'k . s . k . s . k k s . k . s s  k . s . k . s . k k s . s s k .',
  },
  /* овертайм: ещё быстрее и злее */
  overtime: {
    bpm: 158, swing: 0.03,
    bass: 'A2 A2 A2 . A2 A2 . E3 F2 F2 F2 . F2 F2 . C3  G2 G2 G2 . G2 G2 . D3 E2 E2 . E2 E2 . B2',
    lead: 'A5 . E5 D5 . C5 E5 . A5 . E5 D5 . B4 E5 .  F5 . C5 B4 . A4 C5 . G5 . D5 C5 . B4 D5 .',
    hat: 'h h h . h h h . h h h . h h h . h h h . h h h . h h h . h h h h',
    drum: 'k . s . k s s . k . s . k s s . k . s . k s s . k . s . s s k s',
  },
  /* короткая агрессивная вставка перед матчем */
  vs: {
    bpm: 132, swing: 0,
    bass: 'A2 . . A2 . . E3 . A2 . . A2 . . E3 .',
    lead: 'A4 . C5 . E5 . A5 . G5 . E5 . C5 . E5 .',
    hat: 'h . h . h . h h h . h . h . h h',
    drum: 'k . k . s . k . k k . s . s s k',
  },
};

const JINGLES = {
  win: {
    bpm: 138, bass: 'A2 . . . D3 . . . E3 . . . A2 . . .',
    lead: 'A4 C5 E5 A5 G5 E5 C5 E5  D5 F5 A5 G5 E5 D5 C5 E5  A5 . . .',
    hat: 'h h h h h h h h h h h h', drum: 'k . s . k . s . k k s . k s s s',
  },
  lose: {
    bpm: 92, bass: 'F2 . . . E2 . . . D2 . . . A2 . . .',
    lead: 'C4 . B3 . A3 . G3 . F3 . E3 . D3 . . .',
    hat: 'h . h . h . h .', drum: 'k . . . s . . . k . . . s . . .',
  },
  goal: {
    bpm: 150, bass: 'A2 . A2 . A2 . A2 . D3 . D3 . E3 . E3 .',
    lead: 'A4 C5 E5 A5 E5 C5 A4 . D5 F5 A5 G5 E5 C5 A4 .',
    hat: 'h h h h h h h h h h h h h h h h', drum: 'k . s . k . s . k . s . k s s s',
  },
};

let ctx = null, master = null, musicGain = null;
const CH = {
  loop: { def: null, kind: 'loop', step: 0, nextT: 0, iv: null, tr: 0, rate: 1 },
  one: { kind: 'one', def: null, step: 0, nextT: 0, iv: null, tr: 0, rate: 1 },
};
let muted = false;

function ensure() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.2;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.78;
    musicGain.connect(master);
  } catch (e) { ctx = null; return false; }
  return true;
}

function tone(t0, f0, dur, type, vol, slideTo) {
  if (!f0 || dur <= 0 || !ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

function noise(t0, dur, vol, hp, lp) {
  if (dur <= 0 || !ctx) return;
  const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  let node = src;
  if (hp) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; src.connect(f); node = f; }
  if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node.connect(f); node = f; }
  node.connect(g); g.connect(master);
  src.start(t0); src.stop(t0 + dur + 0.02);
}

/* труба-горн: несколько расстроенных пил + низкий квадрат */
function horn(t0, dur, vol) {
  tone(t0, 165, dur, 'sawtooth', vol, 158);
  tone(t0, 164, dur, 'square', vol * 0.6);
  tone(t0, 247, dur, 'sawtooth', vol * 0.55, 240);
  tone(t0, 330, dur, 'sawtooth', vol * 0.32, 322);
}

function crowdRoar(t0, dur, vol) {
  noise(t0, dur, vol, 220, 1600);
  noise(t0, dur * 0.7, vol * 0.5, 700, 4200);
}

function whistle(t0, n) {
  for (let i = 0; i < n; i++) {
    const t = t0 + i * 0.16;
    tone(t, 2050, 0.14, 'sine', 0.26);
    tone(t, 2730, 0.14, 'triangle', 0.12);
    noise(t, 0.14, 0.045, 1900);
  }
}

function bounce(t0, vol, pitch) {
  tone(t0, 190 * (pitch || 1), 0.07, 'sine', vol * 0.8, 62 * (pitch || 1));
  noise(t0, 0.03, vol * 0.35, 1000, 5200);
}

function playStep(def, i, t0, tr, spb0, opt) {
  const spb = spb0 || 60 / def.bpm / 4;
  const pick = function (s) { if (!s) return '-'; const a = s.split(/\s+/); return a[i % a.length]; };
  const swing = def.swing || 0;
  const off = (i % 2 === 1) ? spb * swing : 0;
  const b = pick(def.bass), l = pick(def.lead), dl = pick(def.drum), ht = def.hat ? pick(def.hat) : '-';
  if (b !== '-' && b !== '.') { const s = semiOf(b); tone(t0, freq(s + tr), spb * 1.55, 'triangle', 0.5); tone(t0, freq(s + tr - 12), spb * 1.2, 'sine', 0.22); }
  if (l !== '-' && l !== '.') { const s = semiOf(l); tone(t0 + off, freq(s + tr), spb * 1.25, 'square', 0.15); tone(t0 + off, freq(s + tr + 12), spb * 0.9, 'triangle', 0.08); }
  if (ht !== '-' && ht !== '.') noise(t0 + off, 0.02, 0.055, 7000);
  if (opt && opt.skipDrum) return;
  if (dl === 'k') tone(t0, 150, 0.09, 'sine', 0.58, 42);
  else if (dl === 's') noise(t0, 0.07, 0.23, 1800);
  else if (dl === 'h') noise(t0, 0.03, 0.09, 6500);
}

function schedule(ch) {
  if (!ch.def || !ctx) return;
  const def = ch.def;
  const spb = 60 / (def.bpm * ch.rate) / 4;
  while (ch.nextT < ctx.currentTime + 0.12) {
    playStep(def, ch.step, ch.nextT, ch.tr, spb, ch.opt);
    ch.nextT += spb;
    ch.step++;
    if (ch.kind === 'one') {
      const total = Math.max(def.bass.split(/\s+/).length, def.lead.split(/\s+/).length, def.drum.split(/\s+/).length);
      if (ch.step >= total) { stop(ch); return; }
    }
  }
}

function stop(ch) {
  if (!ch) { stop(CH.loop); stop(CH.one); return; }
  if (ch.iv) { clearInterval(ch.iv); ch.iv = null; }
  ch.def = null; ch.step = 0;
}

function start(ch, def, kind, opts) {
  ch.def = def; ch.kind = kind;
  ch.tr = (opts && opts.tr) || 0;
  ch.rate = opts && opts.bpm ? opts.bpm / def.bpm : 1;
  ch.opt = opts || {};
  ch.step = 0;
  ch.nextT = ctx.currentTime + (kind === 'loop' ? 0.05 : 0);
  if (!ch.iv) ch.iv = setInterval(() => schedule(ch), 40);
  schedule(ch);
}

window.SND = {
  ready: false,
  init() {
    if (this.ready) { if (ctx && !muted && ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
    if (!ensure()) return;
    this.ready = true;
    if (!muted && ctx.state === 'suspended') ctx.resume().catch(() => {});
  },
  play(name, opts) {
    if (muted) return;
    if (!ensure()) return;
    if (!muted && ctx.state === 'suspended') ctx.resume().catch(() => {});
    const isLoop = !!TRACKS[name];
    const def = TRACKS[name] || JINGLES[name];
    if (!def) return;
    const ch = isLoop ? CH.loop : CH.one;
    if (isLoop && ch.def === def && (!opts || (!opts.bpm && opts.tr === undefined))) return;
    start(ch, def, isLoop ? 'loop' : 'one', opts);
  },
  stop() { stop(CH.loop); },
  setMuted(on) {
    muted = !!on;
    if (!ctx) return;
    if (on) setTimeout(() => { if (muted && ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); }, 120);
    else if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  },
  isMuted() { return muted; },
  sfx(name, pitch) {
    if (muted) return;
    if (!ensure()) return;
    if (!muted && ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime, p = pitch || 1;
    switch (name) {
      case 'shoot':
        noise(t, 0.07, 0.3, 700, 4200);
        tone(t, 250 * p, 0.09, 'square', 0.24, 120 * p);
        break;
      case 'slap':
        noise(t, 0.12, 0.5, 320, 3200);
        tone(t, 190 * p, 0.16, 'square', 0.4, 70 * p);
        tone(t, 900 * p, 0.06, 'triangle', 0.2, 420 * p);
        break;
      case 'pass':
        noise(t, 0.045, 0.2, 900, 4600);
        tone(t, 520 * p, 0.06, 'triangle', 0.16, 300 * p);
        break;
      case 'pick':
        tone(t, 620 * p, 0.04, 'triangle', 0.14, 380 * p);
        break;
      case 'board':
        tone(t, 150 * p, 0.09, 'sine', 0.32, 64 * p);
        noise(t, 0.05, 0.2, 260, 1900);
        break;
      case 'save':
        noise(t, 0.1, 0.38, 240, 2300);
        tone(t, 170 * p, 0.11, 'square', 0.26, 80 * p);
        noise(t + 0.08, 0.25, 0.1, 500, 2400);
        break;
      case 'hit':
        noise(t, 0.13, 0.46, 180, 2400);
        tone(t, 140 * p, 0.14, 'sawtooth', 0.32, 52 * p);
        noise(t + 0.04, 0.12, 0.16, 400, 3200);
        break;
      case 'post':
        tone(t, 1180 * p, 0.25, 'triangle', 0.32, 900 * p);
        tone(t, 1760 * p, 0.18, 'sine', 0.18);
        break;
      case 'swish':
        noise(t, 0.09, 0.1, 3000, 8000);
        break;
      case 'goal':
        horn(t, 0.95, 0.34);
        crowdRoar(t + 0.05, 1.9, 0.42);
        tone(t + 0.1, 880, 0.12, 'square', 0.22);
        tone(t + 0.22, 1108, 0.12, 'square', 0.22);
        tone(t + 0.34, 1318, 0.2, 'square', 0.22);
        break;
      case 'whistle':
        whistle(t, 2);
        break;
      case 'whistle1':
        whistle(t, 1);
        break;
      case 'buzzer':
        tone(t, 220, 0.75, 'square', 0.36, 214);
        tone(t, 224, 0.75, 'sawtooth', 0.28, 216);
        break;
      case 'switch':
        tone(t, 880 * p, 0.045, 'square', 0.18);
        tone(t + 0.045, 1180 * p, 0.05, 'square', 0.16);
        break;
      case 'charge':
        tone(t, 260 * p, 0.08, 'square', 0.13, 420 * p);
        break;
      case 'select':
        tone(t, 760, 0.05, 'square', 0.24);
        break;
      case 'start':
        tone(t, 350, 0.08, 'square', 0.3);
        tone(t + 0.08, 520, 0.08, 'square', 0.3);
        tone(t + 0.16, 780, 0.16, 'square', 0.3);
        break;
      case 'win':
        whistle(t, 1); crowdRoar(t + 0.1, 1.4, 0.45);
        break;
      case 'lose':
        tone(t, 260, 0.3, 'sawtooth', 0.24, 130);
        noise(t + 0.1, 0.7, 0.16, 200, 1200);
        break;
      case 'crowd':
        crowdRoar(t, 0.8, 0.2);
        break;
      case 'tick':
        tone(t, 1050, 0.035, 'square', 0.16);
        break;
      case 'goalhorn':
        horn(t, 0.6, 0.26);
        break;
      case 'drop':
        tone(t, 320, 0.06, 'triangle', 0.2, 140);
        noise(t, 0.05, 0.12, 500, 3200);
        break;
    }
  },
};
})();
