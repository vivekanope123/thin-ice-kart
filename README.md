# thin-ice-kart

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/vivekanope123/thin-ice-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/vivekanope123/thin-ice-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Thin Ice**

Drift, and the lake cracks under you. Let go, and it throws you
forward. That is the whole game in one verb: hold Shift through a
bend and your kart slides sideways while the ice splits beneath
its runners — cyan first, then gold, then white. Release at white
and the crack spends itself as the biggest boost on the lake.
Brake late, slide the corner, leave on fire.

## The race

Eight karts on a grid on a frozen lake at dusk: you in yellow,
six lake regulars in colours you can tell apart at a glance, and
the boss who owns the track, on pole, wearing the crown stripe.
Three laps, a lap counter and position plate you can read from
across the room, a minimap with all eight karts, and a chequered
finish under a gantry to cross first.

Item crates stand three across the ice. Drive through one and a
roulette spins while you keep racing; the draw is weighted by
position, so leaders get defence and the back of the field gets
comebacks. Six items: Ember Boost, a homing Snowball that spins
its victim exactly once, an Ice Slick to drop behind you, a
Lantern Ward that eats one hit, a Whiteout that slows everyone
ahead, and a Ferry Hook that tows you to the kart in front and
slings you past.

Every track hides a shortcut — a cracked chord across the bend,
signed at its mouth, narrower and ringed with deep snow. Miss the
line and the snow drags you to a crawl; hold it and you steal a
whole corner. Ember pads on the racing line give a straight
shove to whoever threads them.

## The cup

Four tracks, each with its own boss: Lantern Bend (Maren), Pine
Serpent (Oskar), Aurora Causeway (Siv) and The Thaw (the
Ferryman). Finish in the top three to unlock the next lake, bank
cup points across all four, and chase your best times. Three
difficulties — Calm Water, Brisk and Thin Ice — change how fast
the field drives and how eagerly it spends items. The boss
taunts you when the lead changes hands.

**4 tracks, 8 racers, 4 boss racers, 6 items, 3 difficulties,
3 laps, 4 shortcuts, 3 drift-boost tiers.**

## Controls

- WASD or arrow keys — drive
- Shift (hold, with steering) — drift; release to boost
- E or mouse click — use item
- R — back on the ice · P — pause · M — mute
- Mouse — pick track and difficulty on the cup map

## Running it

Static files, no build step, no network: serve `game/` with any
static server, or `node serve.ts` and open the printed address.
`node main.ts` writes the make.fun dossier to `/output` (or
`MAKEFUN_OUTPUT_DIR`). All art and sound are generated in code —
canvas painting and WebAudio synthesis, no asset files.

## Layout

- `game/src/tracks-and-racers.js` — tracks, racers, items, counts
- `game/src/kart-physics.js` — centreline geometry, drift, laps
- `game/src/items-and-hazards.js` — crates, snowballs, slicks, hook
- `game/src/ai-racers.js` — racing lines, braking, boss taunts
- `game/src/track-painter.js` — lake, circuit, karts, snow
- `game/src/hud-and-menus.js` — HUD, cup map, results
- `game/src/engine-sound.js` — synthesised runner hiss and effects
- `game/src/main-loop.js` — race state, input, camera, screenshots
