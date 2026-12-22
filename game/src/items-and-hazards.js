// Thin Ice — item crates, projectiles, slicks and what each of the
// six items actually does when it lands. Every effect is readable
// before it hits: snowballs are big and white with a red scarf of
// trail, slicks shine, the whiteout rolls in as a visible wall.

import { sampleAt } from './kart-physics.js';

// Three crates across the track at each row, respawning after a
// few seconds so the back of the field always has a way back in.
export function buildCrates(built) {
  const crates = [];
  for (const row of built.crateRows) {
    for (const side of [-0.52, 0, 0.52]) {
      const s = sampleAt(built, row);
      crates.push({
        x: s.x + s.nx * built.half * side,
        y: s.y + s.ny * built.half * side,
        taken: 0, bob: crates.length * 0.9,
      });
    }
  }
  return crates;
}

export function makeHazards() {
  return { snowballs: [], slicks: [], whiteout: 0, whiteoutFrom: null };
}

// A hit spins a kart exactly once: one full turn, speed gone, then
// control back. A lantern ward eats the hit instead and goes out.
export function hitKart(kart, events) {
  if (kart.finished || kart.spin > 0) return false;
  if (kart.shield > 0) {
    kart.shield = 0;
    events.push('ward-block');
    return true;
  }
  kart.spin = 1.15;
  kart.drifting = false; kart.driftTier = 0; kart.boost = 0;
  events.push('spin');
  return true;
}

// Fire the held item. `ctx` carries the field so targeted items can
// find their victim: the snowball homes gently on the kart ahead,
// the ferry hook tows you toward it, the whiteout slows everyone
// in front of the user and nobody behind.
export function useItem(kart, item, ctx, events) {
  const ahead = ctx.karts
    .filter((k) => k !== kart && !k.finished && k.progress > kart.progress)
    .sort((a, b) => a.progress - b.progress)[0];
  switch (item.kind) {
    case 'boost':
      kart.boost = Math.max(kart.boost, 1.5);
      events.push('boost');
      break;
    case 'shot': {
      const speed = Math.hypot(kart.vx, kart.vy) + 430;
      ctx.hazards.snowballs.push({
        x: kart.x + Math.cos(kart.angle) * 34,
        y: kart.y + Math.sin(kart.angle) * 34,
        vx: Math.cos(kart.angle) * speed,
        vy: Math.sin(kart.angle) * speed,
        owner: kart, target: ahead || null, life: 3.2,
      });
      events.push('throw');
      break;
    }
    case 'drop':
      ctx.hazards.slicks.push({
        x: kart.x - Math.cos(kart.angle) * 42,
        y: kart.y - Math.sin(kart.angle) * 42,
        owner: kart, life: 26, arm: 0.8,
      });
      events.push('drop');
      break;
    case 'shield':
      kart.shield = 14;
      events.push('ward');
      break;
    case 'storm':
      ctx.hazards.whiteout = 2.6;
      ctx.hazards.whiteoutFrom = kart;
      for (const k of ctx.karts) {
        if (k !== kart && k.progress > kart.progress && !k.finished) {
          if (k.shield > 0) { k.shield = 0; events.push('ward-block'); }
          else k.slow = Math.max(k.slow, 2.2);
        }
      }
      events.push('whiteout');
      break;
    case 'hook':
      if (ahead) {
        kart.hook = { target: ahead, time: 1.6 };
        events.push('hook');
      } else {
        kart.boost = Math.max(kart.boost, 1.1);
        events.push('boost');
      }
      break;
  }
}

export function stepHazards(ctx, dt, events) {
  const hz = ctx.hazards;
  if (hz.whiteout > 0) hz.whiteout -= dt;

  for (const ball of hz.snowballs) {
    ball.life -= dt;
    if (ball.target && !ball.target.finished) {
      const dx = ball.target.x - ball.x, dy = ball.target.y - ball.y;
      const d = Math.hypot(dx, dy) || 1;
      ball.vx += (dx / d) * 620 * dt;
      ball.vy += (dy / d) * 620 * dt;
      const sp = Math.hypot(ball.vx, ball.vy), cap = 690;
      if (sp > cap) { ball.vx *= cap / sp; ball.vy *= cap / sp; }
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    for (const kart of ctx.karts) {
      if (kart === ball.owner || kart.finished || ball.life <= 0) continue;
      if (Math.hypot(kart.x - ball.x, kart.y - ball.y) < 34) {
        hitKart(kart, events);
        ball.life = 0;
        events.push('snow-hit');
      }
    }
  }
  hz.snowballs = hz.snowballs.filter((b) => b.life > 0);

  for (const slick of hz.slicks) {
    slick.life -= dt;
    if (slick.arm > 0) slick.arm -= dt;
    if (slick.arm <= 0) {
      for (const kart of ctx.karts) {
        if (kart.finished) continue;
        if (Math.hypot(kart.x - slick.x, kart.y - slick.y) < 36) {
          if (hitKart(kart, events)) slick.life = 0;
        }
      }
    }
  }
  hz.slicks = hz.slicks.filter((s) => s.life > 0);

  // The ferry hook: a rope to the kart ahead that reels you in and
  // lets go with a sling. It cannot pull you past its target.
  for (const kart of ctx.karts) {
    if (!kart.hook) continue;
    const t = kart.hook.target;
    kart.hook.time -= dt;
    const dx = t.x - kart.x, dy = t.y - kart.y;
    const d = Math.hypot(dx, dy) || 1;
    if (kart.hook.time <= 0 || d < 64 || t.finished) {
      kart.boost = Math.max(kart.boost, 0.8);
      kart.hook = null;
      events.push('sling');
    } else {
      kart.vx += (dx / d) * 780 * dt;
      kart.vy += (dy / d) * 780 * dt;
    }
  }
}

// Crates hand out a roulette, not an instant item: half a second of
// spinning icons while you keep driving, then the draw lands.
export function stepCrates(ctx, dt, events, rand, draw) {
  for (const crate of ctx.crates) {
    if (crate.taken > 0) { crate.taken -= dt; continue; }
    for (const kart of ctx.karts) {
      if (kart.finished || kart.item || kart.roulette > 0) continue;
      if (Math.hypot(kart.x - crate.x, kart.y - crate.y) < 40) {
        crate.taken = 6;
        kart.roulette = 0.75;
        kart.pendingItem = draw(ctx.positionOf(kart), rand);
        events.push(kart.isPlayer ? 'crate' : 'crate-ai');
        break;
      }
    }
  }
  for (const kart of ctx.karts) {
    if (kart.roulette > 0) {
      kart.roulette -= dt;
      if (kart.roulette <= 0 && kart.pendingItem) {
        kart.item = kart.pendingItem;
        kart.pendingItem = null;
        events.push(kart.isPlayer ? 'item-ready' : 'item-ai');
      }
    }
    if (kart.shield > 0) kart.shield -= dt;
  }
}
