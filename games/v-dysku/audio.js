/* ═══════════════════════════════════════════════════════════════
    «Баскетбол Деда Мороза» — оригинальный чиптюн и эффекты (WebAudio).

    Дворовый баскетбольный фанк: шагающий бас, «метелочка» хэтов,
    синтезированный отскок мяча об пол, свисток, гул трибун.
    Треки: title, game1 (главы 1–2), game2 (3–4), game3 (5), boss (финал),
    джинглы: win (матч выигран), lose, ceremony (кубок), check, buzzer.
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
  /* титул: ленивый дворовый грув под фонарями */
  title: {
    bpm: 96, swing: 0.12,
    bass: 'A2 . A2 . C3 . A2 . F2 . F2 . A2 . G2 .  A2 . A2 . C3 . A2 . D3 . D2 . G2 . G2 .',
    lead: 'A4 . C5 . E5 . D5 . C5 . A4 .  G4 . A4 . C5 . B4 . G4 . E4 .  A4 . C5 . E5 . G5 . FS5 . E5 . D5 . C5 .',
    hat: 'h . h . h . h h h . h . h . h h h . h . h . h h h . h h h h',
    drum: 'k . s . k . s . k . s . k k s . k . s . k . s . k . s s',
  },
  /* главы 1–2: бодрый грув, площадка во дворе */
  game1: {
    bpm: 132, swing: 0.08,
    bass: 'A2 . A2 . E3 . E3 . F2 . F2 . C3 . C3 .  D3 . D3 . A2 . A2 . G2 . G2 . E2 . E2 .',
    lead: 'A4 C5 E5 . D5 C5 A4 .  G4 A4 C5 . B4 G4 E4 .  F4 A4 C5 . A4 F4 D4 .  E4 G4 B4 . D5 B4 G4 .',
    hat: 'h . h . h . h h h . h . h . h h h . h . h . h h h . h h h h',
    drum: 'k . s . k . s . k . s . k k s . k . s . k . s . k . s s',
  },
  /* главы 3–4: быстрее, тревожнее */
  game2: {
    bpm: 146, swing: 0.05,
    bass: 'D2 D2 . A2 . D2 D2 . C2 C2 . G2 . C2 C2 .  E2 E2 . B2 . E2 E2 . A2 . A2 . G2 G2',
    lead: 'D5 . A4 D5 . F5 . D5 A4  C5 . G4 C5 . E5 . C5 G4  B4 . FS4 B4 . D5 . B4 FS4  A4 E5 D5 C5 B4 A4 G4 .',
    hat: 'h h h . h h h . h h h . h h h h h h h . h h h . h h h . h h h h',
    drum: 'k . s . k k s . k . s . k . s s k . s . k k s . k . s .',
  },
  /* глава 5: тяжело, как выход медведя */
  game3: {
    bpm: 126, swing: 0,
    bass: 'E2 . . E2 . E2 . .  E2 . . E2 . B1 . .  C2 . . C2 . C2 . .  D2 . D2 . D2 . A1 .',
    lead: 'E4 G4 . B4 . A4 G4 .  E4 . FS4 . G4 . E4 .  C4 E4 . G4 . FS4 E4 .  D4 . E4 . FS4 . G4 .',
    hat: 'h . h . h . h h h . h . h . h h h . h . h . h h h . h h . .',
    drum: 'k . . . s . . . k k . . s . . . k . . . s . . . k . s . k s k s',
  },
  /* финал: санта выходит под злой свинг */
  boss: {
    bpm: 158, swing: 0.16,
    bass: 'A2 . A2 A3 . A2 . E2  F2 . F2 F3 . F2 . C3  G2 . G2 . A2 . A2 A2  E2 . E2 . FS2 . B1 .',
    lead: 'A5 . E5 C5 A5 . C5 E5  F5 . C5 A5 F5 . A5 C5  G5 . D5 B5 G5 B5 D5 G5  FS5 A5 . E5 . B4 . FS4 .',
    hat: 'h h . h h h . h h h . h h h . h h h . h h h . h h h . h h . h',
    drum: 'k . s . k s s . k . s . k . s s k . s . k s s . k . s . s s k s',
  },
};

const JINGLES = {
  win: { bpm: 150, bass: 'A2 . . . D3 . . . E3 . . . A2 . . .',
         lead: 'A4 C5 E5 A5 G5 E5 C5 A4  D5 F5 A5 G5 E5 D5 C5 .',
         hat: 'h h h h h h h h', drum: 'k . s . k . s s k . s . k s s s' },
  lose: { bpm: 96, bass: 'F3 . . . E3 . . . D3 . . . A2 . . .',
          lead: 'C4 . B3 . A3 . G3 . F3 . . . A2 . . .',
          hat: '- -', drum: 'k . . . s . . . k . . . . . . .' },
  /* церемония: фанфара чемпиона */
  ceremony: { bpm: 120, bass: 'D3 . . . G2 . . . A2 . . . D2 . . .  D3 . . . D3 . . . G2 . . . D2 . . .',
              lead: 'FS4 . A4 . D5 . A4 .  B4 . A4 . G4 . FS4 .  G4 . A4 . B4 . D5 .  E5 . D5 . B4 . A4 .  D6 . . . . . . .',
              hat: 'h . h . h . h h h . h . h . h h', drum: 'k . s . k . s . k . s . k k s . k . s . k . s . s s k s s s s s' },
  check: { bpm: 170, bass: 'E3 . . .', lead: 'E4 G4 B4 .', hat: 'h . h .', drum: 'k . s .' },
};

let ctx = null, master = null;
const CH = { loop: { def: null, kind: 'loop', step: 0, nextT: 0, iv: null, tr: 0, rate: 1 },
             one: { kind: 'one', def: null, step: 0, nextT: 0, iv: null, tr: 0, rate: 1 } };
let muted = false;

function ensure() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.17;
  master.connect(ctx.destination);
  return true;
}

function tone(t0, f0, dur, type, vol, slideTo) {
  if (!f0 || dur <= 0) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

function noise(t0, dur, vol, hp, lp) {
  if (dur <= 0) return;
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

/* мяч об ладонь/пол: короткий гулкий «бум» со спадом */
function bounce(t0, vol, pitch) {
  tone(t0, 180 * (pitch || 1), 0.08, 'sine', vol * 0.8, 60 * (pitch || 1));
  noise(t0, 0.035, vol * 0.35, 900, 5200);
}

/* свисток: два коротких «пискающих» тона с вибрато-шумом */
function whistle(t0, n) {
  for (let i = 0; i < n; i++) {
    const t = t0 + i * 0.13;
    tone(t, 2100, 0.1, 'sine', 0.3);
    tone(t, 2760, 0.1, 'sine', 0.18);
    noise(t, 0.1, 0.06, 1800);
  }
}

/* «метла» трибун: одобрительный гул */
function crowd(t0, dur, vol) {
  noise(t0, dur, vol, 300, 1400);
  tone(t0, 220 + Math.random() * 60, dur * 0.8, 'triangle', vol * 0.25, 180);
}

function playStep(def, i, t0, tr, spb0, opt) {
  const spb = spb0 || 60 / def.bpm / 4;
  const pick = function (s) { if (!s) return '-'; const a = s.split(/\s+/); return a[i % a.length]; };
  const swing = def.swing || 0;
  const off = (i % 2 === 1) ? spb * swing : 0;
  const b = pick(def.bass), l = pick(def.lead), dl = pick(def.drum), ht = def.hat ? pick(def.hat) : '-';
  if (b !== '-' && b !== '.') { const s = semiOf(b); tone(t0, freq(s + tr), spb * 1.7, 'triangle', 0.55); }
  if (l !== '-' && l !== '.') { const s = semiOf(l); tone(t0 + off, freq(s + tr), spb * 1.3, 'square', 0.17); }
  if (ht !== '-' && ht !== '.') noise(t0 + off, 0.02, 0.06, 7000);
  if (opt && opt.skipDrum) return;
  if (dl === 'k') tone(t0, 150, 0.09, 'sine', 0.6, 42);
  else if (dl === 's') noise(t0, 0.07, 0.24, 1800);
  else if (dl === 'h') noise(t0, 0.03, 0.1, 6500);
}

function schedule(ch) {
  if (!ch.def) return;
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
    if (this.ready) return;
    if (!ensure()) return;
    this.ready = true;
    if (!muted && ctx.state === 'suspended') ctx.resume();
  },
  play(name, opts) {
    if (!ensure()) return;
    if (!muted && ctx.state === 'suspended') ctx.resume();
    const isLoop = !!TRACKS[name];
    const def = TRACKS[name] || JINGLES[name];
    if (!def) return;
    const ch = isLoop ? CH.loop : CH.one;
    if (isLoop && ch.def === def && (!opts || (!opts.bpm && opts.tr === undefined))) return;
    start(ch, def, isLoop ? 'loop' : 'one', opts);
  },
  stop() { stop(CH.loop); },
  setMuted(on) {
    if (!ctx) return;
    muted = on;
    if (on) setTimeout(() => { if (muted && ctx.state === 'running') ctx.suspend(); }, 150);
    else if (ctx.state === 'suspended') ctx.resume();
  },
  isMuted() { return muted; },
  sfx(name, pitch) {
    if (!ensure()) return;
    if (!muted && ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime, p = pitch || 1;
    switch (name) {
      case 'dribble': bounce(t, 0.3, p); break;
      case 'charge':  tone(t, 220 * p, 0.07, 'square', 0.12, 320 * p); break;
      case 'shoot':   tone(t, 400 * p, 0.14, 'sine', 0.25, 900 * p); break;
      case 'swish':   noise(t, 0.16, 0.3, 2600, 9000); tone(t + 0.02, 900 * p, 0.2, 'triangle', 0.2, 1500 * p); crowd(t, 0.5, 0.3); break;
      case 'bank':    tone(t, 300 * p, 0.09, 'square', 0.3, 180 * p); noise(t, 0.05, 0.2, 800); tone(t + 0.09, 660 * p, 0.12, 'triangle', 0.18, 990 * p); break;
      case 'rim':     tone(t, 520 * p, 0.12, 'square', 0.24, 380 * p); noise(t, 0.06, 0.15, 2000); break;
      case 'block':   noise(t, 0.12, 0.45, 400, 3000); tone(t, 160 * p, 0.12, 'sawtooth', 0.3, 70 * p); break;
      case 'steal':   tone(t, 800 * p, 0.08, 'square', 0.25, 1600 * p); bounce(t + 0.08, 0.35, 1.4); break;
      case 'whistle': whistle(t, 2); break;
      case 'whistle1':whistle(t, 1); break;
      case 'score':   tone(t, 660 * p, 0.09, 'square', 0.3); tone(t + 0.09, 880 * p, 0.09, 'square', 0.3); tone(t + 0.18, 1320 * p, 0.16, 'square', 0.3); break;
      case 'heat':    tone(t, 500, 0.3, 'sawtooth', 0.22, 1500); noise(t, 0.3, 0.15, 900, 5000); break;
      case 'select':  tone(t, 760, 0.05, 'square', 0.24); break;
      case 'start':   tone(t, 350, 0.08, 'square', 0.3); tone(t + 0.08, 520, 0.08, 'square', 0.3); tone(t + 0.16, 780, 0.16, 'square', 0.3); break;
      case 'win':     whistle(t, 1); crowd(t + 0.1, 1.2, 0.5); break;
      case 'buzzer':  tone(t, 220, 0.7, 'square', 0.4, 200); tone(t, 223, 0.7, 'square', 0.4, 202); break;
      case 'dash':    noise(t, 0.1, 0.2, 500, 4000); break;
      case 'fanfare': crowd(t, 1.5, 0.5); break;
      case 'point':   tone(t, 880 * p, 0.07, 'square', 0.24); break;
      case 'firework':noise(t, 0.3, 0.4, 400); tone(t, 900, 0.3, 'square', 0.2, 2400); break;
    }
  },
};
})();
