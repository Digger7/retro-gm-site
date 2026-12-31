/* ═══════════════════════════════════════════════════════════════
    «СНЕЖКИ! БИТВА ЗА ПОДАРКИ» — восемь боссов.

    Каждый босс — отдельная функция BOSSAI[kind](b, ctx, dt).
    Движок (game.js) даёт контекст:
      ctx.t, ctx.dt            — время
      ctx.hero                 — {x, y} Деда Мороза
      ctx.arena                — {x0, y0, x1, y1} поле боя в пикселях
      ctx.move(b, vx, vy)      — двигать босса с упором в границы арены
      ctx.face(b, x, y)        — развернуть к точке
      ctx.shoot(x, y, vx, vy, kind) — вражеский снаряд: shard|rock|star|icicle
      ctx.spawn(kind, x, y)    — выпустить врага
      ctx.burst(x, y, n, color)— щепотка частиц
      ctx.shake(n), ctx.sfx(s) — тряска и звук
      ctx.slowHero(s)          — обледенить Деда (замедление)
      ctx.blizzard(s)          — белая мгла на s секунд
      ctx.giftsNear(x, y, r)   — подарки рядом (для воровки)
      ctx.takeGift(g)          — украсть подарок
      ctx.rnd()                — детерминированный шум босса
    ═══════════════════════════════════════════════════════════════ */
(function () {
'use strict';

function towards(b, x, y, spd, ctx) {
  const dx = x - b.x, dy = y - b.y;
  const d = Math.hypot(dx, dy) || 1;
  ctx.move(b, dx / d * spd, dy / d * spd);
  ctx.face(b, x, y);
  return d;
}
function ring(b, ctx, n, spd, kind, spread) {
  spread = spread || 0;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + spread;
    ctx.shoot(b.x, b.y - 14, Math.cos(a) * spd, Math.sin(a) * spd * 0.8, kind || 'shard');
  }
}
function fan(b, ctx, n, spreadDeg, spd, kind) {
  const base = Math.atan2(ctx.hero.y - (b.y - 14), ctx.hero.x - b.x);
  const sp = (spreadDeg * Math.PI / 180) / Math.max(1, n - 1);
  for (let i = 0; i < n; i++) {
    const a = base - spreadDeg * Math.PI / 360 + sp * i;
    ctx.shoot(b.x, b.y - 14, Math.cos(a) * spd, Math.sin(a) * spd, kind || 'shard');
  }
}

const BOSSAI = {

  /* 1. ВОЛК-ВОЖАК — круги, рык и разгон по прямой; зовёт стаю */
  alpha(b, ctx) {
    const p = b.hp / b.maxHp;
    b.timer -= ctx.dt;
    if (b.state === 'circle') {
      const a = b.t * 1.1 + b.seed;
      ctx.move(b, Math.cos(a) * 74, Math.sin(a) * 52);
      ctx.face(b, ctx.hero.x, ctx.hero.y);
      if (b.timer <= 0) {
        b.state = 'growl'; b.timer = 0.66; ctx.sfx('howl');
      }
    } else if (b.state === 'growl') {
      ctx.face(b, ctx.hero.x, ctx.hero.y);
      b.flash = 1;
      if (b.timer <= 0) {
        b.state = 'dash'; b.timer = 0.6; b.flash = 0;
        const dx = ctx.hero.x - b.x, dy = ctx.hero.y - b.y, d = Math.hypot(dx, dy) || 1;
        b.dvx = dx / d * 330; b.dvy = dy / d * 330;
        ctx.sfx('dash');
        if (p < 0.7 && b.packs < 2) { b.packs++; ctx.spawn('wolf', b.x + 20, b.y); ctx.spawn('pup', b.x - 20, b.y); }
      }
    } else if (b.state === 'dash') {
      ctx.move(b, b.dvx, b.dvy);
      ctx.burst(b.x, b.y - 6, 1, '#c8e8ff');
      if (b.timer <= 0) { b.state = 'circle'; b.timer = 1.9 - p; }
    }
  },

  /* 2. ЛИСА-РАЗБОЙНИЦА — ворует подарки с поля и уносит за край арены.
     Попала по ней — роняет всё украденное. */
  thief(b, ctx) {
    b.timer -= ctx.dt;
    b.tp -= ctx.dt;
    if (b.stole > 0 && Math.random() < 0.02) ctx.burst(b.x, b.y - 20, 1, '#ff8ca0');
    if (b.state === 'hunt') {
      const gs = ctx.giftsNear(b.x, b.y, 1e4);
      if (!gs.length) { towards(b, ctx.hero.x, ctx.hero.y, 96, ctx); return; }
      let best = gs[0], bd = 1e9;
      for (const g of gs) { const d = (g.x - b.x) ** 2 + (g.y - b.y) ** 2; if (d < bd) { bd = d; best = g; } }
      towards(b, best.x, best.y, 118, ctx);
      if (bd < 200 && b.timer <= 0) {
        if (ctx.takeGift(best)) { b.stole++; b.state = 'run'; b.timer = 0.4; ctx.sfx('steal'); }
        else b.timer = 0.3;
      }
    } else if (b.state === 'run') {
      /* к ближайшему краю — там её «нора» */
      const left = b.x - ctx.arena.x0, right = ctx.arena.x1 - b.x;
      const up = b.y - ctx.arena.y0, dn = ctx.arena.y1 - b.y;
      const tx = left < right ? ctx.arena.x0 - 10 : ctx.arena.x1 + 10;
      const ty = up < dn ? ctx.arena.y0 - 10 : ctx.arena.y1 + 10;
      towards(b, tx, ty, 150, ctx);
      if (b.x < ctx.arena.x0 + 6 || b.x > ctx.arena.x1 - 6 || b.y < ctx.arena.y0 + 6 || b.y > ctx.arena.y1 - 6) {
        if (b.stole > 0) { ctx.lost(b.stole); b.stole = 0; ctx.sfx('yip'); }
        b.state = 'hunt'; b.timer = 0.6;
      }
    }
    if (b.tp <= 0) {
      b.tp = 5.4;
      ctx.burst(b.x, b.y - 12, 12, '#ffb0d8');
      b.x = ctx.arena.x0 + 30 + Math.random() * (ctx.arena.x1 - ctx.arena.x0 - 60);
      b.y = ctx.arena.y0 + 30 + Math.random() * (ctx.arena.y1 - ctx.arena.y0 - 60);
      b.state = 'hunt';
    }
  },

  /* 3. ТРОЛЛЬ-КОЛОМЫЧЕК — валит веером камни, прижимает к краю */
  mason(b, ctx) {
    b.timer -= ctx.dt;
    b.throwT = b.timer > 0 && b.timer < 0.3 ? 1 : 0;
    towards(b, ctx.hero.x, ctx.hero.y, 40, ctx);
    if (b.timer <= 0) {
      b.timer = 2.3;
      fan(b, ctx, 3, 34, 132, 'rock');
      ctx.sfx('grunt');
      const p = b.hp / b.maxHp;
      if (p < 0.6 && b.packs < 2) { b.packs++; ctx.spawn('troll', b.x, b.y - 10); }
    }
  },

  /* 4. ВОЛК-ХЛАДНОЗУБ — морозное дыхание конусом и прыжки-прыжки */
  fang(b, ctx) {
    b.timer -= ctx.dt;
    if (b.state === 'walk') {
      const d = towards(b, ctx.hero.x, ctx.hero.y, 66, ctx);
      if (b.timer <= 0) {
        b.state = d > 130 ? 'leap' : 'breath';
        b.timer = b.state === 'leap' ? 0.5 : 1.1;
        b.flash = 1;
      }
    } else if (b.state === 'breath') {
      ctx.face(b, ctx.hero.x, ctx.hero.y);
      b.breath = 1;
      if (Math.random() < 0.5) {
        const a = Math.atan2(ctx.hero.y - b.y, ctx.hero.x - b.x) + (Math.random() - 0.5) * 0.6;
        ctx.shoot(b.x, b.y - 14, Math.cos(a) * 150, Math.sin(a) * 150, 'shard');
      }
      if (b.timer <= 0) { b.state = 'walk'; b.timer = 1.4; b.breath = 0; b.flash = 0; }
    } else if (b.state === 'leap') {
      b.hop = 1 - b.timer / 0.5;
      ctx.move(b, (ctx.hero.x - b.x) * 3.4 * ctx.dt * 60 / 6, (ctx.hero.y - b.y) * 3.4 * ctx.dt * 60 / 6);
      if (b.timer <= 0) {
        b.hop = 0; b.state = 'walk'; b.timer = 1.2;
        ring(b, ctx, 6, 118, 'shard');
        ctx.shake(4); ctx.sfx('bigjump');
      }
    }
  },

  /* 5. ЛИСА-КРИВОЗЕРКА — исчезает, оставляет обманки, бьёт звёздами */
  mirror(b, ctx) {
    b.timer -= ctx.dt;
    b.alpha = b.ghostT > 0 ? 0.25 : 1;
    towards(b, ctx.hero.x, ctx.hero.y, 84, ctx);
    if (b.timer <= 0) {
      const roll = Math.random();
      if (roll < 0.4) {
        b.timer = 2.4; b.ghostT = 1.5;
        ctx.spawn('decoy', b.x + 30, b.y); ctx.spawn('decoy', b.x - 30, b.y - 20);
        ctx.sfx('steal');
      } else if (roll < 0.75) {
        b.timer = 1.7;
        fan(b, ctx, 3, 18, 150, 'star');
        ctx.sfx('shoot');
      } else {
        b.timer = 2.2;
        ctx.spawn('fox', b.x, b.y - 10);
        ctx.burst(b.x, b.y - 12, 10, '#ffe0f0');
      }
    }
  },

  /* 6. ТРОЛЛЬ-КАМЕНОЛОМ — прыгает и бьёт кольцом осколков по всей арене */
  crusher(b, ctx) {
    b.timer -= ctx.dt;
    b.throwT = 0;
    if (b.state === 'walk') {
      towards(b, ctx.hero.x, ctx.hero.y, 48, ctx);
      if (b.timer <= 0) { b.state = 'jump'; b.timer = 0.7; b.flash = 1; ctx.sfx('bigjump'); }
    } else if (b.state === 'jump') {
      b.hop = Math.sin((1 - b.timer / 0.7) * Math.PI);
      ctx.move(b, (ctx.hero.x - b.x) * 1.6 * ctx.dt, (ctx.hero.y - b.y) * 1.6 * ctx.dt);
      if (b.timer <= 0) {
        b.hop = 0; b.state = 'walk'; b.timer = 3.2; b.flash = 0;
        ring(b, ctx, 12, 126, 'shard', b.t);
        ctx.shake(7); ctx.sfx('bosshit');
        if (b.hp / b.maxHp < 0.55 && b.packs < 2) { b.packs++; ctx.spawn('frost', b.x + 24, b.y); }
      }
    }
  },

  /* 7. ТРОЛЛЬ-ВЕДУН — спираль звёзд, телепорты, лечится и зовёт своих */
  shamanb(b, ctx) {
    b.timer -= ctx.dt;
    b.spiral -= ctx.dt;
    towards(b, ctx.hero.x, ctx.hero.y, 44, ctx);
    if (b.spiral <= 0) {
      b.spiral = 0.24;
      const a = b.t * 3.1;
      ctx.shoot(b.x, b.y - 16, Math.cos(a) * 118, Math.sin(a) * 118, 'star');
      ctx.shoot(b.x, b.y - 16, Math.cos(a + 3.14) * 118, Math.sin(a + 3.14) * 118, 'star');
    }
    if (b.timer <= 0) {
      b.timer = 4.2;
      ctx.blizzard(3.4); ctx.sfx('blizzard');
      ctx.spawn('shaman', b.x + 26, b.y);
      ctx.burst(b.x, b.y - 14, 16, '#c58fff');
    }
  },

  /* 8. ВЛАДЫКА БУРАНОВ — четыре фазы, чем меньше здоровья — тем злее */
  lord(b, ctx) {
    const p = b.hp / b.maxHp;
    const ph = p > 0.75 ? 1 : p > 0.5 ? 2 : p > 0.25 ? 3 : 4;
    if (ph !== b.phase) {
      b.phase = ph; b.timer = 0.9; ctx.sfx('bossroar'); ctx.shake(6);
      ctx.blizzard(2.4);
      ctx.burst(b.x, b.y - 20, 24, '#eafcff');
    }
    b.timer -= ctx.dt;
    b.spiral -= ctx.dt;
    b.throwT = b.timer > 0 && b.timer < 0.4 ? 1 : 0;
    towards(b, ctx.hero.x, ctx.hero.y, 40 + ph * 12, ctx);

    if (ph >= 2 && b.spiral <= 0) {
      b.spiral = 0.2 - ph * 0.02;
      const a = b.t * (2.4 + ph * 0.5);
      ctx.shoot(b.x, b.y - 20, Math.cos(a) * 130, Math.sin(a) * 130, 'shard');
      if (ph >= 3) ctx.shoot(b.x, b.y - 20, Math.cos(-a) * 112, Math.sin(-a) * 112, 'star');
    }
    if (b.timer <= 0) {
      switch (ph) {
        case 1: b.timer = 2.6; ring(b, ctx, 8, 120, 'shard', b.t); ctx.sfx('bosshit'); break;
        case 2: b.timer = 3.0; fan(b, ctx, 5, 60, 140, 'rock'); ctx.spawn('wolf', b.x, b.y - 16); break;
        case 3: b.timer = 3.2;
          for (let i = 0; i < 3; i++) ctx.shoot(b.x, b.y - 22, (Math.random() - 0.5) * 60, -90, 'icicle');
          ctx.blizzard(4); ctx.sfx('blizzard');
          break;
        default: b.timer = 2.4;
          ring(b, ctx, 14, 138, 'shard', b.t * 0.7);
          fan(b, ctx, 4, 44, 150, 'star');
          ctx.slowHero(1.2); ctx.shake(5); ctx.sfx('bosshit');
      }
    }
  },
};

window.BOSSAI = BOSSAI;
})();
