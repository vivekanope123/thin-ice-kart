// Thin Ice — the main loop. One verb carries the game: DRIFT.
// Hold Shift through a bend and the ice cracks under your runners
// in three tiers, cyan to gold to white; let go and the crack
// throws you forward. Around that verb sits a complete kart racer:
// eight karts on a grid, four frozen-lake tracks each owned by a
// boss racer, item crates with comeback-weighted draws, shortcuts
// across cracked chords, ember pads, laps, a cup to climb, and a
// finish line to cross first.

import {
  TRACKS, RACERS, DIFFICULTIES, CUP_POINTS, drawItem,
} from './tracks-and-racers.js';
import {
  SAMPLES, buildTrack, sampleAt, makeKart, stepKart,
  collideKarts, respawnKart,
} from './kart-physics.js';
import {
  buildCrates, makeHazards, useItem, stepHazards, stepCrates,
} from './items-and-hazards.js';
import { aiInput, BOSS_TAUNTS } from './ai-racers.js';
import {
  VIEW_W, VIEW_H, buildScenery, paintLake, paintCrates,
  paintHazards, paintKart, paintSnow,
} from './track-painter.js';
import {
  paintHud, paintMenu, paintCountdown, paintResults, paintPause,
} from './hud-and-menus.js';
import { LakeSound } from './engine-sound.js';

const canvas = document.getElementById('lake');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const sound = new LakeSound();

// A small deterministic random for races; screenshot scenes seed it
// so the same frame comes back every time the page is opened.
let seed = Number(params.get('seed') || 20261222) >>> 0;
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

const game = {
  state: 'menu', time: 0, raceTime: 0, countdown: 0,
  menuTrack: 0, menuDifficulty: 1, trackIndex: 0,
  difficulty: DIFFICULTIES[1], built: null, scenery: [],
  karts: [], player: null, crates: [], hazards: makeHazards(),
  banner: '', bannerTime: 0, buttons: [], finishOrder: 0,
  playerPlace: 0, cupPoints: 0, justUnlocked: '',
  unlocked: Number(localStorage.getItem('thin-ice-unlocked') || 0),
  bestTimes: JSON.parse(localStorage.getItem('thin-ice-best') || '{}'),
  cam: { x: 1300, y: 900 }, particles: [], confetti: [],
  lastBossGap: 0, shortcutSeen: false,
  positionOf(kart) {
    const ranked = [...this.karts].sort((a, b) =>
      (a.finished || 99) - (b.finished || 99) || b.progress - a.progress);
    return ranked.indexOf(kart) + 1;
  },
};

function bossRacer(track) {
  const base = RACERS[RACERS.length - 1];
  return { ...base, name: track.boss };
}

// Grid order puts the boss on pole and the player at the back of
// the front half: someone to chase from the first corner.
function startRace(trackIndex, difficultyIndex) {
  game.trackIndex = trackIndex;
  game.difficulty = DIFFICULTIES[difficultyIndex];
  const track = TRACKS[trackIndex];
  game.built = buildTrack(track);
  game.scenery = buildScenery(game.built);
  const order = [7, 2, 4, 0, 1, 5, 3, 6];
  game.karts = order.map((racerIndex, slot) => {
    const racer = racerIndex === 7 ? bossRacer(track) : RACERS[racerIndex];
    const kart = makeKart(racer, slot, game.built);
    kart.isPlayer = racerIndex === 0;
    return kart;
  });
  game.player = game.karts.find((k) => k.isPlayer);
  game.crates = buildCrates(game.built);
  game.hazards = makeHazards();
  game.particles = [];
  game.confetti = [];
  game.raceTime = 0;
  game.finishOrder = 0;
  game.playerPlace = 0;
  game.justUnlocked = '';
  game.shortcutSeen = false;
  game.banner = '';
  game.bannerTime = 0;
  game.state = 'countdown';
  game.countdown = 3.6;
  game.cam.x = game.player.x;
  game.cam.y = game.player.y;
}

function showBanner(text, seconds = 2.6) {
  game.banner = text;
  game.bannerTime = seconds;
}

function burst(x, y, colour, count, speed = 220) {
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2, v = speed * (0.35 + rand());
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.55 + rand() * 0.5, colour, size: 2.5 + rand() * 4,
    });
  }
}

const keys = new Set();
let itemQueued = false;
addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
    e.preventDefault();
  }
  sound.wake();
  if (key === 'm') { sound.muted = !sound.muted; return; }
  if (key === 'e' || key === 'enter') itemQueued = true;
  if ((key === 'p' || key === 'escape') &&
      (game.state === 'race' || game.state === 'paused')) {
    game.state = game.state === 'race' ? 'paused' : 'race';
  }
  if (key === 'q' && game.state === 'paused') game.state = 'menu';
  if (key === 'r' && game.state === 'race') respawnKart(game.player, game.built);
  if (game.state === 'menu') {
    if (key === 'arrowleft' || key === 'a') {
      game.menuTrack = Math.max(0, game.menuTrack - 1);
    }
    if (key === 'arrowright' || key === 'd') {
      game.menuTrack = Math.min(game.unlocked, game.menuTrack + 1);
    }
    if (key === 'enter' || key === ' ') {
      startRace(game.menuTrack, game.menuDifficulty);
    }
  }
  keys.add(key);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

canvas.addEventListener('pointerdown', (e) => {
  sound.wake();
  canvas.focus();
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width * VIEW_W;
  const y = (e.clientY - rect.top) / rect.height * VIEW_H;
  for (const button of game.buttons) {
    if (x >= button.x && x <= button.x + button.w &&
        y >= button.y && y <= button.y + button.h) {
      sound.play('click');
      if (button.action === 'track') game.menuTrack = button.value;
      if (button.action === 'difficulty') game.menuDifficulty = button.value;
      if (button.action === 'start') startRace(game.menuTrack, game.menuDifficulty);
      if (button.action === 'next') {
        const next = (game.trackIndex + 1) % TRACKS.length;
        game.menuTrack = next;
        startRace(next, game.menuDifficulty);
      }
      if (button.action === 'menu') game.state = 'menu';
      return;
    }
  }
  if (game.state === 'race') itemQueued = true;
});

function playerInput() {
  const steer =
    (keys.has('arrowright') || keys.has('d') ? 1 : 0) -
    (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
  return {
    throttle: keys.has('arrowup') || keys.has('w'),
    brake: keys.has('arrowdown') || keys.has('s'),
    steer,
    drift: keys.has('shift') || keys.has(' '),
  };
}

function handleEvents(events, kart) {
  for (const event of events) {
    if (kart.isPlayer) sound.play(event);
    if (event === 'lap' && kart.isPlayer) {
      const lapTime = game.raceTime - kart.lapStart;
      if (kart.lap > 1 && lapTime > 5) {
        if (!kart.bestLap || lapTime < kart.bestLap) kart.bestLap = lapTime;
      }
      kart.lapStart = game.raceTime;
      if (kart.lap === game.built.track.laps) showBanner('FINAL LAP!');
      else if (kart.lap <= game.built.track.laps) {
        showBanner(`LAP ${kart.lap} — ${game.positionOf(kart)} of 8`);
      }
    }
    if (event === 'tier-up' && kart.isPlayer) {
      burst(kart.x, kart.y, kart.driftTier >= 3 ? '#ffffff' : '#ffbe3c', 16, 180);
    }
    if (event === 'boost' && kart.isPlayer) {
      burst(kart.x, kart.y, '#ffb84d', 22, 260);
    }
    if (event === 'spin') burst(kart.x, kart.y, '#ffffff', 26, 300);
    if (event === 'snow-hit') burst(kart.x, kart.y, '#eaf7ff', 30, 340);
    if (event === 'ward-block') burst(kart.x, kart.y, '#ffcf3f', 20, 240);
  }
}

function finishKart(kart) {
  game.finishOrder += 1;
  kart.finished = game.finishOrder;
  if (kart.isPlayer) {
    game.playerPlace = kart.finished;
    game.cupPoints += CUP_POINTS[kart.finished - 1];
    const track = game.built.track;
    if (!game.bestTimes[track.id] || game.raceTime < game.bestTimes[track.id]) {
      game.bestTimes[track.id] = game.raceTime;
      localStorage.setItem('thin-ice-best', JSON.stringify(game.bestTimes));
    }
    if (kart.finished <= 3 && game.trackIndex === game.unlocked &&
        game.unlocked < TRACKS.length - 1) {
      game.unlocked += 1;
      game.justUnlocked = TRACKS[game.unlocked].name;
      localStorage.setItem('thin-ice-unlocked', String(game.unlocked));
    }
    sound.play('finish');
    for (let i = 0; i < 130; i++) {
      game.confetti.push({
        x: kart.x + (rand() - 0.5) * 520, y: kart.y - 240 - rand() * 160,
        vx: (rand() - 0.5) * 90, vy: 90 + rand() * 150,
        colour: ['#ffcf3f', '#57d8ff', '#ff5a5a', '#7dffcb', '#c77dff'][i % 5],
        size: 5 + rand() * 6, spin: rand() * 9,
      });
    }
    game.state = 'results';
  }
}

function stepRace(dt) {
  game.raceTime += dt;
  const ctxObj = {
    built: game.built, karts: game.karts, player: game.player,
    difficulty: game.difficulty, hazards: game.hazards,
    crates: game.crates, state: game.state, time: game.time,
    positionOf: (k) => game.positionOf(k),
  };
  for (const kart of game.karts) {
    const events = [];
    let input;
    if (kart.finished) {
      input = aiInput(kart, ctxObj, dt);
      input.throttle = true;
    } else if (kart.isPlayer) {
      input = playerInput();
      if (itemQueued && kart.item) {
        useItem(kart, kart.item, ctxObj, events);
        kart.item = null;
      }
    } else {
      input = aiInput(kart, ctxObj, dt);
      if (input.useItemNow && kart.item) {
        useItem(kart, kart.item, ctxObj, events);
        kart.item = null;
      }
    }
    stepKart(kart, input, dt, game.built, events);
    handleEvents(events, kart);
    for (const mark of kart.crackTrail) mark.age += dt;
    kart.crackTrail = kart.crackTrail.filter((m) => m.age < 1.7);
    if (kart.drifting && rand() < 0.75) {
      burst(kart.x - Math.cos(kart.angle) * 22,
        kart.y - Math.sin(kart.angle) * 22,
        kart.driftTier >= 2 ? '#ffe9b0' : '#cfeffb', 2, 130);
    }
    if (!kart.finished && kart.lap > game.built.track.laps) finishKart(kart);
  }
  itemQueued = false;
  collideKarts(game.karts);
  const hazardEvents = [];
  stepHazards(ctxObj, dt, hazardEvents);
  handleEvents(hazardEvents, game.player);
  const crateEvents = [];
  stepCrates(ctxObj, dt, crateEvents, rand, drawItem);
  handleEvents(crateEvents, game.player);

  const player = game.player;
  if (player.surface === 'cut' && !game.shortcutSeen) {
    game.shortcutSeen = true;
    showBanner(`SHORTCUT — ${game.built.track.shortcut.name}!`);
    sound.play('pad');
  }
  // Boss taunts when the lead over the boss changes hands.
  const boss = game.karts.find((k) => k.racer.skill > 1.0);
  if (boss && !boss.finished && !player.finished) {
    const gap = Math.sign(player.progress - boss.progress);
    if (gap !== 0 && game.lastBossGap !== 0 && gap !== game.lastBossGap) {
      const lines = gap > 0 ? BOSS_TAUNTS.passed : BOSS_TAUNTS.pass;
      showBanner(lines[Math.floor(rand() * lines.length)], 2.2);
    }
    if (gap !== 0) game.lastBossGap = gap;
  }
  sound.setSpeed(Math.hypot(player.vx, player.vy), player.drifting, true);
}

function paintWorld() {
  const cam = game.cam;
  ctx.save();
  ctx.translate(VIEW_W / 2 - cam.x, VIEW_H / 2 - cam.y);
  paintLake(ctx, game, cam);
  paintCrates(ctx, game);
  paintHazards(ctx, game);
  const sorted = [...game.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) paintKart(ctx, kart, game, true);
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.8));
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const c of game.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.spin);
    ctx.fillStyle = c.colour;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
  paintSnow(ctx, game, cam);
  ctx.restore();
}

function stepParticles(dt) {
  for (const p of game.particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 260 * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const c of game.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.spin += dt * 6;
  }
}

// Screenshot scenes (?shot=drift|grid|item|finish): the same race,
// staged at the moment each frame must prove — the drift happening,
// the full grid, an item landing, the finish crossed first. They
// are real renders of the game's own code, frozen for the camera.
function placeKart(kart, frac, lateral, headingOffset = 0) {
  const index = Math.floor(frac * SAMPLES);
  const s = sampleAt(game.built, index);
  kart.x = s.x + s.nx * lateral;
  kart.y = s.y + s.ny * lateral;
  kart.angle = Math.atan2(s.ty, s.tx) + headingOffset;
  kart.sample = index;
  kart.progress = (kart.lap - 1) * SAMPLES + index;
  kart.vx = Math.cos(kart.angle) * 380;
  kart.vy = Math.sin(kart.angle) * 380;
  return s;
}

function stageShot(name) {
  game.unlocked = TRACKS.length - 1;
  startRace(0, 1);
  game.state = 'race';
  const [boss, june, noor, player, pell, tove, bram, ilya] = game.karts;
  game.raceTime = 96.4;
  if (name === 'grid') {
    game.state = 'countdown';
    game.countdown = 2.4;
    game.raceTime = 0;
    game.cam.x = player.x + 60;
    game.cam.y = player.y - 40;
  } else if (name === 'drift') {
    // Cover: mid-drift at gold tier, crack trail glowing, rivals
    // ahead and beside, item crates in frame, lap 2 of 3.
    for (const kart of game.karts) kart.lap = 2;
    placeKart(boss, 0.345, -40);
    placeKart(noor, 0.338, 58);
    placeKart(june, 0.330, -72);
    placeKart(player, 0.318, 26, 0.62);
    placeKart(pell, 0.306, -64);
    placeKart(tove, 0.300, 70);
    placeKart(bram, 0.291, -20);
    placeKart(ilya, 0.283, 44);
    player.drifting = true;
    player.driftTier = 2;
    player.driftCharge = 1.55;
    player.boost = 0;
    for (let i = 0; i < 26; i++) {
      const back = i * 13;
      player.crackTrail.push({
        x: player.x - Math.cos(player.angle - 0.5) * back +
          Math.sin(i * 1.3) * 9,
        y: player.y - Math.sin(player.angle - 0.5) * back +
          Math.cos(i * 1.1) * 9,
        tier: i > 16 ? 2 : 1, age: i * 0.035,
      });
    }
    player.item = { id: 'snowball', name: 'Snowball', icon: '❄',
      kind: 'shot', blurb: 'spins the kart it finds, once' };
    burst(player.x - 30, player.y + 16, '#eaf7ff', 26, 240);
    showBanner('DRIFT!', 9);
    game.cam.x = player.x + 60;
    game.cam.y = player.y + 15;
  } else if (name === 'item') {
    // A snowball landing on the boss, the player shielded behind,
    // the shortcut sign at the mouth of the cracked chord.
    for (const kart of game.karts) kart.lap = 2;
    placeKart(boss, 0.308, -58, 0.9);
    boss.spin = 0.9;
    placeKart(noor, 0.318, 66);
    placeKart(player, 0.286, 10);
    placeKart(june, 0.272, -70);
    placeKart(pell, 0.262, 58);
    placeKart(tove, 0.252, -30);
    placeKart(bram, 0.244, 40);
    placeKart(ilya, 0.236, -58);
    player.shield = 9;
    player.boost = 0.9;
    game.hazards.snowballs.push({
      x: boss.x - 46, y: boss.y + 30, vx: 520, vy: -240,
      owner: player, target: boss, life: 2,
    });
    game.hazards.slicks.push({
      x: player.x - 150, y: player.y + 96, owner: player, life: 20, arm: 0,
    });
    burst(boss.x, boss.y, '#ffffff', 34, 360);
    showBanner('SNOWBALL — the boss spins, exactly once', 9);
    game.cam.x = player.x + 150;
    game.cam.y = player.y - 85;
  } else if (name === 'finish') {
    // Crossing first under the gantry on the final lap, confetti
    // falling, the boss a kart-length behind.
    for (const kart of game.karts) kart.lap = 3;
    placeKart(player, 0.013, -18);
    player.boost = 1.1;
    placeKart(boss, 0.996, 54);
    boss.lap = 3;
    boss.progress = 2 * SAMPLES + Math.floor(0.991 * SAMPLES);
    placeKart(noor, 0.982, -66);
    noor.progress = 2 * SAMPLES + Math.floor(0.982 * SAMPLES);
    placeKart(june, 0.972, 30);
    june.progress = 2 * SAMPLES + Math.floor(0.972 * SAMPLES);
    placeKart(pell, 0.962, -40);
    pell.progress = 2 * SAMPLES + Math.floor(0.962 * SAMPLES);
    placeKart(tove, 0.952, 62);
    tove.progress = 2 * SAMPLES + Math.floor(0.952 * SAMPLES);
    placeKart(bram, 0.943, -16);
    bram.progress = 2 * SAMPLES + Math.floor(0.943 * SAMPLES);
    placeKart(ilya, 0.934, 44);
    ilya.progress = 2 * SAMPLES + Math.floor(0.934 * SAMPLES);
    player.progress = 3 * SAMPLES + Math.floor(0.004 * SAMPLES);
    game.raceTime = 187.2;
    player.bestLap = 58.6;
    for (let i = 0; i < 110; i++) {
      game.confetti.push({
        x: player.x + (rand() - 0.5) * 760,
        y: player.y - 300 + rand() * 340,
        vx: (rand() - 0.5) * 60, vy: 80 + rand() * 120,
        colour: ['#ffcf3f', '#57d8ff', '#ff5a5a', '#7dffcb', '#c77dff'][i % 5],
        size: 5 + rand() * 6, spin: rand() * 9,
      });
    }
    showBanner('FIRST — across the line!', 9);
    game.cam.x = player.x + 90;
    game.cam.y = player.y;
  }
  game.bannerTime = 9;
}

let lastStamp = performance.now();
let lastCount = 4;
function frame(stamp) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  game.time += dt;
  game.buttons = [];
  if (game.bannerTime > 0 && !shotMode) game.bannerTime -= dt;

  if (game.state === 'menu') {
    game.buttons = paintMenu(ctx, game);
    sound.setSpeed(0, false, false);
    return;
  }
  if (game.state === 'countdown') {
    if (!shotMode) {
      game.countdown -= dt;
      const n = Math.ceil(game.countdown);
      if (n !== lastCount && n >= 0) {
        lastCount = n;
        sound.play(n === 0 ? 'go' : 'count');
      }
      if (game.countdown <= -0.7) {
        game.state = 'race';
        for (const kart of game.karts) kart.lapStart = 0;
        showBanner('GO — drift the first bend!');
      }
    }
  } else if (game.state === 'race' && !shotMode) {
    // Two physics substeps keep fast karts honest in tight bends.
    stepRace(dt / 2);
    if (game.state === 'race') stepRace(dt / 2);
  } else if (game.state === 'results' && !shotMode) {
    const ctxObj = {
      built: game.built, karts: game.karts, player: game.player,
      difficulty: game.difficulty, hazards: game.hazards,
      crates: game.crates, state: game.state, time: game.time,
      positionOf: (k) => game.positionOf(k),
    };
    for (const kart of game.karts) {
      if (kart.isPlayer) continue;
      const events = [];
      stepKart(kart, aiInput(kart, ctxObj, dt), dt, game.built, events);
      if (!kart.finished && kart.lap > game.built.track.laps) finishKart(kart);
    }
    sound.setSpeed(0, false, false);
  }
  stepParticles(shotMode ? 0 : dt);

  if (!shotMode && game.player) {
    const lead = 0.34;
    const tx = game.player.x + game.player.vx * lead;
    const ty = game.player.y + game.player.vy * lead;
    game.cam.x += (tx - game.cam.x) * Math.min(1, dt * 4.2);
    game.cam.y += (ty - game.cam.y) * Math.min(1, dt * 4.2);
    game.cam.x = Math.max(560, Math.min(2040, game.cam.x));
    game.cam.y = Math.max(330, Math.min(1470, game.cam.y));
  }

  paintWorld();
  paintHud(ctx, game);
  if (game.state === 'countdown') paintCountdown(ctx, game);
  if (game.state === 'paused') paintPause(ctx);
  if (game.state === 'results') game.buttons = paintResults(ctx, game);
}

if (shotMode) stageShot(shotMode);
else startRace(0, 1), game.state = 'menu';
canvas.focus();
requestAnimationFrame(frame);

// A tiny handle for headless smoke tests: counts and state, no
// gameplay back doors.
window.__thinIce = {
  game, TRACKS, RACERS, DIFFICULTIES,
  counts: {
    tracks: TRACKS.length, racers: RACERS.length,
    bosses: TRACKS.length, difficulties: DIFFICULTIES.length,
    laps: TRACKS.map((t) => t.laps),
    shortcuts: TRACKS.filter((t) => t.shortcut).length,
  },
  startRace,
};
