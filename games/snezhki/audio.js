/* ═══════════════════════════════════════════════════════════════
    «СНЕЖКИ! БИТВА ЗА ПОДАРКИ» — оригинальный чиптюн и эффекты.

    WebAudio: квадрат/треугольник/пила/шум, секвенсор с lookahead.
    Пять looping-треков (title, snow, hunt, chase, boss) с транспортом
    и сменой темпа по главам, пять джинглов и набор эффектов.
    Колокола (bell) — треугольник в высокой октаве с коротким спадом:
    тот самый новогодний «гиммел»-звон, без единого сэмпла.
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

/* Партия — токены через пробел: нота, «-» пауза, «.» тянуть предыдущую. */
const TRACKS = {
  /* титул: вальс-хоровод, спокойный и холодный */
  title: {
    bpm: 100, swing: 0,
    bass: 'D3 . . . A2 . . . Bb2 . . . F2 . . .  G2 . . . D2 . . . A2 . . . A2 . . .',
    lead: 'D5 . F5 . A5 . F5 . D5 . . . Bb4 . D5 . F5 . . .  C5 . D5 . F5 . D5 . Bb4 . . . A4 . Bb4 . D5 . . .',
    bell: '- - - - A5 - - - F5 - - - - - - -  - - - - D5 - - - - - - - G5 - - - -',
    drum: 'k . h . s . h . k . h . s . h h',
  },
  /* главы 1–2: снег идёт, волки голодные — мажорное brodway-настроение */
  snow: {
    bpm: 128, swing: 0,
    bass: 'D2 . D2 . G2 . G2 . A2 . A2 . D2 . C2 .  Bb1 . Bb1 . F2 . F2 . G2 . G2 . A2 . A2 .',
    lead: 'D4 F4 A4 . G4 F4 D4 . Bb3 D4 F4 . A4 . G4 .  F4 A4 Bb4 . A4 F4 D4 . F4 G4 A4 . D5 . Bb4 .',
    bell: '- - - - D6 - - - - - - - A5 - - -  - - - - F5 - - - - - - - G5 - - -',
    drum: 'k . h . s . h . k . k . s . h h',
  },
  /* главы 3–5: быстрее, минор, река и пещеры */
  hunt: {
    bpm: 144, swing: 0,
    bass: 'A2 . A2 . E2 . E2 . F2 . F2 . C3 . C3 .  G2 . G2 . D3 . D3 . E2 . E2 . E2 . G2 .',
    lead: 'A4 . C5 . E5 . C5 . A4 . G4 . A4 . C5 .  D5 . B4 . D5 . G5 . E5 . D5 . B4 . A4 .  G4 . A4 . B4 . D5 . E5 . D5 . B4 . G4 .',
    bell: '- - - - E6 - - - - - - - C6 - - -  - - - - D6 - - - B5 - - - - - - -',
    drum: 'k . h . s . h . k . h . s . h . k h',
  },
  /* главы 6–8: погоня, помпезно и зло */
  chase: {
    bpm: 160, swing: 0,
    bass: 'E2 E2 . E2 G2 . E2 . C2 C2 . C2 D2 . D2 .  B1 B1 . B1 D2 . D2 . E2 . E2 . E2 G2 A2 A2',
    lead: 'E5 . G5 . B5 . G5 . E5 . B4 . E5 . G5 .  C5 . E5 . G5 . E5 . D5 . B4 . D5 . G5 .  A4 . C5 . E5 . C5 . B4 . G4 . B4 . E5 .',
    bell: '- - - - B5 - - - - - - - G5 - - -  - - - - E6 - - - - - - - D6 - - -',
    drum: 'k . k . s . h h k . k . s . h h',
  },
  /* босс: тяжёлый, триолитовый бас и хоровод полутонов */
  boss: {
    bpm: 168, swing: 0,
    bass: 'D2 D2 D3 D2 F2 F3 F2 F3  Bb1 Bb1 Bb2 Bb1 D2 D3 D2 D3  A1 A1 A2 A1 C2 C3 C2 C3  D2 D2 D3 D2 F2 . G2 .',
    lead: 'D5 F5 A5 F5 D5 A4 D5 F5  Bb4 D5 F5 D5 Bb4 F4 Bb4 D5  A4 C5 E5 C5 A4 E5 A4 C5  D5 F5 A5 Bb5 A5 F5 D5 .',
    bell: '- - - - A5 - - F5 - - - - D6 - - -  - - - - G5 - - E5 - - - - C6 - - -',
    drum: 'k . k . s . k . k . k . s . s s',
  },
};

const JINGLES = {
  /* глава пройдена */
  clear: { bpm: 150, bass: 'D3 . . . G3 . . . A3 . . . D3 . . .', lead: 'D5 F5 A5 D6 C6 A5 F5 D5 G5 Bb5 A5 G5 F5 D5 A4 D5', bell: '- - - - D6 - - - - - - - A5 - - -', drum: 'k . h . s . h . k . h . s . h h' },
  /* финал: большой новогодний фанфар */
  win: { bpm: 120, bass: 'C3 . . . G2 . . . A2 . . . F2 . . .  C3 . . . C3 . . . G2 . . . C2 . . .',
         lead: 'E5 . G5 . C6 . G5 . A5 . C6 . E6 . . .  D6 . C6 . G5 . E5 . F5 . G5 . C6 . . .',
         bell: 'C6 - - - E6 - - - G6 - - - C7 - - -  B5 - - - C6 - - - E6 - - - G6 - - -',
         drum: 'k . h . s . h . k . h . s . s s k . h . s . h . k h s . s s s s' },
  over: { bpm: 92, bass: 'A2 . . . E2 . . . F2 . . . C2 . . .', lead: 'A4 . . . E4 . . . F4 . . . C4 . . .', bell: '- - - -', drum: 'k . . . s . . .' },
  /* кладём подарки в ёлку */
  bank: { bpm: 180, bass: 'G2 . . .', lead: 'B4 D5 G5 B5 . . . .', bell: 'G6 - - -', drum: 'k . h .' },
  /* пришла Снегурочка */
  sneg: { bpm: 170, bass: 'F3 . . .', lead: 'C5 E5 G5 C6 G5 E5 . .', bell: 'E6 - G6 - C7 - - -', drum: 'k . h . s . h .' },
};

let ctx = null, master = null;
/* два независимых канала: «loop» — фоновая музыка, «one» — джингл поверх неё.
   Иначе «класть подарки в ёлку» обрывало трек посреди такта. */
const CH = { loop: { def: null, kind: 'loop', step: 0, nextT: 0, iv: null, tr: 0, rate: 1 },
             one: { def: null, kind: 'one', step: 0, nextT: 0, iv: null, tr: 0, rate: 1 } };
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

function bell(t0, f0, dur, vol) {
  if (!f0 || dur <= 0) return;
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle'; o2.type = 'sine';
  o.frequency.setValueAtTime(f0, t0); o2.frequency.setValueAtTime(f0 * 2.01, t0);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); o2.connect(g); g.connect(master);
  o.start(t0); o2.start(t0); o.stop(t0 + dur + 0.02); o2.stop(t0 + dur + 0.02);
}

function noise(t0, dur, vol, hp) {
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
  if (hp) {
    const flt = ctx.createBiquadFilter();
    flt.type = 'highpass'; flt.frequency.value = hp;
    src.connect(flt); node = flt;
  }
  node.connect(g); g.connect(master);
  src.start(t0); src.stop(t0 + dur + 0.02);
}

/* «саночки»: горстка звонких шумов — фирменный звон уровня */
function bells(t0, n, vol) {
  for (let i = 0; i < n; i++) {
    tone(t0 + i * 0.022 + Math.random() * 0.01, 1800 + Math.random() * 2400, 0.09, 'sine', vol * 0.5);
  }
  noise(t0, 0.05, vol * 0.35, 5200);
}

function playStep(def, i, t0, tr, spb0) {
  const spb = spb0 || 60 / def.bpm / 4;
  const pick = function (s) { const a = s.split(/\s+/); return a[i % a.length]; };
  const b = pick(def.bass), l = pick(def.lead), dl = pick(def.drum), bl = def.bell ? pick(def.bell) : '-';
  if (b !== '-' && b !== '.') { const s = semiOf(b); tone(t0, freq(s + tr), spb * 1.8, 'triangle', 0.5); }
  if (l !== '-' && l !== '.') { const s = semiOf(l); tone(t0, freq(s + tr), spb * 1.5, 'square', 0.2); }
  if (bl !== '-' && bl !== '.') { const s = semiOf(bl); bell(t0, freq(s + tr), spb * 3.2, 0.16); }
  if (dl === 'k') tone(t0, 150, 0.09, 'sine', 0.6, 42);
  else if (dl === 's') noise(t0, 0.07, 0.24, 1800);
  else if (dl === 'h') noise(t0, 0.03, 0.11, 6500);
}

function schedule(ch) {
  if (!ch.def) return;
  const def = ch.def;
  const spb = 60 / (def.bpm * ch.rate) / 4;
  while (ch.nextT < ctx.currentTime + 0.12) {
    playStep(def, ch.step, ch.nextT, ch.tr);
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

/* старт партии в своём канале; интервал на канал создаётся один раз */
function start(ch, def, kind, opts) {
  ch.def = def; ch.kind = kind;
  ch.tr = (opts && opts.tr) || 0;
  ch.rate = opts && opts.bpm ? opts.bpm / def.bpm : 1;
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
  /* opts: {bpm — свой темп трека, tr — полутон} */
  play(name, opts) {
    if (!ensure()) return;
    if (!muted && ctx.state === 'suspended') ctx.resume();
    const isLoop = !!TRACKS[name];
    const def = TRACKS[name] || JINGLES[name];
    if (!def) return;
    const ch = isLoop ? CH.loop : CH.one;
    /* тот же трек снова не перезапускаем — иначе слышен «щелчок» такта */
    if (isLoop && ch.def === def && (!opts || (!opts.bpm && opts.tr === undefined))) return;
    start(ch, def, isLoop ? 'loop' : 'one', opts);
  },
  stop() { stop(CH.loop); },
  /* пауза/свёрнутая вкладка: замораживаем AudioContext, а не глушим тишиной */
  setMuted(on) {
    if (!ctx) return;
    muted = on;
    if (on) setTimeout(() => { if (muted && ctx.state === 'running') ctx.suspend(); }, 150);
    else if (ctx.state === 'suspended') ctx.resume();
  },
  isMuted() { return muted; },
  sfx(name) {
    if (!ensure()) return;
    if (!muted && ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime;
    switch (name) {
      case 'shoot':   tone(t, 620, 0.07, 'square', 0.2, 240); noise(t, 0.04, 0.1, 4200); break;
      case 'hit':     noise(t, 0.07, 0.3, 1500); tone(t, 300, 0.06, 'square', 0.2, 150); break;
      case 'kill':    noise(t, 0.16, 0.4, 900); tone(t, 480, 0.18, 'square', 0.28, 90); break;
      case 'howl':    tone(t, 300, 0.5, 'sawtooth', 0.24, 190); tone(t + 0.4, 200, 0.5, 'sawtooth', 0.22, 120); break;
      case 'yip':     tone(t, 900, 0.1, 'square', 0.22, 1500); tone(t + 0.1, 700, 0.09, 'square', 0.18, 400); break;
      case 'grunt':   tone(t, 140, 0.22, 'sawtooth', 0.32, 80); break;
      case 'steal':   tone(t, 700, 0.12, 'square', 0.24, 1400); bells(t + 0.1, 3, 0.1); break;
      case 'gift':    tone(t, 880, 0.06, 'square', 0.26); tone(t + 0.06, 1320, 0.09, 'square', 0.26); break;
      case 'biggift': bell(t, 1320, 0.3, 0.2); bell(t + 0.09, 1760, 0.3, 0.18); break;
      case 'bank':    bells(t, 6, 0.22); tone(t, 520, 0.14, 'triangle', 0.28, 1040); break;
      case 'unfreeze':noise(t, 0.2, 0.35, 800); tone(t, 260, 0.24, 'square', 0.24, 900); break;
      case 'hurt':    tone(t, 420, 0.22, 'square', 0.38, 90); noise(t, 0.1, 0.22, 700); break;
      case 'pickup':  tone(t, 660, 0.06, 'square', 0.28); tone(t + 0.06, 990, 0.09, 'square', 0.28); break;
      case 'blizzard':noise(t, 0.7, 0.5, 260); tone(t, 120, 0.7, 'sawtooth', 0.3, 70); bell(t + 0.1, 1046, 0.5, 0.2); break;
      case 'snegcome':bells(t, 9, 0.3); tone(t, 660, 0.2, 'triangle', 0.24, 1320); break;
      case 'dash':    noise(t, 0.14, 0.24, 400); tone(t, 120, 0.16, 'sawtooth', 0.26, 320); break;
      case 'bossroar':tone(t, 95, 0.6, 'sawtooth', 0.36, 44); noise(t, 0.6, 0.18, 180); break;
      case 'bosshit': noise(t, 0.1, 0.45, 320); tone(t, 170, 0.16, 'square', 0.4, 62); break;
      case 'bossdie': noise(t, 0.8, 0.6, 160); tone(t, 220, 0.9, 'square', 0.4, 38); bells(t + 0.5, 8, 0.3); break;
      case 'pause':   tone(t, 500, 0.06, 'square', 0.24); break;
      case 'select':  tone(t, 760, 0.05, 'square', 0.24); break;
      case 'start':   tone(t, 350, 0.08, 'square', 0.3); tone(t + 0.08, 520, 0.08, 'square', 0.3); tone(t + 0.16, 780, 0.16, 'square', 0.3); break;
      case 'life':    tone(t, 520, 0.1, 'square', 0.3); tone(t + 0.1, 780, 0.1, 'square', 0.3); tone(t + 0.2, 1040, 0.2, 'square', 0.3); break;
      case 'firework':noise(t, 0.3, 0.4, 400); tone(t, 900, 0.3, 'square', 0.2, 2400); bells(t + 0.1, 5, 0.2); break;
    }
  },
};
})();
