// Thin Ice — track geometry and kart movement.
//
// The whole game hangs on one verb: DRIFT. On ice a kart's nose and
// its travel disagree; holding drift lets the nose swing wide while
// the kart keeps sliding, and the slide cracks the ice under the
// runners. A longer, cleaner slide cracks deeper — three tiers of
// crack — and letting go spends the crack as boost. That is the
// racing line worth learning on every track: brake late, slide the
// corner, leave on fire.

export const SAMPLES = 720;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the closed centreline and precompute tangent, normal and
// curvature at every sample. Curvature is what the AI brakes for
// and what the painter uses to lay chevrons on the outside of bends.
export function buildTrack(track) {
  const pts = track.points, n = pts.length, line = [];
  for (let i = 0; i < SAMPLES; i++) {
    const f = (i / SAMPLES) * n, k = Math.floor(f), t = f - k;
    const [x, y] = catmull(
      pts[(k + n - 1) % n], pts[k % n], pts[(k + 1) % n], pts[(k + 2) % n], t);
    line.push({ x, y, tx: 0, ty: 0, nx: 0, ny: 0, curve: 0 });
  }
  let length = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const a = line[(i + SAMPLES - 1) % SAMPLES];
    const b = line[(i + 1) % SAMPLES];
    const dx = b.x - a.x, dy = b.y - a.y, m = Math.hypot(dx, dy) || 1;
    line[i].tx = dx / m; line[i].ty = dy / m;
    line[i].nx = -dy / m; line[i].ny = dx / m;
    length += Math.hypot(line[(i + 1) % SAMPLES].x - line[i].x,
      line[(i + 1) % SAMPLES].y - line[i].y);
  }
  for (let i = 0; i < SAMPLES; i++) {
    const a = line[(i + SAMPLES - 12) % SAMPLES];
    const b = line[(i + 12) % SAMPLES];
    line[i].curve = Math.abs(a.tx * b.ty - a.ty * b.tx);
  }
  const at = (frac) => line[Math.floor(frac * SAMPLES) % SAMPLES];
  const cut = track.shortcut;
  return {
    track, line, length, half: track.width / 2,
    cutA: at(cut.from), cutB: at(cut.to),
    cutFrom: Math.floor(cut.from * SAMPLES),
    cutTo: Math.floor(cut.to * SAMPLES),
    pads: track.pads.map((f) => ({ ...at(f), frac: f })),
    crateRows: track.crates.map((f) => Math.floor(f * SAMPLES)),
  };
}

export function sampleAt(built, index) {
  return built.line[((index % SAMPLES) + SAMPLES) % SAMPLES];
}

// Nearest centreline sample, searched in a window around the kart's
// last known index so a kart on the shortcut cannot snap to a
// parallel stretch of track. A periodic wide search recovers karts
// that were spun or respawned far from where the window expects.
export function nearestSample(built, kart) {
  let best = kart.sample, bestD = Infinity;
  const search = (from, to) => {
    for (let o = from; o <= to; o++) {
      const i = ((kart.sample + o) % SAMPLES + SAMPLES) % SAMPLES;
      const s = built.line[i];
      const d = (s.x - kart.x) ** 2 + (s.y - kart.y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
  };
  search(-46, 46);
  if (bestD > 420 * 420) {
    bestD = Infinity;
    for (let i = 0; i < SAMPLES; i += 3) {
      const s = built.line[i];
      const d = (s.x - kart.x) ** 2 + (s.y - kart.y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    kart.sample = best; search(-4, 4);
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

function distToSegment(px, py, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const len2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / len2));
  const x = a.x + vx * t, y = a.y + vy * t;
  return { dist: Math.hypot(px - x, py - y), t };
}

// What surface is under the runners? 'ice' is the groomed circuit,
// 'cut' the cracked shortcut chord (fast, narrow), 'snow' the deep
// stuff off the edges, which drags a kart to a crawl. The shortcut
// also reports a virtual sample index so lap progress flows through
// it instead of jumping backwards.
export function surfaceAt(built, kart) {
  const near = nearestSample(built, kart);
  const cut = distToSegment(kart.x, kart.y, built.cutA, built.cutB);
  const onCut = cut.dist < 62 && cut.t > 0.02 && cut.t < 0.98;
  if (onCut && near.dist > built.half * 0.72) {
    const span = (built.cutTo - built.cutFrom + SAMPLES) % SAMPLES;
    return {
      kind: 'cut', index: near.index,
      virtual: built.cutFrom + span * cut.t, dist: cut.dist,
    };
  }
  return {
    kind: near.dist <= built.half ? 'ice' : 'snow',
    index: near.index, virtual: near.index, dist: near.dist,
  };
}

export function makeKart(racer, slot, built) {
  // Two columns of four behind the start line, boss on pole.
  const row = Math.floor(slot / 2), col = slot % 2;
  const back = 118 + row * 84, side = col === 0 ? -52 : 52;
  const s = sampleAt(built, -Math.round(back / 9));
  return {
    racer, slot, isPlayer: slot === 0,
    x: s.x + s.nx * side, y: s.y + s.ny * side,
    vx: 0, vy: 0, angle: Math.atan2(s.ty, s.tx),
    sample: ((SAMPLES - Math.round(back / 9)) % SAMPLES),
    lap: 1, progress: -back, checkpoint: 0, finished: 0,
    drifting: false, driftDir: 0, driftCharge: 0, driftTier: 0,
    boost: 0, spin: 0, shield: 0, slow: 0, hook: null,
    item: null, roulette: 0, offTrack: false, surface: 'ice',
    aiOffset: (slot - 3.5) * 16, aiWobble: slot * 1.7,
    bestLap: 0, lapStart: 0, crackTrail: [],
  };
}

const TAU = Math.PI * 2;
export function angleGap(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

// One physics step. `input` is {throttle, brake, steer, drift} with
// steer in -1..1. Returns events the caller turns into sound and
// particles: 'drift-start', 'tier-up', 'boost', 'pad'.
export function stepKart(kart, input, dt, built, events) {
  const speed = Math.hypot(kart.vx, kart.vy);
  const surf = surfaceAt(built, kart);
  kart.surface = surf.kind;
  kart.sample = surf.index;
  kart.offTrack = surf.kind === 'snow';

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.angle += dt * 11;
    kart.vx *= Math.pow(0.12, dt); kart.vy *= Math.pow(0.12, dt);
    kart.x += kart.vx * dt; kart.y += kart.vy * dt;
    return;
  }

  const wantDrift = input.drift && speed > 150 && Math.abs(input.steer) > 0.15;
  if (wantDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDir = Math.sign(input.steer);
    kart.driftCharge = 0; kart.driftTier = 0;
    events.push('drift-start');
  }
  if (kart.drifting) {
    if (!input.drift || speed < 90) {
      // Letting go spends the crack. Three tiers, three boosts.
      if (kart.driftTier > 0) {
        kart.boost = Math.max(kart.boost, 0.55 + kart.driftTier * 0.5);
        events.push('boost');
      }
      kart.drifting = false; kart.driftCharge = 0; kart.driftTier = 0;
    } else {
      kart.driftCharge += dt * (0.75 + speed / 620);
      const tier = kart.driftCharge > 2.1 ? 3
        : kart.driftCharge > 1.25 ? 2 : kart.driftCharge > 0.55 ? 1 : 0;
      if (tier > kart.driftTier) { kart.driftTier = tier; events.push('tier-up'); }
    }
  }

  const turnRate = kart.drifting ? 2.25 : 1.58;
  const steerAuthority = Math.min(1, speed / 190 + 0.22);
  kart.angle += input.steer * turnRate * steerAuthority * dt *
    (input.brake && speed < 40 ? -0.7 : 1);

  const topSpeed = kart.boost > 0 ? 640 : 452;
  const accel = kart.boost > 0 ? 560 : 330;
  if (kart.boost > 0) kart.boost -= dt;
  if (input.throttle) {
    kart.vx += Math.cos(kart.angle) * accel * dt;
    kart.vy += Math.sin(kart.angle) * accel * dt;
  }
  if (input.brake) {
    const back = speed > 60 ? 520 : 190;
    kart.vx -= Math.cos(kart.angle) * back * dt;
    kart.vy -= Math.sin(kart.angle) * back * dt;
  }

  // Grip: velocity is pulled toward where the nose points. Drifting
  // loosens the pull so the kart slides sideways through the bend;
  // deep snow both loosens and drags.
  const travel = Math.atan2(kart.vy, kart.vx);
  const grip = kart.drifting ? 1.15 : surf.kind === 'snow' ? 1.6 : 4.6;
  const driven = Math.hypot(kart.vx, kart.vy);
  if (driven > 8) {
    const pulled = travel + angleGap(kart.angle, travel) *
      Math.min(1, grip * dt);
    kart.vx = Math.cos(pulled) * driven;
    kart.vy = Math.sin(pulled) * driven;
  }
  let drag = surf.kind === 'snow' ? 1.55 : surf.kind === 'cut' ? 0.10 : 0.16;
  if (!input.throttle && kart.boost <= 0) drag += 0.35;
  const keep = Math.pow(Math.E, -drag * dt);
  kart.vx *= keep; kart.vy *= keep;
  const now = Math.hypot(kart.vx, kart.vy);
  const cap = surf.kind === 'snow' ? Math.min(topSpeed, 215) : topSpeed;
  if (now > cap) { kart.vx *= cap / now; kart.vy *= cap / now; }
  if (kart.slow > 0) {
    kart.slow -= dt;
    kart.vx *= Math.pow(0.35, dt); kart.vy *= Math.pow(0.35, dt);
  }

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.x = Math.max(40, Math.min(2560, kart.x));
  kart.y = Math.max(40, Math.min(1760, kart.y));

  // Ember pads: a straight shove along the track direction.
  for (const pad of built.pads) {
    if (Math.hypot(pad.x - kart.x, pad.y - kart.y) < 56 && kart.boost < 0.7) {
      kart.boost = 0.85;
      events.push('pad');
    }
  }

  // Lap progress from the (possibly virtual) sample index, guarded
  // by quarter checkpoints so the shortcut and spins cannot fake a
  // lap. Progress is what positions are ranked by.
  const frac = surf.virtual / SAMPLES;
  const quarter = Math.floor(frac * 4) % 4;
  const lapBase = (kart.lap - 1) * SAMPLES;
  if (kart.checkpoint === 3 && frac < 0.06 && kart.progress > lapBase + SAMPLES * 0.8) {
    kart.lap += 1;
    kart.checkpoint = 0;
    events.push('lap');
  } else if (quarter === (kart.checkpoint + 1) % 4) {
    kart.checkpoint = quarter;
  }
  kart.progress = (kart.lap - 1) * SAMPLES + surf.virtual;
  if (kart.drifting) {
    kart.crackTrail.push({ x: kart.x, y: kart.y, tier: kart.driftTier, age: 0 });
    if (kart.crackTrail.length > 90) kart.crackTrail.shift();
  }
}

// Kart-on-kart: a soft shove apart, the faster kart keeps its line.
// No spin from contact — hits spin you exactly once, and only items
// and slicks deliver them.
export function collideKarts(karts) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 46) {
        const push = (46 - d) / 2, ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
        if (rel < 0) {
          a.vx += ux * rel * 0.42; a.vy += uy * rel * 0.42;
          b.vx -= ux * rel * 0.42; b.vy -= uy * rel * 0.42;
        }
      }
    }
  }
}

export function respawnKart(kart, built) {
  const s = sampleAt(built, kart.sample);
  kart.x = s.x; kart.y = s.y;
  kart.angle = Math.atan2(s.ty, s.tx);
  kart.vx = s.tx * 120; kart.vy = s.ty * 120;
  kart.spin = 0; kart.drifting = false; kart.driftTier = 0;
}
