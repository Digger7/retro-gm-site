/* ═══════════════════════════════════════════════════════════════
    «НОВОГОДНЯЯ КАРТОШКА» — оригинальный чиптюн и эффекты.
    WebAudio: квадрат/треугольник/шум, секвенсор с lookahead-планированием.
    Три looping-трека (title, level, boss) + джинглы (win, over, door,
    oneUp) + набор эффектов. Всё оригинальное, без семлов.
    ═══════════════════════════════════════════════════════════════ */
(function () {
'use strict';

const NOTE = {
  C: 0, CS: 1, D: 2, DS: 3, E: 4, F: 5, FS: 6, G: 7, GS: 8, A: 9, AS: 10, B: 11,
};
function f(n) {                        // «C4» → 261.63 Гц
  const m = /^([A-G]S?)(\d)$/.exec(n);
  if (!m) return 0;
  const semi = NOTE[m[1]] + (parseInt(m[2], 10) + 1) * 12;
  return 440 * Math.pow(2, (semi - 69) / 12);
}

/* ── трек: bpm + партии по 16-м нотам ─────────────────────────
   Партия — строка из токенов через пробел: нота, «-» (пауза),
   «.» (продолжение предыдущей). */
const TRACKS = {
  title: {
    bpm: 96,
    bass: 'A2 . . . E2 . . . F2 . . . C3 . . .  A2 . . . E2 . . . G2 . . . E2 . . .',
    lead: 'A4 . C5 . E5 . C5 . A4 . E4 . C5 . E5 .  F4 . A4 . C5 . A4 . F4 . C5 . E5 . C5 .',
    drum: 'k . h . s . h . k . h . s . h h',
  },
  level: {
    bpm: 140,
    bass: 'A2 A2 . A2 C3 . A2 . F2 F2 . F2 A2 . F2 .  G2 G2 . G2 B2 . G2 . E2 E2 . E2 G2 . E2 .',
    lead: 'E5 . A5 . C6 . A5 . E5 . C5 . A4 . C5 .  D5 . B5 . D6 . B5 . G5 . D5 . B4 . D5 .  E5 . C6 . E6 . C6 . A5 . E5 . C5 . E5 .',
    drum: 'k . h . s . h . k . h . s . h h',
  },
  boss: {
    bpm: 168,
    bass: 'D2 D2 D3 D2 F2 F3 F2 F3  DS2 DS2 DS3 DS2 GS2 GS3 GS2 GS3  A2 A2 A3 A2 CS3 CS3 CS3 CS3  D2 D2 D3 D2 F3 . F3 .  DS2 DS2 DS3 DS2 A2 . A2 .  D3 . D3 . A2 . A2 .  D2 . D2 . D3 . D3 .',
    lead: 'D5 . F5 . A5 . F5 . D5 . A4 . D5 . F5 .  DS5 . GS5 . B5 . GS5 . DS5 . B4 . DS5 . GS5 .  A4 . CS5 . E5 . CS5 . A4 . E5 . A5 . CS6 .  D5 . F5 . A5 . D6 . A5 . F5 . D5 . A4 . D5 .',
    drum: 'k . k . s . h . k . k . s . h h',
  },
};

/* джинглы: сыгрываются один раз (не зациклены) */
const JINGLES = {
  win:   { bpm: 150, bass: 'C3 . . . G3 . . . C4 . . . G3 . . .', lead: 'C5 . E5 . G5 . C6 . G5 . E5 . G5 . C6 . . .', drum: 'k . h . s . h . k . h . s . h h' },
  over:  { bpm: 90,  bass: 'A2 . . . E2 . . . F2 . . . C2 . . .', lead: 'A4 . . . E4 . . . F4 . . . C4 . . .', drum: 'k . . . s . . .' },
  door:  { bpm: 180, bass: 'C3 . . .', lead: 'C5 E5 G5 C6 . . . .', drum: 'k . . .' },
  oneUp: { bpm: 180, bass: 'G2 . . .', lead: 'E5 G5 E6 G6 . . . .', drum: 'k . . .' },
};

let ctx = null, master = null;
let cur = null;                 // {def, kind:'loop'|'one'}
let step = 0, nextT = 0;
let timer = null;
let muted = false;

function ensure() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.16;
  master.connect(ctx.destination);
  return true;
}

function tone(t0, freq, dur, type, vol, slideTo) {
  if (!freq || dur <= 0) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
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

function playStep(def, i, t0) {
  const spb = 60 / def.bpm / 4;                 // длительность 16-й
  const bassT = def.bass.split(/\s+/), leadT = def.lead.split(/\s+/), drumT = def.drum.split(/\s+/);
  const b = bassT[i % bassT.length], l = leadT[i % leadT.length], d = drumT[i % drumT.length];
  if (b !== '-' && b !== '.') tone(t0, f(b), spb * 1.8, 'triangle', 0.5);
  if (l !== '-' && l !== '.') tone(t0, f(l), spb * 1.6, 'square', 0.22);
  if (d === 'k') { tone(t0, 150, 0.09, 'sine', 0.6, 40); }
  else if (d === 's') noise(t0, 0.07, 0.25, 1800);
  else if (d === 'h') noise(t0, 0.03, 0.12, 6000);
}

function schedule() {
  if (!cur) return;
  const def = cur.def;
  const spb = 60 / def.bpm / 4;
  while (nextT < ctx.currentTime + 0.12) {
    playStep(def, step, nextT);
    nextT += spb;
    step++;
    const total = Math.max(def.bass.split(/\s+/).length, def.lead.split(/\s+/).length, def.drum.split(/\s+/).length);
    if (cur.kind === 'one' && step >= total) { stop(); return; }
  }
}

function stop() {
  if (timer) { clearInterval(timer); timer = null; }
  cur = null;
}

window.SND = {
  ready: false,
  init() {
    if (this.ready) return;
    if (!ensure()) return;
    this.ready = true;
    if (!muted && ctx.state === 'suspended') ctx.resume();
  },
  play(name) {
    if (!ensure()) return;
    if (!muted && ctx.state === 'suspended') ctx.resume();
    stop();
    const def = TRACKS[name] || JINGLES[name];
    if (!def) return;
    cur = { def, kind: TRACKS[name] ? 'loop' : 'one' };
    step = 0;
    nextT = ctx.currentTime + 0.05;
    schedule();
    timer = setInterval(schedule, 40);
  },
  stop() { stop(); },
  /* пауза/свёрнутая вкладка: заморозить AudioContext, а не глушить тишиной.
     suspend откладываем — иначе обрывок «пауза» не успевает сыграть. */
  setMuted(on) {
    if (!ctx) return;
    muted = on;
    if (on) setTimeout(() => { if (muted && ctx.state === 'running') ctx.suspend(); }, 150);
    else if (ctx.state === 'suspended') ctx.resume();
  },
  /* ── эффекты ── */
  sfx(name) {
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    switch (name) {
      case 'jump':    tone(t, 300, 0.14, 'square', 0.3, 700); break;
      case 'stomp':   noise(t, 0.08, 0.4, 400); tone(t, 220, 0.12, 'square', 0.35, 90); break;
      case 'splat':   noise(t, 0.16, 0.45, 900); tone(t, 500, 0.1, 'square', 0.25, 120); break;
      case 'throw':   tone(t, 200, 0.12, 'square', 0.22, 480); break;
      case 'shoot':   tone(t, 560, 0.09, 'square', 0.24, 190); break;
      case 'dash':    noise(t, 0.14, 0.28, 400); tone(t, 110, 0.16, 'sawtooth', 0.3, 320); break;
      case 'bigjump': tone(t, 150, 0.2, 'square', 0.32, 430); break;
      case 'roar':    tone(t, 95, 0.5, 'sawtooth', 0.34, 45); noise(t, 0.5, 0.16, 200); break;
      case 'hurt':    tone(t, 400, 0.25, 'square', 0.4, 90); noise(t, 0.1, 0.2, 600); break;
      case 'pickup':  tone(t, 660, 0.07, 'square', 0.3); tone(t + 0.07, 990, 0.1, 'square', 0.3); break;
      case 'bosshit': noise(t, 0.1, 0.5, 300); tone(t, 160, 0.18, 'square', 0.45, 60); break;
      case 'bossdie': noise(t, 0.6, 0.6, 200); tone(t, 200, 0.7, 'square', 0.4, 40); break;
      case 'door':    tone(t, 400, 0.1, 'square', 0.3); tone(t + 0.1, 600, 0.1, 'square', 0.3); tone(t + 0.2, 800, 0.16, 'square', 0.3); break;
      case 'pause':   tone(t, 500, 0.06, 'square', 0.25); break;
      case 'select':  tone(t, 700, 0.05, 'square', 0.25); break;
      case 'start':   tone(t, 350, 0.08, 'square', 0.3); tone(t + 0.08, 520, 0.08, 'square', 0.3); tone(t + 0.16, 700, 0.14, 'square', 0.3); break;
    }
  },
};
})();