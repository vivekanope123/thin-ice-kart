// Thin Ice — how the seven rival karts drive. They follow a racing
// line (apex-seeking lateral offset), brake for curvature they can
// see coming, drift the long bends so their cracks glow like yours,
// take the shortcut when they are brave or behind, and spend items
// with intent. The boss of each track does all of it a little
// better and taunts you when you pass or get passed.

import { SAMPLES, sampleAt, angleGap } from './kart-physics.js';

export const BOSS_TAUNTS = {
  pass: ['The boss nods. Once.', '“Thin ice,” says the boss.',
    'The boss cracks a knuckle.'],
  passed: ['The boss is behind you now.', '“Lucky crack,” mutters the boss.',
    'The boss wants that place back.'],
  hit: ['The boss spins, exactly once.', 'Snow on the boss’s scarf.'],
};

export function aiInput(kart, ctx, dt) {
  const built = ctx.built;
  const speed = Math.hypot(kart.vx, kart.vy);
  const look = Math.round(26 + speed * 0.085);
  // Racing line: swing toward the inside of the coming bend, each
  // racer with its own offset so the field does not form a train.
  const aheadSample = sampleAt(built, kart.sample + look + 30);
  const bendSide = Math.sign(
    aheadSample.tx * sampleAt(built, kart.sample + look + 70).ty -
    aheadSample.ty * sampleAt(built, kart.sample + look + 70).tx) || 1;
  let lateral = kart.aiOffset + Math.sin(ctx.time * 0.35 + kart.aiWobble) * 14
    - bendSide * aheadSample.curve * built.half * 1.5;

  // Brave or trailing rivals take the cracked chord.
  const cut = built.track.shortcut;
  const frac = (kart.sample % SAMPLES) / SAMPLES;
  const nearCut = frac > cut.from - 0.035 && frac < cut.from + 0.01;
  const wantsCut = kart.racer.skill > 1.0 ||
    ctx.positionOf(kart) >= 6 || kart.cutPlan;
  let target;
  if (nearCut && wantsCut) kart.cutPlan = true;
  if (kart.cutPlan) {
    target = built.cutB;
    if (Math.hypot(kart.x - target.x, kart.y - target.y) < 130 ||
        frac > cut.to + 0.03) kart.cutPlan = false;
  } else {
    const s = sampleAt(built, kart.sample + look);
    lateral = Math.max(-built.half * 0.72, Math.min(built.half * 0.72, lateral));
    target = { x: s.x + s.nx * lateral, y: s.y + s.ny * lateral };
  }

  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const gap = angleGap(want, kart.angle);
  const steer = Math.max(-1, Math.min(1, gap * 2.4));

  // Brake for the bend they can see, not the one they are in.
  let worstCurve = 0;
  for (let o = 18; o < 110; o += 14) {
    worstCurve = Math.max(worstCurve, sampleAt(built, kart.sample + o).curve);
  }
  const skill = kart.racer.skill * ctx.difficulty.aiSpeed;
  // Gentle rubber-banding keeps the pack honest without cheating:
  // far behind the player a rival finds a little pace, far ahead
  // it eases off. The boss barely bands at all.
  const gapToPlayer = kart.progress - ctx.player.progress;
  const band = kart.racer.skill > 1.0 ? 0.012 : 0.045;
  const pace = skill * (1 - Math.max(-1, Math.min(1, gapToPlayer / 900)) * band);
  const cornerSpeed = 452 * pace * (1 - Math.min(0.36, worstCurve * 0.52));
  const throttle = speed < cornerSpeed + 34;
  const brake = speed > cornerSpeed + 110 && Math.abs(gap) > 0.38;

  // Drift the long bends: same verb, same glowing cracks. Once
  // sliding, hold the slide until the nose comes back to the line
  // so the crack has time to charge past the first tier.
  const drift = speed > 255 && worstCurve > 0.16 &&
    (Math.abs(gap) > 0.40 || (kart.drifting && Math.abs(gap) > 0.16));

  // Items: spend with a reason. Shields go up early, snowballs wait
  // for a target in range, storms wait until they are behind.
  let useItemNow = false;
  if (kart.item && ctx.state === 'race') {
    kart.itemClock = (kart.itemClock || 0) + dt;
    const eager = ctx.difficulty.aiItems;
    const pos = ctx.positionOf(kart);
    if (kart.item.kind === 'shield') useItemNow = kart.itemClock > 0.6;
    else if (kart.item.kind === 'boost') useItemNow = worstCurve < 0.16;
    else if (kart.item.kind === 'shot') {
      const ahead = ctx.karts.some((k) => k !== kart &&
        k.progress > kart.progress && k.progress - kart.progress < 240);
      useItemNow = ahead && kart.itemClock > 0.8 / eager;
    } else if (kart.item.kind === 'storm' || kart.item.kind === 'hook') {
      useItemNow = pos >= 4 && kart.itemClock > 1.1 / eager;
    } else useItemNow = kart.itemClock > 1.6 / eager;
    if (useItemNow) kart.itemClock = 0;
  } else {
    kart.itemClock = 0;
  }

  return { throttle, brake, steer, drift, useItemNow };
}
