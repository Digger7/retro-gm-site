/* ═══════════════════════════════════════════════════════════════
    «ХОККЕЙ: ЛЕДОВАЯ БИТВА» — движок: хоккеисты, шайба, вратари, ИИ.
    Все функции работают с глобальным состоянием G (объявлено в game.js).
    ═══════════════════════════════════════════════════════════════ */
'use strict';

function makeSkater(team, idx, role) {
  return {
    team, idx, role, gk: false,
    x: 0, y: 0, vx: 0, vy: 0, dir: team === 'red' ? 0 : Math.PI,
    stunT: 0, checkT: 0, checkCd: 0, checkTryT: 0, checkHit: false,
    windup: 0, windPower: 0, windAim: 'up', thinkT: 0,
    shotCd: 0, holdT: 0, holdCd: 0, shotAnim: 0, celebrate: 0,
  };
}

function makeGoalie(team) {
  const par = team === 'red' ? PHYS.gkRed : PHYS.gkBlueDefault;
  return {
    team, idx: 3, role: 'G', gk: true,
    x: team === 'red' ? RINK.GL + PHYS.gkDepth : RINK.GR - PHYS.gkDepth, y: CY,
    vx: 0, vy: 0, dir: team === 'red' ? 0 : Math.PI,
    stunT: 0, checkT: 0, checkCd: 0, checkTryT: 0, checkHit: false,
    windup: 0, windPower: 0, windAim: 'up', thinkT: 0,
    shotCd: 0, holdT: 0, holdCd: 0, shotAnim: 0, celebrate: 0,
    speed: par.speed, react: par.react, reach: par.reach, clearDelay: par.clearDelay,
    reactT: 0, seen: false, trackY: CY, diveT: 0,
  };
}

function applyDifficultyToBlueGk() {
  const gk = G.gk.blue, par = LEVELS[G.diffIndex].gk;
  gk.speed = par.speed; gk.react = par.react; gk.reach = par.reach; gk.clearDelay = par.clearDelay;
}

function allSkaters() {
  return [G.red[0], G.red[1], G.red[2], G.blue[0], G.blue[1], G.blue[2]];
}

const HOME = {
  red: [[372, 270], [300, 188], [190, 340]],
  blue: [[428, 270], [500, 352], [610, 200]],
};

function resetPositions() {
  const rh = HOME.red, bh = HOME.blue;
  for (const t of ['red', 'blue']) {
    const arr = G[t], home = t === 'red' ? rh : bh;
    for (let i = 0; i < 3; i++) {
      const s = arr[i];
      s.x = home[i][0]; s.y = home[i][1]; s.vx = 0; s.vy = 0;
      s.stunT = 0; s.checkT = 0; s.checkCd = 0; s.checkTryT = 0; s.checkHit = false;
      s.windup = 0; s.shotCd = 0; s.shotAnim = 0; s.celebrate = 0;
      s.dir = t === 'red' ? 0 : Math.PI;
    }
    const gk = G.gk[t];
    gk.x = t === 'red' ? RINK.GL + PHYS.gkDepth : RINK.GR - PHYS.gkDepth; gk.y = CY;
    gk.vx = 0; gk.vy = 0; gk.holdT = 0; gk.holdCd = 0; gk.stunT = 0;
    gk.windup = 0; gk.celebrate = 0; gk.reactT = 0; gk.seen = false; gk.trackY = CY; gk.diveT = 0;
    gk.dir = t === 'red' ? 0 : Math.PI;
  }
  const rp = PHYS.gkRed, rg = G.gk.red;
  rg.speed = rp.speed; rg.react = rp.react; rg.reach = rp.reach; rg.clearDelay = rp.clearDelay;
  applyDifficultyToBlueGk();
}

function resetFaceoff(t) {
  resetPositions();
  const p = G.puck;
  p.mode = 'dead'; p.owner = null; p.x = CX; p.y = CY; p.vx = 0; p.vy = 0;
  p.isShot = false; p.isPass = false; p.passTo = null; p.noPickT = 0;
  p.lastShooter = null; p.lastTouch = null; p.trail = []; p.power = 0; p.originX = CX; p.originY = CY;
  G.faceoffT = t === undefined ? PHYS.faceoffT : t;
  G.active = 0; G.charging = false; G.charge = 0; G.aim = 'mid'; G.switchCd = 0;
  G.pickCd = { red: 0, blue: 0 };
  G.brain.passCd = rndRange(1.2, 2.0); G.brain.shootCd = 0.8;
  const first = LEVELS[G.diffIndex];
  G.brain.passCd = Math.max(G.brain.passCd, first.passCd[0] * 0.8);
}

function dropPuck() {
  const p = G.puck;
  p.mode = 'loose'; p.owner = null;
  p.x = CX; p.y = CY;
  p.vx = rndRange(-46, 46); p.vy = rndRange(-58, 58);
  p.isShot = false; p.isPass = false; p.passTo = null; p.noPickT = 0;
  p.lastShooter = null; p.lastTouch = null; p.trail = [];
  p.power = 0; p.originX = CX; p.originY = CY;
  addRing(CX, CY, '#eaf8ff', 26, 0.42);
  addSpray(CX, CY, 0, 8, '#eaf8ff');
  playSfx('drop', 1);
}

/* ── ограничение движения по катку ──────────────────────────── */
/* Возвращает нормаль столкновения (nx, ny), направленную внутрь, или null. */
function clampRinkPoint(o, r, bounce, rest) {
  const IL = RINK.IL, IR = RINK.IR, IT = RINK.IT, IB = RINK.IB, RC = RINK.rc;
  const minX = IL + r, maxX = IR - r, minY = IT + r, maxY = IB - r;
  const cxl = IL + RC, cxr = IR - RC, cyt = IT + RC, cyb = IB - RC, rc = RC - r;
  let nx = 0, ny = 0, hit = false;
  if (o.x >= cxl && o.x <= cxr) {
    if (o.y < minY) { o.y = minY; ny = 1; hit = true; }
    else if (o.y > maxY) { o.y = maxY; ny = -1; hit = true; }
  } else if (o.y >= cyt && o.y <= cyb) {
    if (o.x < minX) { o.x = minX; nx = 1; hit = true; }
    else if (o.x > maxX) { o.x = maxX; nx = -1; hit = true; }
  } else {
    const ccx = o.x < cxl ? cxl : cxr, ccy = o.y < cyt ? cyt : cyb;
    const dx = o.x - ccx, dy = o.y - ccy, d = Math.hypot(dx, dy);
    if (d > rc && d > 0.0001) {
      nx = dx / d; ny = dy / d;
      o.x = ccx + nx * rc; o.y = ccy + ny * rc; hit = true;
      if (o.vx !== undefined) {
        if (bounce) {
          const vn = o.vx * nx + o.vy * ny;
          if (vn < 0) { o.vx -= (1 + rest) * vn * nx; o.vy -= (1 + rest) * vn * ny; }
        } else {
          const vn = o.vx * nx + o.vy * ny;
          if (vn > 0) { o.vx -= vn * nx; o.vy -= vn * ny; }
        }
      }
      return hit ? [nx, ny] : null;
    }
  }
  if (hit && o.vx !== undefined) {
    if (bounce) {
      const vn = o.vx * nx + o.vy * ny;
      if (vn < 0) { o.vx -= (1 + rest) * vn * nx; o.vy -= (1 + rest) * vn * ny; }
    } else {
      const vn = o.vx * nx + o.vy * ny;
      if (vn > 0) { o.vx -= vn * nx; o.vy -= vn * ny; }
    }
  }
  return hit ? [nx, ny] : null;
}

/* Хоккеисты не заезжают в створ ворот (сетка) и в свои ворота. */
function keepOutOfNets(o, r) {
  const lim = RINK.mouth + r + 2;
  if (Math.abs(o.y - CY) < lim) {
    if (o.x < RINK.GL + r) { o.x = RINK.GL + r; if (o.vx < 0) o.vx = 0; }
    if (o.x > RINK.GR - r) { o.x = RINK.GR - r; if (o.vx > 0) o.vx = 0; }
  }
}

function clampSkater(sk) {
  clampRinkPoint(sk, PHYS.skR, false);
  keepOutOfNets(sk, PHYS.skR);
  /* вратарская зона: полевые не заезжают в полукруг перед воротами */
  const minR = RINK.crease + PHYS.skR;
  for (const gx of [RINK.GL, RINK.GR]) {
    const dx = sk.x - gx, dy = sk.y - CY, d = Math.hypot(dx, dy);
    if (d < minR) {
      let nx, ny;
      if (d < 0.001) { nx = gx === RINK.GL ? 1 : -1; ny = 0; }
      else { nx = dx / d; ny = dy / d; }
      sk.x = gx + nx * minR; sk.y = CY + ny * minR;
      const vn = sk.vx * nx + sk.vy * ny;
      if (vn < 0 && sk.vx !== undefined) { sk.vx -= vn * nx; sk.vy -= vn * ny; }
    }
  }
}

function steer(sk, dx, dy, speed, acc, dt) {
  const len = Math.hypot(dx, dy);
  let tvx = 0, tvy = 0;
  if (len > 0.001) {
    const k = Math.min(1, len) * speed / len;
    tvx = dx * k; tvy = dy * k;
  }
  const rate = (len > 0.001 ? acc : acc * 1.35) * dt;
  let ddx = tvx - sk.vx, ddy = tvy - sk.vy;
  const dl = Math.hypot(ddx, ddy);
  if (dl > rate && dl > 0.0001) { ddx *= rate / dl; ddy *= rate / dl; }
  sk.vx += ddx; sk.vy += ddy;
}

function steerTo(sk, tx, ty, speed, acc, dt, arrive) {
  const dx = tx - sk.x, dy = ty - sk.y, d = Math.hypot(dx, dy);
  if (d < (arrive || 8)) { steer(sk, 0, 0, 0, acc, dt); return; }
  let sp = speed;
  if (arrive && d < 44) sp = Math.max(speed * 0.35, speed * d / 44);
  steer(sk, dx, dy, sp, acc, dt);
}

/* ── владение, броски, пасы ─────────────────────────────────── */
function releaseOwner(sk) {
  const p = G.puck;
  if (p.owner === sk) p.owner = null;
  if (sk.team === 'red' && sk.idx === G.active) { G.charging = false; G.charge = 0; }
  sk.windup = 0;
}

function switchActive(idx, silent, auto) {
  if (idx < 0 || idx > 2) return;
  if (idx === G.active && !G.charging) return;
  G.active = idx;
  G.charging = false; G.charge = 0;
  if (!silent) playSfx('switch', auto ? 0.85 : 1.0);
  if (auto) G.switchCd = 0.9;
}

function shootPuck(sk, power, aim, opts) {
  const p = G.puck, team = sk.team;
  opts = opts || {};
  const goalX = team === 'red' ? RINK.GR + 10 : RINK.GL - 10;
  const aimY = PHYS.aimY;
  let ty;
  if (aim === 'up') ty = CY - aimY;
  else if (aim === 'down') ty = CY + aimY;
  else ty = CY + (opts.ai ? (rnd() * 2 - 1) * 10 : 0);
  const sx = p.x, sy = p.y;
  let ang = Math.atan2(ty - sy, goalX - sx);
  if (opts.spread) ang += (rnd() * 2 - 1) * opts.spread;
  const speed = clamp(opts.speed || (team === 'red' ? 380 + power * 430 : 560 + power * 200), 240, PHYS.maxPuckSpd);
  releaseOwner(sk);
  p.x = sx; p.y = sy;
  p.vx = Math.cos(ang) * speed; p.vy = Math.sin(ang) * speed;
  p.mode = 'loose'; p.owner = null; p.isShot = true; p.isPass = false; p.passTo = null;
  p.noPickT = 0.14; p.lastShooter = sk; p.lastTouch = team; p.power = power;
  p.originX = sx; p.originY = sy; p.shotT = 0;
  G.stats.shots[team]++;
  sk.shotAnim = 0.2;
  G.flash = Math.max(G.flash, 0.08);
  shake(power > 0.6 ? 3.2 : 1.8);
  addSpray(p.x, p.y, ang, power > 0.6 ? 8 : 5, '#eef9ff');
  if (power > 0.55 || speed > 640) playSfx('slap', 0.9 + rnd() * 0.22);
  else playSfx('shoot', 0.9 + rnd() * 0.22);
  return true;
}

function bestMate(from) {
  const team = from.team;
  const mates = (team === 'red' ? G.red : G.blue).filter((s) => s !== from && s.stunT <= 0);
  const opp = team === 'red' ? G.blue : G.red;
  const oppGk = team === 'red' ? G.gk.blue : G.gk.red;
  let best = null, bs = -1e9;
  for (const m of mates) {
    if (m.gk) continue;
    const d = dist(from.x, from.y, m.x, m.y);
    if (d < 42) continue;
    const adv = team === 'red' ? (m.x - from.x) : (from.x - m.x);
    let risk = 0;
    for (const o of opp) {
      if (o.stunT > 0) continue;
      const dd = ptSeg(o.x, o.y, from.x, from.y, m.x, m.y);
      if (dd < 32) risk += (32 - dd) * 2.0;
    }
    const dg = ptSeg(oppGk.x, oppGk.y, from.x, from.y, m.x, m.y);
    if (dg < 24) risk += (24 - dg) * 1.1;
    const ideal = 185;
    let score = adv * 0.6 - Math.abs(d - ideal) * 0.3 - risk;
    if (m.x < RINK.IL + 60 || m.x > RINK.IR - 60) score -= 25;
    if (m.team === 'red' && m.idx === 2 && from.x > RINK.GR - 260) score -= 28;
    if (score > bs) { bs = score; best = m; }
  }
  return best || mates[0] || null;
}

function passPuck(from, to, opts) {
  if (!to) return false;
  opts = opts || {};
  const p = G.puck, team = from.team;
  const d = dist(p.x, p.y, to.x, to.y);
  const speed = clamp(opts.speed || (300 + d * 0.8), 320, 580);
  const lead = opts.lead === undefined ? 0.55 : opts.lead;
  const t = d / speed;
  const tx = to.x + to.vx * t * lead, ty = to.y + to.vy * t * lead;
  let ang = Math.atan2(ty - p.y, tx - p.x);
  if (opts.err) ang += (rnd() * 2 - 1) * opts.err;
  const sx = p.x, sy = p.y;
  releaseOwner(from);
  p.x = sx; p.y = sy;
  p.vx = Math.cos(ang) * speed; p.vy = Math.sin(ang) * speed;
  p.mode = 'loose'; p.owner = null; p.isShot = false; p.isPass = true;
  p.passTo = to; p.noPickT = 0.045; p.lastShooter = from; p.lastTouch = team;
  p.power = 0; p.originX = sx; p.originY = sy; p.shotT = 0;
  p.toX = to.x; p.toY = to.y;
  G.stats.passes[team]++;
  from.shotAnim = 0.16;
  addSpray(p.x, p.y, ang, 3, '#e8f6ff');
  playSfx('pass', 0.9 + rnd() * 0.22);
  if (team === 'red' && !to.gk) switchActive(to.idx, true);
  else if (team === 'red' && to.gk) { /* вратарь отдал — остаёмся на месте */ }
  return true;
}

function playerPass() {
  const sk = G.red[G.active];
  if (sk.stunT > 0) return false;
  const p = G.puck;
  if (p.mode === 'held' && p.owner === sk) {
    const m = bestMate(sk);
    if (!m) return false;
    G.charging = false; G.charge = 0;
    return passPuck(sk, m, { speed: clamp(350 + dist(sk.x, sk.y, m.x, m.y) * 0.7, 360, 540), lead: 0.52 });
  }
  return false;
}

function playerCheck() {
  const sk = G.red[G.active];
  if (sk.stunT > 0 || sk.checkCd > 0) return false;
  const p = G.puck;
  if (p.mode === 'held' && p.owner === sk) return false;
  sk.checkT = PHYS.checkWindow; sk.checkCd = PHYS.checkCd; sk.checkHit = false;
  const mv = (typeof readMove === 'function') ? readMove() : (G.input || { x: 0, y: 0 });
  if (Math.hypot(mv.x, mv.y) > 0.2) sk.dir = Math.atan2(mv.y, mv.x);
  addSpray(sk.x, sk.y, sk.dir, 4, '#dcf3ff');
  playSfx('swish', 0.9 + rnd() * 0.25);
  return true;
}

function aiCheck(sk, target) {
  sk.checkT = PHYS.checkWindow; sk.checkHit = false;
  const L = LEVELS[G.diffIndex];
  sk.checkCd = rndRange(L.checkCd[0], L.checkCd[1]);
  sk.dir = Math.atan2(target.y - sk.y, target.x - sk.x);
  addSpray(sk.x, sk.y, sk.dir, 3, '#cfeaff');
  playSfx('swish', 0.8 + rnd() * 0.2);
}

function doHit(att, vic) {
  const p = G.puck;
  vic.stunT = Math.max(vic.stunT, PHYS.checkStun);
  vic.checkT = 0; vic.windup = 0;
  let loose = false;
  if (p.owner === vic) {
    const ang = Math.atan2(vic.y - att.y, vic.x - att.x) + (rnd() * 2 - 1) * 0.55;
    releaseOwner(vic);
    p.mode = 'loose'; p.owner = null;
    p.vx = Math.cos(ang) * rndRange(130, 190); p.vy = Math.sin(ang) * rndRange(130, 190);
    p.isShot = false; p.isPass = false; p.passTo = null; p.noPickT = 0.09;
    p.lastTouch = att.team; p.lastShooter = null;
    G.pickCd[vic.team] = 0.3; G.pickCd[att.team] = 0.08;
    loose = true;
  } else if (p.mode === 'loose') {
    const d = dist(vic.x, vic.y, p.x, p.y);
    if (d < 34) {
      const ang = Math.atan2(p.y - att.y, p.x - att.x);
      p.vx = Math.cos(ang) * 150; p.vy = Math.sin(ang) * 150;
      p.noPickT = 0.05; p.lastTouch = att.team;
    }
  }
  const ang2 = Math.atan2(vic.y - att.y, vic.x - att.x);
  vic.vx += Math.cos(ang2) * 150; vic.vy += Math.sin(ang2) * 150;
  att.checkT = 0; att.checkHit = true; att.checkCd = Math.max(att.checkCd, 0.35);
  G.stats.hits[att.team]++;
  addStars(vic.x, vic.y, att.team === 'red' ? '#ffe470' : '#9fe9ff', 11);
  addPop(att.team === 'red' ? 'СИЛОВОЙ ПРИЁМ!' : 'ПРИЁМ СИНИХ!', vic.x, vic.y - 28,
    att.team === 'red' ? '#ffe470' : '#a9ecff', 0.95);
  playSfx('hit', 0.9 + rnd() * 0.22);
  shake(7); G.flash = Math.max(G.flash, 0.16);
  if (vic.team === 'red' && vic.idx === G.active) { G.charging = false; G.charge = 0; }
  return loose;
}

function resolveChecks() {
  for (const att of allSkaters()) {
    if (att.checkT <= 0 || att.checkHit) continue;
    const opp = att.team === 'red' ? G.blue : G.red;
    for (const v of opp) {
      if (v.stunT > 0) continue;
      const dx = v.x - att.x, dy = v.y - att.y, d = Math.hypot(dx, dy);
      if (d > PHYS.checkReach + PHYS.skR) continue;
      const dot = d > 0.001 ? (dx * Math.cos(att.dir) + dy * Math.sin(att.dir)) / d : 1;
      if (d < 25 || dot > 0.1) {
        doHit(att, v);
        if (att.checkHit) return;
      }
    }
  }
}

/* ── шайба: физика, штанги, борта, голы, вратари ─────────────── */
function recordTrail(p) {
  const spd = Math.hypot(p.vx, p.vy);
  if (!p.trail) p.trail = [];
  if (spd > 170) {
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 12) p.trail.shift();
  } else if (p.trail.length) {
    p.trail.shift();
  }
}

function collidePosts(p) {
  const rr = RINK.postR + PHYS.puckR;
  for (const gx of [RINK.GL, RINK.GR]) {
    for (const s of [-1, 1]) {
      const px = gx, py = CY + s * RINK.mouth;
      const dx = p.x - px, dy = p.y - py, d = Math.hypot(dx, dy);
      if (d < rr && d > 0.001) {
        const nx = dx / d, ny = dy / d;
        p.x = px + nx * rr; p.y = py + ny * rr;
        const vn = p.vx * nx + p.vy * ny;
        if (vn < 0) {
          p.vx -= (1 + PHYS.postRest) * vn * nx;
          p.vy -= (1 + PHYS.postRest) * vn * ny;
          const spd = Math.hypot(p.vx, p.vy);
          if (spd > 90 && G.postCd <= 0) {
            G.postCd = 0.25;
            playSfx('post', 0.9 + rnd() * 0.2);
            addStars(px, py, '#fff3a0', 6);
            addPop('ШТАНГА!', px, py - 22, '#fff3a0', 0.95);
            shake(5);
          }
        }
      }
    }
  }
}

function checkGoal(p) {
  const inMouth = Math.abs(p.y - CY) < RINK.mouth - 4;
  if (!inMouth) return false;
  if (p.x - PHYS.puckR > RINK.GR + 1) { goalScored('red'); return true; }
  if (p.x + PHYS.puckR < RINK.GL - 1) { goalScored('blue'); return true; }
  return false;
}

function onBoard(p) {
  const spd = Math.hypot(p.vx, p.vy);
  if (spd > 120 && G.boardCd <= 0) {
    G.boardCd = 0.08;
    playSfx('board', clamp(0.75 + spd / 1400, 0.75, 1.3));
    addSpray(p.x, p.y, Math.atan2(p.vy, p.vx) + Math.PI, 4, '#eaf7ff');
    shake(clamp(spd / 380, 1, 4));
  }
}

function savePuck(gk, isSave) {
  const p = G.puck;
  p.owner = gk; p.mode = 'held'; p.vx = 0; p.vy = 0;
  p.isShot = false; p.isPass = false; p.passTo = null; p.noPickT = 0; p.trail = [];
  gk.holdT = gk.clearDelay; gk.holdCd = 0.4; gk.holdMax = gk.clearDelay;
  if (isSave) {
    G.stats.saves[gk.team]++;
    addStars(gk.x + (gk.team === 'red' ? 10 : -10), gk.y, '#bff0ff', 8);
    addRing(gk.x, gk.y, '#9fe8ff', 24, 0.35);
    addPop('СЕЙВ!', gk.x, gk.y - 28, gk.team === 'red' ? '#ffd84a' : '#a9ecff', 0.95);
    playSfx('save', 0.9 + rnd() * 0.2);
    shake(4);
  }
}

function goalieTouch(gk) {
  const p = G.puck;
  if (!p || p.mode !== 'loose') return;
  if (gk.holdCd > 0) return;
  const d = dist(p.x, p.y, gk.x, gk.y);
  if (d > gk.reach + PHYS.puckR + 1.2) return;
  const toward = gk.team === 'red' ? p.vx < -55 : p.vx > 55;
  const spd = Math.hypot(p.vx, p.vy);
  if (toward && (p.isShot || spd > 140)) savePuck(gk, true);
  else if (G.aiOn) savePuck(gk, false);
}

function goalieClear(gk) {
  const mates = (gk.team === 'red' ? G.red : G.blue).filter((s) => s.stunT <= 0);
  const p = G.puck;
  if (p.owner !== gk) return;
  let best = null, bs = -1e9;
  const opp = gk.team === 'red' ? G.blue : G.red;
  for (const m of mates) {
    const d = dist(gk.x, gk.y, m.x, m.y);
    let risk = 0;
    for (const o of opp) { const dd = ptSeg(o.x, o.y, gk.x, gk.y, m.x, m.y); if (dd < 28) risk += (28 - dd) * 1.8; }
    const adv = gk.team === 'red' ? m.x : -m.x;
    const score = adv * 0.55 - risk * 1.4 - Math.abs(d - 210) * 0.25;
    if (score > bs) { bs = score; best = m; }
  }
  if (!best) { best = mates[0]; }
  if (!best) { p.x = gk.x + (gk.team === 'red' ? 18 : -18); p.mode = 'loose'; p.owner = null; p.vx = gk.team === 'red' ? 240 : -240; return; }
  passPuck(gk, best, { speed: clamp(430 + dist(gk.x, gk.y, best.x, best.y) * 0.35, 450, 600), err: 0.025, lead: 0.5 });
}

function goalieParams(gk) { return gk; }

function updateGoalie(gk, dt) {
  const p = G.puck;
  if (gk.shotAnim > 0) gk.shotAnim = Math.max(0, gk.shotAnim - dt);
  if (!G.aiOn) { gk.vx = 0; gk.vy = 0; if (p.owner === gk) gk.holdT = 999; return; }
  const homeX = gk.team === 'red' ? RINK.GL + PHYS.gkDepth : RINK.GR - PHYS.gkDepth;
  const side = gk.team === 'red' ? 1 : -1;
  /* вратарь с шайбой: держит и через паузу отдаёт пас */
  if (p.mode === 'held' && p.owner === gk) {
    gk.holdT -= dt;
    if (gk.holdT <= 0) goalieClear(gk);
    gk.x += (homeX - gk.x) * Math.min(1, dt * 10);
    gk.vy = 0; gk.vx = 0;
    return;
  }
  /* вбрасывание — стоим по центру */
  if (p.mode === 'dead') {
    gk.seen = false; gk.reactT = 0; gk.diveT = 0;
    const ty = CY;
    const d = ty - gk.y, step = gk.speed * dt;
    gk.y += clamp(d, -step, step);
    gk.x += (homeX - gk.x) * Math.min(1, dt * 8);
    gk.vy = 0; gk.vx = 0;
    return;
  }
  /* входящий бросок: предсказываем точку пересечения линии ворот */
  let incoming = false, predY = CY;
  const goalLine = gk.team === 'red' ? RINK.GL : RINK.GR;
  if (p.mode === 'loose' && p.vx * side < -70) {
    /* > 0, пока шайба ещё перед линией ворот (для синих side = -1) */
    const ahead = (p.x - goalLine) * side;
    if (ahead > -4) {
      const t = (goalLine - p.x) / (p.vx || 0.001);
      if (t > 0 && t < 0.85) {
        const py = p.y + p.vy * t;
        if (Math.abs(py - CY) < RINK.mouth + 36) {
          incoming = true; predY = clamp(py, CY - 38, CY + 38);
        }
      }
    }
  }
  let targetY, speed;
  if (incoming) {
    if (!gk.seen) { gk.seen = true; gk.reactT = gk.react + rnd() * 0.03; gk.trackY = predY; gk.diveT = 0.6; }
    if (gk.reactT > 0) {
      gk.reactT -= dt;
      targetY = gk.y; speed = 0; // ещё не среагировал
    } else {
      gk.diveT = Math.max(0, gk.diveT - dt);
      targetY = gk.trackY;
      speed = gk.speed * 1.6;
    }
  } else {
    gk.seen = false; gk.reactT = 0; gk.diveT = Math.max(0, gk.diveT - dt);
    /* предугадывание: следим за шайбой в своей половине */
    const inHalf = gk.team === 'red' ? p.x < CX + 60 : p.x > CX - 60;
    const aim = inHalf ? clamp(p.y, CY - 26, CY + 26) : CY;
    const tf = gk.team === 'red' ? PHYS.gkRedTrack : PHYS.gkBlueTrack;
    targetY = CY + (aim - CY) * tf;
    speed = gk.speed;
  }
  const dy = targetY - gk.y;
  const maxStep = speed * dt;
  /* плавность: без рывков при малой разнице */
  const step = clamp(dy, -maxStep, maxStep);
  gk.vy = dt > 0 ? step / dt : 0;
  gk.y = clamp(gk.y + step, CY - 38, CY + 38);
  gk.x += (homeX - gk.x) * Math.min(1, dt * 9);
  gk.vx = 0;
}

function updatePuck(dt) {
  const p = G.puck;
  if (p.mode === 'dead') return;
  if (p.mode === 'held') return;
  p.noPickT = Math.max(0, p.noPickT - dt);
  p.shotT = (p.shotT || 0) + dt;
  const spd = Math.hypot(p.vx, p.vy);
  if (spd > 0) {
    let ns = spd * Math.exp(-PHYS.puckFric * dt) - PHYS.puckLin * dt;
    if (ns < 0) ns = 0;
    if (ns < 9 && !p.isShot && !p.isPass) ns = 0;
    const k = ns / spd;
    p.vx *= k; p.vy *= k;
  }
  p.x += p.vx * dt; p.y += p.vy * dt;
  /* штанги до голов и бортов */
  collidePosts(p);
  if (checkGoal(p)) return;
  const hit = clampRinkPoint(p, PHYS.puckR, true, PHYS.puckRest);
  if (hit) onBoard(p);
  if (G.state !== 'play') return;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > PHYS.maxPuckSpd) { p.vx *= PHYS.maxPuckSpd / sp; p.vy *= PHYS.maxPuckSpd / sp; }
  if (sp < 7 && !p.isShot && !p.isPass) { p.vx = 0; p.vy = 0; }
  recordTrail(p);
  /* вратари */
  goalieTouch(G.gk.red);
  if (G.state === 'play') goalieTouch(G.gk.blue);
}

function syncHeldPuck() {
  const p = G.puck;
  if (p.mode !== 'held' || !p.owner) return;
  const o = p.owner;
  p.vx = 0; p.vy = 0;
  if (o.gk) {
    const side = o.team === 'red' ? 1 : -1;
    p.x = o.x + side * 15; p.y = o.y + 3;
  } else {
    p.x = o.x + Math.cos(o.dir) * PHYS.holdDist;
    p.y = o.y + Math.sin(o.dir) * PHYS.holdDist;
    clampRinkPoint(p, PHYS.puckR, false);
  }
}

/* ── подбор шайбы ───────────────────────────────────────────── */
function pickUp(sk) {
  const p = G.puck;
  p.owner = sk; p.mode = 'held'; p.isShot = false; p.isPass = false; p.passTo = null;
  p.noPickT = 0; p.vx = 0; p.vy = 0; p.lastTouch = sk.team; p.trail = [];
  sk.thinkT = 0; sk.windup = 0;
  if (sk.team === 'red') {
    switchActive(sk.idx, true);
  } else {
    G.brain.passCd = Math.min(G.brain.passCd, 0.5);
  }
  playSfx('pick', 0.9 + rnd() * 0.25);
}

function pickupPuck() {
  const p = G.puck;
  if (p.mode !== 'loose' || p.noPickT > 0) return;
  const list = allSkaters();
  let best = null, bestScore = 1e9;
  for (const sk of list) {
    if (sk.stunT > 0) continue;
    if (G.pickCd[sk.team] > 0) continue;
    const isTarget = p.isPass && p.passTo === sk;
    const reach = isTarget ? PHYS.grabR + 9 : PHYS.grabR;
    const sx = sk.x + Math.cos(sk.dir) * 9, sy = sk.y + Math.sin(sk.dir) * 9;
    const d1 = dist(p.x, p.y, sk.x, sk.y);
    const d2 = dist(p.x, p.y, sx, sy) - 2;
    let d = Math.min(d1, d2);
    if (d > reach) continue;
    let score = d;
    if (isTarget) score -= 10;
    if (sk.team === 'red' && sk.idx === G.active) score -= 1.5;
    if (p.isShot && sk === p.lastShooter) score += 20;
    if (p.isPass && sk === p.lastShooter) score += 20;
    if (score < bestScore) { bestScore = score; best = sk; }
  }
  if (best) pickUp(best);
}

/* ── столкновения хоккеистов ────────────────────────────────── */
function skaterCollisions() {
  const list = allSkaters();
  const minD = PHYS.skR * 2 - 2;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d < minD && d > 0.001) {
        const push = (minD - d) / 2, nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
  /* не залезаем на вратаря */
  for (const sk of list) {
    for (const gk of [G.gk.red, G.gk.blue]) {
      const dx = sk.x - gk.x, dy = sk.y - gk.y, d = Math.hypot(dx, dy);
      const md = PHYS.skR + 13;
      if (d < md && d > 0.001) {
        const push = md - d;
        sk.x += dx / d * push; sk.y += dy / d * push;
      }
    }
  }
  for (const sk of list) clampSkater(sk);
  for (const gk of [G.gk.red, G.gk.blue]) {
    const gx = gk.team === 'red' ? RINK.GL + PHYS.gkDepth : RINK.GR - PHYS.gkDepth;
    gk.x += (gx - gk.x) * 0.25;
    gk.y = clamp(gk.y, CY - 38, CY + 38);
  }
}

/* ── игрок под управлением ──────────────────────────────────── */
function updatePlayerSkater(dt, input) {
  const sk = G.red[G.active];
  if (sk.stunT > 0) { steer(sk, 0, 0, 0, PHYS.skAcc, dt); return; }
  let dx = input.x, dy = input.y, speed = PHYS.playerSpeed;
  if (sk.checkT > 0) {
    dx = Math.cos(sk.dir); dy = Math.sin(sk.dir); speed *= 1.18;
  } else if (G.charging) {
    /* на замахе ↑/↓ выбирают угол ворот, а не бегут: можно только медленно смещаться вбок */
    dy = 0; speed *= 0.6;
  }
  const moving = Math.hypot(dx, dy) > 0.08;
  if (moving && !G.charging) sk.dir = Math.atan2(dy, dx);
  steer(sk, dx, dy, speed, PHYS.skAcc, dt);
}

function integrateSkaters(dt) {
  for (const sk of allSkaters()) {
    sk.x += sk.vx * dt; sk.y += sk.vy * dt;
    clampSkater(sk);
    const sp = Math.hypot(sk.vx, sk.vy);
    if (sp > 22 && sk.checkT <= 0) {
      const playerCharging = sk.team === 'red' && sk.idx === G.active && (G.charging || sk.checkT > 0);
      if (!playerCharging) sk.dir = Math.atan2(sk.vy, sk.vx);
    }
  }
}

/* ── таймеры хоккеистов и общие ─────────────────────────────── */
function tickSkaterTimers(dt) {
  const all = allSkaters().concat([G.gk.red, G.gk.blue]);
  for (const sk of all) {
    if (sk.stunT > 0) sk.stunT = Math.max(0, sk.stunT - dt);
    if (sk.checkT > 0) sk.checkT = Math.max(0, sk.checkT - dt);
    if (sk.checkCd > 0) sk.checkCd = Math.max(0, sk.checkCd - dt);
    if (sk.checkTryT > 0) sk.checkTryT = Math.max(0, sk.checkTryT - dt);
    if (sk.holdCd > 0) sk.holdCd = Math.max(0, sk.holdCd - dt);
    if (sk.thinkT > 0) sk.thinkT = Math.max(0, sk.thinkT - dt);
    if (sk.windup > 0) {
      sk.windup -= dt;
      if (sk.windup <= 0) {
        sk.windup = 0;
        if (sk.team === 'blue' && !sk.gk && G.aiOn && G.puck.owner === sk && G.state === 'play') aiReleaseShot(sk);
      }
    }
  }
  G.pickCd.red = Math.max(0, G.pickCd.red - dt);
  G.pickCd.blue = Math.max(0, G.pickCd.blue - dt);
  G.postCd = Math.max(0, (G.postCd || 0) - dt);
  G.boardCd = Math.max(0, (G.boardCd || 0) - dt);
}

function aiReleaseShot(sk) {
  const L = LEVELS[G.diffIndex];
  const p = G.puck;
  if (p.owner !== sk) { sk.windup = 0; return; }
  shootPuck(sk, sk.windPower, sk.windAim, {
    speed: L.shotSpeed * (0.9 + rnd() * 0.2),
    spread: L.shotSpread, ai: true,
  });
}

/* ── ИИ синих ───────────────────────────────────────────────── */
function nearestTo(list, x, y, skip) {
  let best = null, bd = 1e9;
  for (const s of list) {
    if (s === skip || s.stunT > 0) continue;
    const d = dist(s.x, s.y, x, y);
    if (d < bd) { bd = d; best = s; }
  }
  return { s: best, d: bd };
}

function updateBlueAI(dt) {
  const L = LEVELS[G.diffIndex], p = G.puck;
  const blue = G.blue, reds = G.red;
  if (!G.aiOn) {
    for (const s of blue) steer(s, 0, 0, 0, L.aiAcc, dt);
    return;
  }
  G.brain.passCd = Math.max(0, G.brain.passCd - dt);
  G.brain.shootCd = Math.max(0, G.brain.shootCd - dt);
  const carrier = (p.mode === 'held' && p.owner && p.owner.team === 'blue' && !p.owner.gk) ? p.owner : null;
  const redCarrier = (p.mode === 'held' && p.owner && p.owner.team === 'red' && !p.owner.gk) ? p.owner : null;
  const goalieHas = p.mode === 'held' && p.owner === G.gk.blue;
  const loose = p.mode === 'loose';

  if (p.mode === 'dead') {
    for (const s of blue) steerTo(s, HOME.blue[s.idx][0], HOME.blue[s.idx][1], L.aiSpeed * 0.9, L.aiAcc, dt, 10);
    return;
  }

  if (carrier) {
    const c = carrier;
    /* решения владеющего шайбой */
    if (c.windup <= 0) {
      const nr = nearestTo(reds, c.x, c.y, null);
      const pressured = nr.s && nr.d < 48;
      const shootR = L.shootDist + (c.role === 'D' ? -55 : 0);
      const inRange = (c.x - RINK.GL) < shootR && Math.abs(c.y - CY) < 178;
      if (inRange && G.brain.shootCd <= 0 && c.checkT <= 0) {
        c.windup = L.windup * (0.85 + rnd() * 0.35);
        c.windPower = clamp(0.72 + rnd() * 0.28, 0, 1);
        const gy = G.gk.red.y;
        let aim;
        if (gy < CY - 3) aim = 'down';
        else if (gy > CY + 3) aim = 'up';
        else aim = rnd() < 0.5 ? 'up' : 'down';
        c.windAim = aim;
        G.brain.shootCd = rndRange(L.shootCd[0], L.shootCd[1]);
        playSfx('charge', 0.75 + rnd() * 0.2);
      } else if (G.brain.passCd <= 0 && (pressured || rnd() < L.cycle * dt)) {
        const m = bestMate(c);
        if (m) {
          const d = dist(c.x, c.y, m.x, m.y);
          if (pressured || d > 70) {
            passPuck(c, m, {
              speed: clamp(300 + d * 0.65, 330, 550),
              err: L.passErr, lead: L.passLead,
            });
            G.brain.passCd = rndRange(L.passCd[0], L.passCd[1]);
          }
        } else G.brain.passCd = 0.4;
      }
    }
    if (p.owner === c) {
      /* ведение шайбы: идём к пятачку, обходим защитника */
      let tx = RINK.GL + 88, ty = CY + clamp((c.y - CY) * 0.62, -98, 98);
      let nd = null, ndd = 1e9;
      for (const r of reds) {
        if (r.stunT > 0) continue;
        const d = dist(r.x, r.y, c.x, c.y);
        if (d < ndd) { ndd = d; nd = r; }
      }
      if (nd && nd.x < c.x - 6 && c.x - nd.x < 88 && Math.abs(nd.y - c.y) < 58) {
        const s = (c.y >= nd.y) ? 1 : -1;
        tx = nd.x - 42;
        ty = clamp(c.y + s * 96, RINK.IT + 46, RINK.IB - 46);
      }
      if (c.x < RINK.GL + 86) {
        tx = RINK.GL + 82 + Math.sin(G.time * 1.8) * 26;
        ty = CY + clamp((c.y - CY) * 0.4 + Math.sin(G.time * 1.3 + 1) * 38, -100, 100);
      }
      const sp = L.aiSpeed * (c.windup > 0 ? 0.42 : 1.0);
      steerTo(c, tx, ty, sp, L.aiAcc, dt, 14);
    }
    const lane = c.y >= CY ? -1 : 1;
    for (const s of blue) {
      if (s === c) continue;
      let tx, ty;
      if (s.idx === 0) { tx = RINK.GL + 105 + Math.sin(G.time * 1.3 + 1) * 16; ty = CY + lane * 52; }
      else if (s.idx === 1) { tx = RINK.GL + 190 + Math.sin(G.time * 1.1) * 22; ty = CY + lane * 92; }
      else { tx = 468 + Math.sin(G.time * 0.9) * 20; ty = CY - lane * 62; }
      if (dist(tx, ty, c.x, c.y) < 44) { ty += lane * 46; tx += 34; }
      steerTo(s, tx, ty, L.aiSpeed * 0.94, L.aiAcc, dt, 16);
    }
    return;
  }

  if (goalieHas) {
    const lane = p.y >= CY ? -1 : 1;
    for (const s of blue) {
      let tx, ty;
      if (s.idx === 0) { tx = RINK.GL + 105; ty = CY + lane * 52; }
      else if (s.idx === 1) { tx = RINK.GL + 190; ty = CY + lane * 92; }
      else { tx = 520; ty = CY - lane * 60; }
      steerTo(s, tx, ty, L.aiSpeed * 0.92, L.aiAcc, dt, 16);
    }
    return;
  }

  if (redCarrier) {
    const c = redCarrier;
    const sorted = blue.slice().sort((a, b) => dist(a.x, a.y, c.x, c.y) - dist(b.x, b.y, c.x, c.y));
    const presser = sorted[0], second = sorted[1], third = sorted[2];
    const pd = dist(presser.x, presser.y, c.x, c.y);
    const gx = RINK.GR, gy = CY;
    const dxg = gx - c.x, dyg = gy - c.y, dgl = Math.hypot(dxg, dyg) || 1;
    /* первый защитник идёт в отбор; начатый силовой приём — это выпад
       вперёд по инерции, его можно объехать, поэтому во время checkT
       защитник не подруливает к шайбе. */
    if (presser.checkT > 0) {
      steer(presser, Math.cos(presser.dir), Math.sin(presser.dir), L.aiSpeed * 1.12, L.aiAcc * 1.3, dt);
    } else {
      /* Если защитник уже между шайбой и своими воротами, он не врезается
         в нападающего (иначе просто толкал бы его спиной), а держит дистанцию
         и целится в отбор; догоняет — когда шайба у него за спиной. */
      const ahead = presser.x > c.x + 2;
      if (ahead && pd < 58 && c.x < RINK.GR - 150) {
        steerTo(presser, c.x + dxg / dgl * 30, c.y + dyg / dgl * 30, L.aiSpeed * 0.82, L.aiAcc, dt, 5);
      } else {
        steerTo(presser, c.x + c.vx * 0.11, c.y + c.vy * 0.11, L.aiSpeed, L.aiAcc, dt, 6);
      }
      if (pd < (ahead ? 44 : 35) && presser.checkCd <= 0 && presser.checkTryT <= 0 && presser.stunT <= 0) {
        presser.checkTryT = 0.26;
        if (rnd() < L.checkProb) aiCheck(presser, c);
      }
    }
    /* второй опекает самого опасного красного партнёра (или на «Легенде»
       подключается к двойному прессингу), третий страхует пятачок. */
    let mark = null, ms = -1e9;
    for (const r of reds) {
      if (r === c || r.stunT > 0) continue;
      const sc = r.x - Math.abs(r.y - CY) * 0.3;
      if (sc > ms) { ms = sc; mark = r; }
    }
    if (L.press2 && dist(second.x, second.y, c.x, c.y) < 175) {
      if (second.checkT > 0) {
        steer(second, Math.cos(second.dir), Math.sin(second.dir), L.aiSpeed * 1.1, L.aiAcc * 1.3, dt);
      } else {
        steerTo(second, c.x + dxg / dgl * 16, c.y + dyg / dgl * 16, L.aiSpeed * 0.99, L.aiAcc, dt, 6);
        const sd = dist(second.x, second.y, c.x, c.y);
        if (sd < 36 && second.checkCd <= 0 && second.checkTryT <= 0 && second.stunT <= 0) {
          second.checkTryT = 0.3;
          if (rnd() < L.checkProb * 0.7) aiCheck(second, c);
        }
      }
    } else if (mark) {
      steerTo(second, mark.x - 24, mark.y + clamp((mark.y - CY) * 0.15, -14, 14),
        L.aiSpeed * 0.94, L.aiAcc, dt, 12);
    } else {
      steerTo(second, RINK.GR - 78, CY + clamp((c.y - CY) * 0.5, -60, 60), L.aiSpeed * 0.94, L.aiAcc, dt, 12);
    }
    const zy = CY + clamp((p.y - CY) * 0.5 + Math.sin(G.time * 1.1) * 10, -76, 76);
    steerTo(third, RINK.GR - 116 + Math.sin(G.time * 0.9) * 12, zy, L.aiSpeed * 0.88, L.aiAcc, dt, 14);
    return;
  }

  if (loose) {
    const sorted = blue.slice().sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y));
    const chaser = sorted[0];
    const cd = dist(chaser.x, chaser.y, p.x, p.y);
    const lead = Math.min(0.22, cd / (L.aiSpeed * 1.6));
    for (const s of blue) {
      if (s === chaser) {
        steerTo(s, p.x + p.vx * lead, p.y + p.vy * lead, L.aiSpeed * 1.04, L.aiAcc, dt, 4);
      } else if (s === sorted[1]) {
        const dxg = RINK.GR - p.x, dyg = CY - p.y, dl = Math.hypot(dxg, dyg) || 1;
        steerTo(s, p.x + dxg / dl * 80, p.y + dyg / dl * 80, L.aiSpeed * 0.95, L.aiAcc, dt, 12);
      } else {
        steerTo(s, clamp(p.x + 135, 380, 592), CY + clamp((p.y - CY) * 0.35, -72, 72), L.aiSpeed * 0.9, L.aiAcc, dt, 16);
      }
    }
  }
}

/* ── ИИ красных партнёров (кроме активного) ─────────────────── */
function updateRedMatesAI(dt) {
  const p = G.puck;
  const mates = G.red.filter((s) => s.idx !== G.active);
  if (!G.aiOn) {
    for (const s of mates) steer(s, 0, 0, 0, PHYS.skAcc, dt);
    return;
  }
  if (p.mode === 'dead') {
    for (const s of mates) steerTo(s, HOME.red[s.idx][0], HOME.red[s.idx][1], PHYS.mateSpeed * 0.9, PHYS.skAcc, dt, 10);
    return;
  }
  const redCarrier = (p.mode === 'held' && p.owner && p.owner.team === 'red' && !p.owner.gk) ? p.owner : null;
  const blueCarrier = (p.mode === 'held' && p.owner && p.owner.team === 'blue' && !p.owner.gk) ? p.owner : null;
  const redGoalieHas = p.mode === 'held' && p.owner === G.gk.red;

  if (redCarrier) {
    const lane = redCarrier.y >= CY ? -1 : 1;
    for (const s of mates) {
      if (s.idx === 2) {
        steerTo(s, clamp(p.x - 235, 250, 380), CY + clamp((p.y - CY) * -0.3, -70, 70),
          PHYS.mateSpeed * 0.92, PHYS.skAcc, dt, 16);
      } else {
        let tx = RINK.GR - 150 + Math.sin(G.time * 1.4 + s.idx) * 22;
        let ty = CY + lane * 92;
        if (dist(tx, ty, redCarrier.x, redCarrier.y) < 56) ty = CY - lane * 88;
        steerTo(s, tx, ty, PHYS.mateSpeed * 0.96, PHYS.skAcc, dt, 16);
      }
    }
    return;
  }
  if (redGoalieHas) {
    for (const s of mates) {
      if (s.idx === 2) steerTo(s, 256, CY + (p.y >= CY ? -55 : 55), PHYS.mateSpeed * 0.92, PHYS.skAcc, dt, 14);
      else if (s.idx === 1) steerTo(s, 338, CY + (p.y >= CY ? -88 : 88), PHYS.mateSpeed * 0.94, PHYS.skAcc, dt, 14);
      else steerTo(s, 330, CY, PHYS.mateSpeed * 0.94, PHYS.skAcc, dt, 14);
    }
    return;
  }
  /* синие с шайбой или свободная шайба */
  const tx = blueCarrier ? blueCarrier.x : p.x;
  const ty = blueCarrier ? blueCarrier.y : p.y;
  const act = G.red[G.active];
  const actD = dist(act.x, act.y, tx, ty);
  const sorted = mates.slice().sort((a, b) => dist(a.x, a.y, tx, ty) - dist(b.x, b.y, tx, ty));
  const helper = sorted[0];
  const helperD = helper ? dist(helper.x, helper.y, tx, ty) : 1e9;
  for (const s of mates) {
    const isHelper = helper && s === helper && helperD < actD - 18;
    if (isHelper) {
      const lead = blueCarrier ? 0.1 : Math.min(0.2, helperD / (PHYS.mateSpeed * 1.5));
      steerTo(s, tx + (blueCarrier ? blueCarrier.vx * lead : p.vx * lead),
        ty + (blueCarrier ? blueCarrier.vy * lead : p.vy * lead),
        PHYS.mateSpeed, PHYS.skAcc, dt, 6);
    } else if (s.idx === 2) {
      if (blueCarrier && tx < RINK.GL + 185) steerTo(s, tx + 22, ty + 8, PHYS.mateSpeed, PHYS.skAcc, dt, 6);
      else steerTo(s, RINK.GL + 98, CY + clamp((ty - CY) * 0.5, -72, 72), PHYS.mateSpeed * 0.95, PHYS.skAcc, dt, 16);
    } else {
      steerTo(s, clamp(tx + 150, 290, 450), CY + clamp((ty - CY) * 0.35, -80, 80),
        PHYS.mateSpeed * 0.94, PHYS.skAcc, dt, 16);
    }
  }
}

/* ── автосмена активного хоккеиста ──────────────────────────── */
function autoSwitchUpdate(dt) {
  G.switchCd = Math.max(0, G.switchCd - dt);
  if (!G.aiOn || !G.autoSwitch || G.faceoffT > 0 || G.charging) return;
  const p = G.puck;
  if (p.mode === 'dead') return;
  if (p.mode === 'held' && p.owner && p.owner.team === 'red') return;
  if (p.isPass && p.lastShooter && p.lastShooter.team === 'red') return;
  if (G.switchCd > 0) return;
  const tx = p.owner ? p.owner.x : p.x, ty = p.owner ? p.owner.y : p.y;
  let best = G.active, bd = 1e9;
  for (const s of G.red) {
    const d = dist(s.x, s.y, tx, ty) + (s.stunT > 0 ? 600 : 0);
    if (d < bd) { bd = d; best = s.idx; }
  }
  const cur = G.red[G.active];
  const cd = dist(cur.x, cur.y, tx, ty);
  if (best !== G.active && (cur.stunT > 0 || cd > bd + 46)) {
    switchActive(best, false, true);
  }
}
