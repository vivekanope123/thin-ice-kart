// Thin Ice — everything drawn on the lake. The camera follows the
// player north-up so the minimap and the world agree, the circuit
// is a groomed ribbon of darker ice with snow-bank edges you can
// read at speed, and every kart is a distinct colour with its
// driver's helmet and scarf. Drift cracks glow cyan, then gold,
// then white as the tiers charge — the boost reads before it fires.

import { SAMPLES, sampleAt } from './kart-physics.js';

export const VIEW_W = 1280, VIEW_H = 720;

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Decoration is placed once per track, deterministically, clear of
// the circuit: pines, lanterns on posts, shore rocks, ice shards.
export function buildScenery(built) {
  const rand = seeded(built.track.id.length * 7919 + 13);
  const items = [];
  let guard = 0;
  while (items.length < 240 && guard++ < 4000) {
    const x = 60 + rand() * 2480, y = 60 + rand() * 1680;
    let clear = true;
    for (let i = 0; i < SAMPLES; i += 6) {
      const s = built.line[i];
      if ((s.x - x) ** 2 + (s.y - y) ** 2 < (built.half + 66) ** 2) {
        clear = false; break;
      }
    }
    if (!clear) continue;
    const roll = rand();
    items.push({
      x, y, size: 0.7 + rand() * 0.9, lean: rand() * 0.24 - 0.12,
      kind: roll < 0.52 ? 'pine' : roll < 0.74 ? 'lantern'
        : roll < 0.9 ? 'rock' : 'shard',
    });
  }
  return items;
}

function ribbon(ctx, built, width, style) {
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i += 3) {
    const s = sampleAt(built, i);
    const x = s.x + s.nx * width, y = s.y + s.ny * width;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = SAMPLES; i >= 0; i -= 3) {
    const s = sampleAt(built, i);
    ctx.lineTo(s.x - s.nx * width, s.y - s.ny * width);
  }
  ctx.closePath();
  ctx.fillStyle = style;
  ctx.fill();
}

function drawSceneryItem(ctx, item, track, time) {
  const { x, y, size } = item;
  if (item.kind === 'pine') {
    ctx.fillStyle = 'rgba(10,40,50,0.25)';
    ctx.beginPath(); ctx.ellipse(x + 8, y + 10, 26 * size, 9 * size, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#5a3d22';
    ctx.fillRect(x - 3 * size, y - 6 * size, 6 * size, 14 * size);
    for (let tier = 0; tier < 3; tier++) {
      const w = (30 - tier * 7) * size, top = y - (18 + tier * 17) * size;
      ctx.fillStyle = tier % 2 ? '#14532d' : '#1b6b3a';
      ctx.beginPath();
      ctx.moveTo(x - w, top + 22 * size);
      ctx.lineTo(x + item.lean * 40, top - 16 * size);
      ctx.lineTo(x + w, top + 22 * size);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(240,250,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.45, top + 6 * size);
      ctx.lineTo(x + item.lean * 40, top - 16 * size);
      ctx.lineTo(x + w * 0.45, top + 6 * size);
      ctx.closePath(); ctx.fill();
    }
  } else if (item.kind === 'lantern') {
    const glow = 0.75 + Math.sin(time * 2.4 + x * 0.01) * 0.25;
    const halo = ctx.createRadialGradient(x, y - 26 * size, 2, x, y - 26 * size, 52 * size);
    halo.addColorStop(0, `rgba(255,184,77,${0.5 * glow})`);
    halo.addColorStop(1, 'rgba(255,184,77,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(x, y - 26 * size, 52 * size, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 4 * size;
    ctx.beginPath(); ctx.moveTo(x, y + 8 * size); ctx.lineTo(x, y - 30 * size); ctx.stroke();
    ctx.fillStyle = '#ffb84d';
    ctx.beginPath(); ctx.arc(x, y - 26 * size, 8 * size, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(x, y - 26 * size, 4 * size, 0, 7); ctx.fill();
  } else if (item.kind === 'rock') {
    ctx.fillStyle = '#6b7c8c';
    ctx.beginPath();
    ctx.moveTo(x - 18 * size, y + 8 * size);
    ctx.lineTo(x - 6 * size, y - 12 * size);
    ctx.lineTo(x + 12 * size, y - 8 * size);
    ctx.lineTo(x + 19 * size, y + 8 * size);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(245,252,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(x - 6 * size, y - 12 * size);
    ctx.lineTo(x + 12 * size, y - 8 * size);
    ctx.lineTo(x + 4 * size, y - 2 * size);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(190,235,250,0.9)';
    ctx.beginPath();
    ctx.moveTo(x - 7 * size, y + 10 * size);
    ctx.lineTo(x + item.lean * 30, y - 30 * size);
    ctx.lineTo(x + 9 * size, y + 10 * size);
    ctx.closePath(); ctx.fill();
  }
  void track;
}

// The lake itself: gradient ice, pressure ridges, the groomed
// circuit with snow banks and chevron edges, the cracked shortcut
// chord, ember pads, the start gantry and the chequered line.
export function paintLake(ctx, game, cam) {
  const { built, scenery, time } = game;
  const track = built.track;
  const grad = ctx.createLinearGradient(0, 0, 0, 1800);
  grad.addColorStop(0, track.sky[1]);
  grad.addColorStop(0.35, track.ice);
  grad.addColorStop(1, track.ice);
  ctx.fillStyle = grad;
  ctx.fillRect(cam.x - 700, cam.y - 450, VIEW_W + 1400, VIEW_H + 900);

  // Pressure ridges and old cracks in the wild ice.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  const rand = seeded(99);
  ctx.beginPath();
  for (let i = 0; i < 46; i++) {
    let x = rand() * 2600, y = rand() * 1800;
    ctx.moveTo(x, y);
    for (let seg = 0; seg < 4; seg++) {
      x += (rand() - 0.5) * 190; y += (rand() - 0.5) * 130;
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();

  if (track.deco === 'aurora') {
    for (let band = 0; band < 3; band++) {
      ctx.strokeStyle = `rgba(125,255,203,${0.16 - band * 0.04})`;
      ctx.lineWidth = 44 - band * 11;
      ctx.beginPath();
      for (let x = 0; x <= 2600; x += 130) {
        const y = 120 + band * 90 + Math.sin(x * 0.002 + time * 0.4 + band) * 55;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  if (track.deco === 'thaw') {
    ctx.fillStyle = 'rgba(46,90,120,0.5)';
    for (let i = 0; i < 9; i++) {
      const x = 240 + ((i * 613) % 2200), y = 200 + ((i * 389) % 1400);
      ctx.beginPath();
      ctx.ellipse(x, y, 90 + (i % 3) * 40, 34 + (i % 2) * 16, i, 0, 7);
      ctx.fill();
    }
  }

  // Snow banks, then the groomed ribbon, then its pale centre wear.
  ribbon(ctx, built, built.half + 30, '#f4fbff');
  ribbon(ctx, built, built.half + 12, track.edge);
  ribbon(ctx, built, built.half, track.road);
  ribbon(ctx, built, built.half * 0.62, 'rgba(255,255,255,0.10)');

  // Red-and-white edge blocks on the outside of real bends.
  for (let i = 0; i < SAMPLES; i += 9) {
    const s = built.line[i];
    if (s.curve < 0.13) continue;
    const side = Math.sign(s.tx * built.line[(i + 16) % SAMPLES].ty -
      s.ty * built.line[(i + 16) % SAMPLES].tx) || 1;
    ctx.save();
    ctx.translate(s.x + s.nx * side * (built.half + 20),
      s.y + s.ny * side * (built.half + 20));
    ctx.rotate(Math.atan2(s.ty, s.tx));
    ctx.fillStyle = (i / 9) % 2 ? '#e23b3b' : '#ffffff';
    ctx.fillRect(-17, -8, 34, 16);
    ctx.restore();
  }

  // The shortcut: a cracked chord with a sign at its mouth.
  const a = built.cutA, b = built.cutB;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#f4fbff'; ctx.lineWidth = 128;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = '#7fc4de'; ctx.lineWidth = 104;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(20,70,100,0.55)'; ctx.lineWidth = 3;
  const crackRand = seeded(7);
  for (let i = 0; i < 22; i++) {
    const t = crackRand();
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + (crackRand() - 0.5) * 90, y + (crackRand() - 0.5) * 90);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.fillStyle = '#5a3d22'; ctx.fillRect(-4, -6, 8, 44);
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath();
  ctx.moveTo(-34, -34); ctx.lineTo(30, -34); ctx.lineTo(48, -18);
  ctx.lineTo(30, -2); ctx.lineTo(-34, -2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a2405';
  ctx.font = 'bold 17px "Trebuchet MS",sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHORTCUT', 2, -12);
  ctx.restore();

  // Ember boost pads: chevrons that pulse toward travel.
  for (const pad of built.pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(Math.atan2(pad.ty, pad.tx));
    const pulse = 0.72 + Math.sin(time * 6) * 0.28;
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = `rgba(255,${140 + c * 36},40,${pulse - c * 0.18})`;
      ctx.beginPath();
      const x = -34 + c * 30;
      ctx.moveTo(x, -52); ctx.lineTo(x + 30, 0); ctx.lineTo(x, 52);
      ctx.lineTo(x + 13, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // Start line and gantry: the finish you cross first.
  const s0 = sampleAt(built, 0);
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(Math.atan2(s0.ty, s0.tx));
  const cell = built.half / 4;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#14181f' : '#ffffff';
      ctx.fillRect(-16 + r * 16, -built.half + c * cell, 16, cell);
    }
  }
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(-8, -built.half - 46, 16, 52);
  ctx.fillRect(-8, built.half - 6, 16, 52);
  ctx.fillStyle = track.accent;
  ctx.fillRect(-14, -built.half - 52, 28, built.half * 2 + 104);
  ctx.fillStyle = '#241a08';
  ctx.font = 'bold 30px "Trebuchet MS",sans-serif';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillText('THIN ICE', 0, 10);
  ctx.restore();
  ctx.restore();

  for (const item of scenery) {
    if (Math.abs(item.x - cam.x) < 860 && Math.abs(item.y - cam.y) < 560) {
      drawSceneryItem(ctx, item, track, time);
    }
  }
}

// Item crates: glowing gift boxes that bob and turn. The question
// mark is big enough to read at speed and in a shrunk screenshot.
export function paintCrates(ctx, game) {
  for (const crate of game.crates) {
    if (crate.taken > 0) continue;
    const bob = Math.sin(game.time * 3 + crate.bob) * 5;
    ctx.save();
    ctx.translate(crate.x, crate.y + bob);
    ctx.rotate(Math.sin(game.time * 1.6 + crate.bob) * 0.16);
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 52);
    halo.addColorStop(0, 'rgba(255,210,90,0.55)');
    halo.addColorStop(1, 'rgba(255,210,90,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, 0, 52, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffb84d';
    ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-24, -24, 48, 48, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e23b3b';
    ctx.fillRect(-24, -6, 48, 12);
    ctx.fillRect(-6, -24, 12, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px "Trebuchet MS",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

export function paintHazards(ctx, game) {
  for (const slick of game.hazards.slicks) {
    ctx.save();
    ctx.translate(slick.x, slick.y);
    ctx.fillStyle = 'rgba(170,230,250,0.75)';
    ctx.beginPath(); ctx.ellipse(0, 0, 38, 24, 0.5, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, 38, 24, 0.5, 0, 7); ctx.stroke();
    ctx.fillStyle = '#14506e';
    ctx.font = 'bold 15px "Trebuchet MS",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SLICK', 0, 5);
    ctx.restore();
  }
  for (const ball of game.hazards.snowballs) {
    ctx.save();
    ctx.translate(ball.x, ball.y);
    ctx.strokeStyle = 'rgba(226,59,59,0.8)'; ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-ball.vx * 0.09, -ball.vy * 0.09);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = '#9fc8dc'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.stroke();
    ctx.fillStyle = '#e23b3b';
    ctx.fillRect(-17, -4, 34, 8);
    ctx.restore();
  }
  // Ferry-hook ropes.
  for (const kart of game.karts) {
    if (!kart.hook) continue;
    const t = kart.hook.target;
    ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 4;
    ctx.setLineDash([9, 6]);
    ctx.beginPath(); ctx.moveTo(kart.x, kart.y); ctx.lineTo(t.x, t.y); ctx.stroke();
    ctx.setLineDash([]);
  }
}

// One kart: runners, hull, nose, seat, driver with helmet and a
// scarf that streams with speed. The boss wears a crown stripe.
// Name plates ride above rivals so the field reads as people.
export function paintKart(ctx, kart, game, showName) {
  // Drift crack trail under the runners.
  for (const mark of kart.crackTrail) {
    const fade = Math.max(0, 1 - mark.age / 1.6);
    ctx.strokeStyle = mark.tier >= 3
      ? `rgba(255,255,255,${fade})`
      : mark.tier === 2 ? `rgba(255,190,60,${fade})`
        : `rgba(90,220,255,${fade * 0.9})`;
    ctx.lineWidth = 5 + mark.tier * 2.5;
    ctx.beginPath();
    ctx.moveTo(mark.x - 20, mark.y + 11);
    ctx.lineTo(mark.x, mark.y - 9);
    ctx.lineTo(mark.x + 21, mark.y + 10);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.fillStyle = 'rgba(8,30,48,0.35)';
  ctx.beginPath(); ctx.ellipse(5, 13, 34, 15, 0, 0, 7); ctx.fill();
  ctx.rotate(kart.angle);

  const speed = Math.hypot(kart.vx, kart.vy);
  if (kart.boost > 0) {
    const flame = 34 + Math.sin(game.time * 34 + kart.slot) * 12;
    const grad = ctx.createLinearGradient(-26, 0, -26 - flame, 0);
    grad.addColorStop(0, 'rgba(255,240,180,0.95)');
    grad.addColorStop(0.45, 'rgba(255,150,40,0.9)');
    grad.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-24, -11); ctx.lineTo(-26 - flame, 0); ctx.lineTo(-24, 11);
    ctx.closePath(); ctx.fill();
  }
  // Runners.
  ctx.strokeStyle = '#39434e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const side of [-15, 15]) {
    ctx.beginPath(); ctx.moveTo(-26, side); ctx.lineTo(30, side); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(30, side); ctx.lineTo(38, side - Math.sign(side) * 2); ctx.stroke();
  }
  // Hull.
  ctx.fillStyle = kart.racer.colour;
  ctx.strokeStyle = kart.racer.trim; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(36, 0); ctx.lineTo(18, -17); ctx.lineTo(-24, -17);
  ctx.lineTo(-30, 0); ctx.lineTo(-24, 17); ctx.lineTo(18, 17);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = kart.racer.trim;
  ctx.beginPath();
  ctx.moveTo(36, 0); ctx.lineTo(21, -11); ctx.lineTo(14, 0); ctx.lineTo(21, 11);
  ctx.closePath(); ctx.fill();
  // Seat and driver.
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.roundRect(-20, -12, 22, 24, 6); ctx.fill();
  const scarf = Math.min(30, speed * 0.06);
  ctx.strokeStyle = kart.isPlayer ? '#e23b3b' : kart.racer.trim;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.quadraticCurveTo(-8 - scarf * 0.6, Math.sin(game.time * 9 + kart.slot) * 6,
    -8 - scarf, Math.sin(game.time * 7 + kart.slot * 2) * 9);
  ctx.stroke();
  ctx.fillStyle = kart.racer.colour;
  ctx.beginPath(); ctx.arc(-6, 0, 11, 0, 7); ctx.fill();
  ctx.fillStyle = '#f6cfa5';
  ctx.beginPath(); ctx.arc(-2, 0, 8, 0, 7); ctx.fill();
  ctx.fillStyle = kart.racer.trim;
  ctx.beginPath(); ctx.arc(-4, 0, 8.5, Math.PI * 0.55, Math.PI * 1.55); ctx.fill();
  if (kart.racer.skill > 1.0) {
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath();
    ctx.moveTo(-12, -8); ctx.lineTo(-7, -15); ctx.lineTo(-3, -8);
    ctx.lineTo(2, -15); ctx.lineTo(4, -7); ctx.closePath(); ctx.fill();
  }
  // Wheels peek out at the corners.
  ctx.fillStyle = '#14181f';
  for (const [wx, wy] of [[20, -19], [20, 19], [-20, -19], [-20, 19]]) {
    ctx.beginPath(); ctx.arc(wx, wy, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#cfd8e0';
    ctx.beginPath(); ctx.arc(wx, wy, 2.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#14181f';
  }
  ctx.restore();

  if (kart.shield > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    const halo = ctx.createRadialGradient(0, 0, 20, 0, 0, 58);
    halo.addColorStop(0, 'rgba(255,200,90,0)');
    halo.addColorStop(0.8, 'rgba(255,200,90,0.35)');
    halo.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, 0, 58, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,70,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 46, 0, 7); ctx.stroke();
    ctx.restore();
  }
  if (showName && !kart.isPlayer) {
    ctx.save();
    ctx.font = 'bold 17px "Trebuchet MS",sans-serif';
    ctx.textAlign = 'center';
    const label = kart.racer.name;
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = 'rgba(6,22,36,0.72)';
    ctx.beginPath(); ctx.roundRect(kart.x - w / 2, kart.y - 64, w, 24, 12); ctx.fill();
    ctx.fillStyle = kart.racer.skill > 1.0 ? '#ffcf3f' : '#ffffff';
    ctx.fillText(label, kart.x, kart.y - 47);
    ctx.restore();
  }
  if (kart.isPlayer) {
    ctx.save();
    ctx.fillStyle = '#ffcf3f';
    ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 2;
    const bob = Math.sin(game.time * 5) * 4;
    ctx.beginPath();
    ctx.moveTo(kart.x, kart.y - 52 + bob);
    ctx.lineTo(kart.x - 13, kart.y - 74 + bob);
    ctx.lineTo(kart.x + 13, kart.y - 74 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

// Falling snow over everything, denser in a whiteout.
export function paintSnow(ctx, game, cam) {
  const storm = game.hazards.whiteout > 0;
  const count = storm ? 340 : 110;
  ctx.fillStyle = storm ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.65)';
  const rand = seeded(4242);
  for (let i = 0; i < count; i++) {
    const fall = (rand() * 900 + game.time * (60 + rand() * 90)) % 760;
    const sway = Math.sin(game.time * 1.7 + i) * 22;
    const x = cam.x - 640 + ((rand() * 1400 + game.time * (storm ? 260 : 26)) % 1400);
    const y = cam.y - 380 + fall;
    ctx.beginPath();
    ctx.arc(x + sway * 0.3, y, storm ? 3.4 : 2.3, 0, 7);
    ctx.fill();
  }
  if (storm) {
    ctx.fillStyle = 'rgba(240,248,255,0.34)';
    ctx.fillRect(cam.x - 700, cam.y - 450, VIEW_W + 1400, VIEW_H + 900);
  }
}
