// Thin Ice — the heads-up display and every screen that is not the
// race itself: title and cup map, countdown, pause, results and
// the cup table. The HUD is built for a shrunk screenshot: position
// and lap are huge, the item slot is a labelled box, the drift
// meter fills in three named tiers, and the minimap shows all
// eight karts so the race reads as a race, not a solo skate.

import { TRACKS, DIFFICULTIES, CUP_POINTS, COUNT_LINE } from './tracks-and-racers.js';
import { SAMPLES } from './kart-physics.js';

export const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

export function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(6,24,40,${alpha})`;
  ctx.strokeStyle = 'rgba(140,220,250,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); ctx.stroke();
}

export function formatTime(seconds) {
  if (!seconds || seconds < 0) return '0:00.0';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function minimap(ctx, game, x, y, w, h) {
  panel(ctx, x, y, w, h, 0.66);
  const sx = (v) => x + 14 + (v / 2600) * (w - 28);
  const sy = (v) => y + 12 + (v / 1800) * (h - 24);
  ctx.strokeStyle = 'rgba(190,235,255,0.9)';
  ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i += 12) {
    const s = game.built.line[i % SAMPLES];
    if (i === 0) ctx.moveTo(sx(s.x), sy(s.y)); else ctx.lineTo(sx(s.x), sy(s.y));
  }
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,184,77,0.95)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx(game.built.cutA.x), sy(game.built.cutA.y));
  ctx.lineTo(sx(game.built.cutB.x), sy(game.built.cutB.y));
  ctx.stroke();
  for (const kart of game.karts) {
    ctx.fillStyle = kart.isPlayer ? '#ffcf3f' : kart.racer.colour;
    ctx.strokeStyle = '#06203a'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sx(kart.x), sy(kart.y), kart.isPlayer ? 6.5 : 4.6, 0, 7);
    ctx.fill(); ctx.stroke();
  }
}

// The race HUD. `game.banner` is a short centred message (a boss
// taunt, "FINAL LAP", "SHORTCUT!") that fades on its own.
export function paintHud(ctx, game) {
  const player = game.player;
  const pos = game.positionOf(player);
  const laps = game.built.track.laps;

  panel(ctx, 22, 18, 252, 118);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = pos === 1 ? '#ffcf3f' : '#ffffff';
  ctx.font = 'bold 64px "Trebuchet MS",sans-serif';
  ctx.fillText(ORDINALS[pos - 1], 40, 84);
  ctx.font = 'bold 25px "Trebuchet MS",sans-serif';
  ctx.fillStyle = '#bfe9fa';
  ctx.fillText(`of 8`, 178, 84);
  ctx.font = 'bold 27px "Trebuchet MS",sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`LAP ${Math.min(player.lap, laps)}/${laps}`, 40, 122);

  panel(ctx, 992, 18, 266, 92);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#bfe9fa';
  ctx.font = 'bold 19px "Trebuchet MS",sans-serif';
  ctx.fillText(game.built.track.name.toUpperCase(), 1238, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 31px "Trebuchet MS",sans-serif';
  ctx.fillText(formatTime(game.raceTime), 1238, 86);
  ctx.textAlign = 'left';

  minimap(ctx, game, 1012, 478, 246, 176);

  // Item slot, bottom-left: roulette spin, then the item big and
  // named, with the key that fires it.
  panel(ctx, 22, 548, 306, 150);
  ctx.fillStyle = '#bfe9fa';
  ctx.font = 'bold 18px "Trebuchet MS",sans-serif';
  ctx.fillText('ITEM — press E / click', 40, 578);
  if (player.roulette > 0) {
    const icons = ['🔥', '❄', '🧊', '🏮', '🌨', '🪝'];
    const icon = icons[Math.floor(game.time * 14) % icons.length];
    ctx.font = '64px "Trebuchet MS",sans-serif';
    ctx.fillText(icon, 44, 652);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 23px "Trebuchet MS",sans-serif';
    ctx.fillText('drawing…', 126, 642);
  } else if (player.item) {
    ctx.font = '64px "Trebuchet MS",sans-serif';
    ctx.fillText(player.item.icon, 44, 652);
    ctx.fillStyle = '#ffcf3f';
    ctx.font = 'bold 25px "Trebuchet MS",sans-serif';
    ctx.fillText(player.item.name, 122, 628);
    ctx.fillStyle = '#dff4fd';
    ctx.font = '16px "Trebuchet MS",sans-serif';
    ctx.fillText(player.item.blurb, 122, 654);
  } else if (player.shield > 0) {
    ctx.font = '52px "Trebuchet MS",sans-serif';
    ctx.fillText('🏮', 44, 648);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 23px "Trebuchet MS",sans-serif';
    ctx.fillText('Lantern Ward lit', 116, 640);
  } else {
    ctx.fillStyle = 'rgba(220,245,255,0.75)';
    ctx.font = 'bold 23px "Trebuchet MS",sans-serif';
    ctx.fillText('hit a ? crate', 44, 640);
  }

  // Drift meter, bottom-centre: the lead verb, measured. Three
  // segments light cyan, gold, white; releasing spends them.
  const meterX = 440, meterY = 646, segW = 128;
  panel(ctx, 416, meterY - 42, 448, 38, 0.72);
  ctx.textAlign = 'center';
  ctx.fillStyle = player.drifting ? '#ffffff' : 'rgba(220,245,255,0.8)';
  ctx.font = 'bold 21px "Trebuchet MS",sans-serif';
  ctx.fillText(player.drifting
    ? (player.driftTier >= 3 ? 'DRIFT CRACKED WHITE — LET GO!'
      : player.driftTier === 2 ? 'DRIFT GOLD — hold for white…'
        : player.driftTier === 1 ? 'DRIFT CYAN — keep sliding…'
          : 'DRIFTING — the ice is cracking…')
    : 'hold SHIFT + steer to DRIFT', 640, meterY - 14);
  const fills = ['#57d8ff', '#ffbe3c', '#ffffff'];
  for (let seg = 0; seg < 3; seg++) {
    const charge = Math.max(0, Math.min(1, player.driftCharge / 2.1 * 3 - seg));
    ctx.fillStyle = 'rgba(6,24,40,0.8)';
    ctx.strokeStyle = 'rgba(140,220,250,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(meterX + seg * (segW + 10), meterY, segW, 26, 8);
    ctx.fill(); ctx.stroke();
    if (charge > 0) {
      ctx.fillStyle = fills[seg];
      ctx.beginPath();
      ctx.roundRect(meterX + seg * (segW + 10) + 3, meterY + 3,
        (segW - 6) * charge, 20, 6);
      ctx.fill();
    }
  }
  ctx.textAlign = 'left';

  if (player.offTrack && game.state === 'race') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd9a8';
    ctx.font = 'bold 24px "Trebuchet MS",sans-serif';
    ctx.fillText('DEEP SNOW — R puts you back on the ice', 640, 150);
    ctx.textAlign = 'left';
  }
  if (game.banner && game.bannerTime > 0) {
    const alpha = Math.min(1, game.bannerTime / 0.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px "Trebuchet MS",sans-serif';
    const w = ctx.measureText(game.banner).width + 56;
    panel(ctx, 640 - w / 2, 168, w, 62, 0.72);
    ctx.fillStyle = '#ffcf3f';
    ctx.fillText(game.banner, 640, 212);
    ctx.restore();
    ctx.textAlign = 'left';
  }
}

// A small track outline for the cup map, drawn from the same
// control points the race samples.
function trackOutline(ctx, track, x, y, w, h, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 4; ctx.lineJoin = 'round';
  ctx.beginPath();
  track.points.forEach(([px, py], i) => {
    const ox = x + (px / 2600) * w, oy = y + (py / 1800) * h;
    if (i === 0) ctx.moveTo(ox, oy); else ctx.lineTo(ox, oy);
  });
  ctx.closePath(); ctx.stroke();
}

// Title screen and cup map in one: pick a track, pick a
// difficulty, read the boss line, start. Buttons are returned as
// hit boxes the main loop tests mouse clicks against.
export function paintMenu(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#0a2c48');
  grad.addColorStop(0.62, '#7fb8d4');
  grad.addColorStop(1, '#cfeaf6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 173 + game.time * 30) % 1280;
    const y = (i * 97 + game.time * 55) % 720;
    ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 96px Georgia,serif';
  ctx.fillText('Thin Ice', 640, 118);
  ctx.font = 'italic 27px Georgia,serif';
  ctx.fillStyle = '#dff4fd';
  ctx.fillText('Drift, and the lake cracks under you. Let go, and it throws you forward.', 640, 162);
  ctx.font = 'bold 20px "Trebuchet MS",sans-serif';
  ctx.fillStyle = '#ffcf3f';
  ctx.fillText(COUNT_LINE, 640, 196);

  const buttons = [];
  TRACKS.forEach((track, i) => {
    const x = 52 + i * 302, y = 228, w = 282, h = 252;
    const chosen = game.menuTrack === i;
    const locked = i > game.unlocked;
    panel(ctx, x, y, w, h, chosen ? 0.92 : 0.68);
    if (chosen) {
      ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.stroke();
    }
    trackOutline(ctx, track, x + 22, y + 18, w - 44, 128,
      locked ? 'rgba(180,200,215,0.5)' : track.accent);
    ctx.textAlign = 'center';
    ctx.fillStyle = locked ? '#9db8c8' : '#ffffff';
    ctx.font = 'bold 27px "Trebuchet MS",sans-serif';
    ctx.fillText(locked ? '🔒 ' + track.name : track.name, x + w / 2, y + 182);
    ctx.font = 'italic 18px Georgia,serif';
    ctx.fillStyle = '#bfe9fa';
    ctx.fillText(track.place, x + w / 2, y + 208);
    ctx.font = 'bold 18px "Trebuchet MS",sans-serif';
    ctx.fillStyle = '#ffcf3f';
    ctx.fillText('boss: ' + track.boss, x + w / 2, y + 234);
    if (!locked) buttons.push({ x, y, w, h, action: 'track', value: i });
  });

  DIFFICULTIES.forEach((diff, i) => {
    const x = 262 + i * 262, y = 502, w = 242, h = 64;
    const chosen = game.menuDifficulty === i;
    panel(ctx, x, y, w, h, chosen ? 0.95 : 0.66);
    if (chosen) {
      ctx.strokeStyle = '#57d8ff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 25px "Trebuchet MS",sans-serif';
    ctx.fillText(diff.name, x + w / 2, y + 30);
    ctx.font = 'italic 16px Georgia,serif';
    ctx.fillStyle = '#bfe9fa';
    ctx.fillText(diff.blurb, x + w / 2, y + 53);
    buttons.push({ x, y, w, h, action: 'difficulty', value: i });
  });

  const track = TRACKS[game.menuTrack];
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 21px Georgia,serif';
  ctx.fillText(track.bossLine, 640, 600);
  panel(ctx, 490, 618, 300, 62, 0.95);
  ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(490, 618, 300, 62, 16); ctx.stroke();
  ctx.fillStyle = '#ffcf3f';
  ctx.font = 'bold 30px "Trebuchet MS",sans-serif';
  ctx.fillText('▶  RACE', 640, 659);
  buttons.push({ x: 490, y: 618, w: 300, h: 62, action: 'start' });

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0a3552';
  ctx.font = 'bold 18px "Trebuchet MS",sans-serif';
  ctx.fillText('WASD / arrows drive · SHIFT drift · E item · R respawn · P pause · M mute', 34, 700);
  ctx.textAlign = 'right';
  ctx.fillText('cup points ' + game.cupPoints + ' · best ' +
    (game.bestTimes[track.id] ? formatTime(game.bestTimes[track.id]) : '—'), 1246, 700);
  ctx.textAlign = 'left';
  return buttons;
}

export function paintCountdown(ctx, game) {
  const n = Math.ceil(game.countdown);
  ctx.textAlign = 'center';
  panel(ctx, 390, 92, 500, 118, 0.8);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Trebuchet MS",sans-serif';
  ctx.fillText(game.built.track.name, 640, 138);
  ctx.font = 'italic 21px Georgia,serif';
  ctx.fillStyle = '#ffcf3f';
  ctx.fillText(game.built.track.bossLine, 640, 172);
  ctx.font = 'bold 118px "Trebuchet MS",sans-serif';
  ctx.fillStyle = n > 0 ? '#ffffff' : '#7dffcb';
  ctx.strokeStyle = '#06203a'; ctx.lineWidth = 10;
  const label = n > 0 ? String(n) : 'GO!';
  ctx.strokeText(label, 905, 420);
  ctx.fillText(label, 905, 420);
  ctx.textAlign = 'left';
}

// Results: finishing order, cup points banked, what unlocked, and
// the two ways onward — next track of the cup, or back to the map.
export function paintResults(ctx, game) {
  ctx.fillStyle = 'rgba(4,18,32,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 340, 66, 600, 588, 0.94);
  ctx.textAlign = 'center';
  const place = game.playerPlace;
  ctx.fillStyle = place === 1 ? '#ffcf3f' : '#ffffff';
  ctx.font = 'bold 54px Georgia,serif';
  ctx.fillText(place === 1 ? 'You crossed first.' : `You finished ${ORDINALS[place - 1]}.`,
    640, 138);
  ctx.font = 'italic 21px Georgia,serif';
  ctx.fillStyle = '#bfe9fa';
  ctx.fillText(`${game.built.track.name} · ${formatTime(game.raceTime)} · ` +
    `best lap ${formatTime(game.player.bestLap)}`, 640, 172);

  const order = [...game.karts].sort((a, b) =>
    (a.finished || 99) - (b.finished || 99) || b.progress - a.progress);
  order.forEach((kart, i) => {
    const y = 222 + i * 40;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.18)';
      ctx.beginPath(); ctx.roundRect(392, y - 27, 496, 36, 10); ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px "Trebuchet MS",sans-serif';
    ctx.fillText(ORDINALS[i], 412, y);
    ctx.fillStyle = kart.racer.colour;
    ctx.beginPath(); ctx.arc(492, y - 8, 11, 0, 7); ctx.fill();
    ctx.strokeStyle = kart.racer.trim; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(492, y - 8, 11, 0, 7); ctx.stroke();
    ctx.fillStyle = kart.isPlayer ? '#ffcf3f' : '#ffffff';
    ctx.fillText(kart.racer.name, 518, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#bfe9fa';
    ctx.fillText('+' + CUP_POINTS[i] + ' pts', 868, y);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 23px "Trebuchet MS",sans-serif';
  ctx.fillText(`Cup points: ${game.cupPoints}` +
    (game.justUnlocked ? ` · unlocked ${game.justUnlocked}!` : ''), 640, 562);
  const buttons = [];
  panel(ctx, 420, 582, 200, 54, 0.95);
  ctx.fillStyle = '#7dffcb';
  ctx.font = 'bold 24px "Trebuchet MS",sans-serif';
  ctx.fillText('NEXT TRACK', 520, 617);
  buttons.push({ x: 420, y: 582, w: 200, h: 54, action: 'next' });
  panel(ctx, 660, 582, 200, 54, 0.95);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CUP MAP', 760, 617);
  buttons.push({ x: 660, y: 582, w: 200, h: 54, action: 'menu' });
  ctx.textAlign = 'left';
  return buttons;
}

export function paintPause(ctx) {
  ctx.fillStyle = 'rgba(4,18,32,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 440, 250, 400, 220, 0.94);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px Georgia,serif';
  ctx.fillText('Held on the ice', 640, 322);
  ctx.font = '20px "Trebuchet MS",sans-serif';
  ctx.fillStyle = '#bfe9fa';
  ctx.fillText('P or Esc to race on · Q for the cup map', 640, 366);
  ctx.fillText('WASD drive · SHIFT drift · E item · R respawn', 640, 400);
  ctx.textAlign = 'left';
}
