/* ═══════════════════════════════════════════════════════════════
    «НОВОГОДНЯЯ КАРТОШКА» — ИИ восьми боссов-насекомых.
    Каждый босс — своё поведение: прыгун, ходок, таранщик,
    летун-таранщик, пикирующий мотылёк, быстрый муравей,
    светящийся светляк и комар-королева с проколом.
    api (из game.js): { players, bossX, arena:{x0,x1},
                        spawnShot(x,y,vx,vy,kind), sfx(n), burst(...), t }
    ═══════════════════════════════════════════════════════════════ */
(function () {
'use strict';

const KQ = window.KQ_LEVELS;
const PY = 16;
const FLOOR_Y = PY + (KQ.MH - 1) * 16;          // 176
const GRAV = 1300;

function make(li, spawn) {
  const def = KQ.BOSSES[li];
  const b = {
    kind: def.kind, name: def.name, taunt: def.taunt,
    x: spawn.c * 16, y: PY + spawn.r * 16 - 8,
    w: 48, h: 40, vx: 0, vy: 0,
    hp: def.hp, maxHp: def.hp,
    face: -1, anim: 0, hitT: 0, alive: true,
    phase: 'idle', pt: 1.2, dir: 1, hops: 0,
  };
  return b;
}

function groundPhysics(b, dt, api) {
  b.vy += GRAV * dt;
  if (b.vy > 520) b.vy = 520;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  /* пол арены */
  if (b.y + b.h >= FLOOR_Y) { b.y = FLOOR_Y - b.h; b.vy = 0; b.onGround = true; }
  else b.onGround = false;
  /* стены арены */
  if (b.x < api.arena.x0 + 4) { b.x = api.arena.x0 + 4; b.vx = Math.abs(b.vx); b.dir = 1; }
  if (b.x + b.w > api.arena.x1 - 4) { b.x = api.arena.x1 - 4 - b.w; b.vx = -Math.abs(b.vx); b.dir = -1; }
}

function nearestPlayer(api) {
  let best = null, bd = 1e9;
  for (const p of api.players) {
    if (p.dead) continue;                       // у героя поле `dead`, не `alive`
    const d = Math.abs(p.x - api.bossX);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function update(b, dt, api) {
  if (!b.alive) return;
  b.anim += dt;
  if (b.hitT > 0) b.hitT -= dt;
  b.pt -= dt;
  const tgt = nearestPlayer(api);
  if (tgt) b.face = (tgt.x + tgt.w / 2 < b.x + b.w / 2) ? -1 : 1;

  switch (b.kind) {

    case 'hopper': {                             // жук-кузнецик: прыжки к игроку
      groundPhysics(b, dt, api);
      if (b.pt <= 0) {
        if (b.onGround) {
          const dir = tgt ? Math.sign(tgt.x - b.x) || b.face : b.face;
          b.vx = dir * 170;
          b.vy = -400;
          b.hops++;
          api.sfx('bigjump');
          b.pt = b.hops % 3 === 0 ? 1.4 : 0.7;   // после серии — передышка
        } else b.pt = 0.1;
      }
      if (b.onGround && b.pt > 0.5) b.vx *= 0.8;
      break;
    }

    case 'ladybug': {                            // божья коровка: ходок + семечки
      groundPhysics(b, dt, api);
      if (b.phase === 'walk') {
        b.vx = b.dir * 70;
        if (b.pt <= 0) { b.phase = 'aim'; b.pt = 0.5; b.vx = 0; }
      } else {                                   // прицеливается и плюёт семечки
        b.vx = 0;
        if (b.pt <= 0) {
          const dir = tgt ? Math.sign(tgt.x - b.x) || b.face : b.face;
          api.spawnShot(b.x + 24 + dir * 20, b.y + 10, dir * 150, -120, 'seed');
          api.sfx('shoot');
          b.phase = 'walk'; b.pt = 1.6;
          b.dir = Math.random() < 0.5 ? b.dir : -b.dir;
        }
      }
      break;
    }

    case 'beetle': {                             // жук-носорог: разгон-таран
      groundPhysics(b, dt, api);
      if (b.phase === 'idle') {
        b.vx = 0;
        if (b.pt <= 0) { b.phase = 'charge'; b.pt = 1.6; b.vx = b.face * 230; api.sfx('dash'); }
      } else {
        b.vx = Math.sign(b.vx) * 230 || b.face * 230;
        if (b.pt <= 0) { b.phase = 'idle'; b.pt = 1.1; }
      }
      break;
    }

    case 'dragonfly': {                          // стрекоза: висение + рывок
      const hoverY = PY + 48 + Math.sin(b.anim * 2.4) * 14;
      if (b.phase === 'hover') {
        b.y += (hoverY - b.y) * 3 * dt;
        b.x += Math.sin(b.anim * 1.7) * 40 * dt;
        if (b.pt <= 0) { b.phase = 'dash'; b.pt = 0.8; b.vx = b.face * 280; api.sfx('dash'); }
      } else {
        b.x += b.vx * dt;
        b.y += Math.sin(b.anim * 9) * 30 * dt;
        if (b.x < api.arena.x0 + 4 || b.x + b.w > api.arena.x1 - 4) { b.vx = -b.vx; b.face = -b.face; }
        if (b.pt <= 0) { b.phase = 'hover'; b.pt = 1.0; b.vx = 0; }
      }
      b.y = Math.max(PY + 8, Math.min(FLOOR_Y - b.h - 16, b.y));
      b.x = Math.max(api.arena.x0 + 4, Math.min(api.arena.x1 - 4 - b.w, b.x));
      break;
    }

    case 'moth': {                               // мотылёк: круги + пикирование
      if (b.phase === 'circle') {
        b.y = PY + 40 + Math.sin(b.anim * 2) * 18;
        b.x += b.dir * 90 * dt;
        if (b.x < api.arena.x0 + 8 || b.x + b.w > api.arena.x1 - 8) b.dir = -b.dir;
        if (b.pt <= 0) { b.phase = 'dive'; b.pt = 1.1;
          if (tgt) { const dx = tgt.x - b.x, dy = tgt.y - b.y;
            const d = Math.hypot(dx, dy) || 1; b.vx = dx / d * 220; b.vy = dy / d * 220; }
          api.sfx('dash');
        }
      } else {
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.y = Math.max(PY + 8, Math.min(FLOOR_Y - b.h, b.y));
        if (b.y >= FLOOR_Y - b.h - 2 || b.pt <= 0) { b.phase = 'circle'; b.pt = 1.4; b.vy = 0; }
      }
      b.x = Math.max(api.arena.x0 + 4, Math.min(api.arena.x1 - 4 - b.w, b.x));
      break;
    }

    case 'ant': {                                // муравей: быстрый, прыжки, листки
      groundPhysics(b, dt, api);
      b.vx = b.face * 140;
      if (b.pt <= 0) {
        if (Math.random() < 0.5 && b.onGround) { b.vy = -330; b.vx = b.face * 160; api.sfx('bigjump'); }
        else {
          const dir = tgt ? Math.sign(tgt.x - b.x) || b.face : b.face;
          api.spawnShot(b.x + 24 + dir * 22, b.y + 6, dir * 130, -220, 'leaf');
          api.sfx('shoot');
        }
        b.pt = 0.9;
      }
      break;
    }

    case 'firefly': {                            // светляк: вспышка → луч
      const hoverY = PY + 56 + Math.sin(b.anim * 3) * 20;
      b.y += (hoverY - b.y) * 3 * dt;
      b.x += Math.sin(b.anim * 2.2) * 60 * dt + b.dir * 30 * dt;
      if (b.x < api.arena.x0 + 8 || b.x + b.w > api.arena.x1 - 8) b.dir = -b.dir;
      if (b.phase === 'idle' && b.pt <= 0) { b.phase = 'flash'; b.pt = 0.45; }
      else if (b.phase === 'flash' && b.pt <= 0) {
        const dir = tgt ? Math.sign(tgt.x + tgt.w / 2 - (b.x + 24)) || b.face : b.face;
        api.spawnShot(b.x + 24 + dir * 24, b.y + 28, dir * 320, 0, 'beam');
        api.sfx('shoot');
        b.phase = 'idle'; b.pt = 1.2;
      }
      b.y = Math.max(PY + 8, Math.min(FLOOR_Y - b.h - 20, b.y));
      b.x = Math.max(api.arena.x0 + 4, Math.min(api.arena.x1 - 4 - b.w, b.x));
      break;
    }

    case 'mosquito': {                           // комар-королева: налёт + прокол
      if (b.phase === 'hover') {
        const hoverY = PY + 44 + Math.sin(b.anim * 2.6) * 16;
        b.y += (hoverY - b.y) * 3 * dt;
        if (tgt) b.x += Math.sign(tgt.x - b.x) * 55 * dt;
        if (b.pt <= 0) { b.phase = 'swoop'; b.pt = 1.0;
          if (tgt) { const dx = tgt.x - b.x, dy = tgt.y - b.y;
            const d = Math.hypot(dx, dy) || 1; b.vx = dx / d * 260; b.vy = dy / d * 260; }
          api.sfx('dash');
        }
      } else {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.pt <= 0 || b.y > FLOOR_Y - b.h - 4) { b.phase = 'hover'; b.pt = 0.9; b.vx = 0; b.vy = 0; }
      }
      /* жало время от времени */
      if (b.pt > 0.4 && b.pt < 0.5 && tgt && Math.random() < 0.02) {
        const dx = tgt.x + tgt.w / 2 - (b.x + 40), dy = tgt.y + 10 - (b.y + 18);
        const d = Math.hypot(dx, dy) || 1;
        api.spawnShot(b.x + 44, b.y + 18, dx / d * 240, dy / d * 240, 'sting');
        api.sfx('shoot');
      }
      b.y = Math.max(PY + 8, Math.min(FLOOR_Y - b.h - 4, b.y));
      b.x = Math.max(api.arena.x0 + 4, Math.min(api.arena.x1 - 4 - b.w, b.x));
      break;
    }
  }
}

window.BOSSAI = { make, update };
})();