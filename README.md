# When the Mountain Calls — An ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/iskananik92-hub/mountain-calls-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/iskananik92-hub/mountain-calls-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop browser roguelike drawn in ASCII. One adventurer (`@`), a seeded
mountain pass of nine connected regions, one quest per seed — recover the relic, break
the curse, or drive out the beast — and a true clue that names where the quest really is.

## How it plays

- **Keyboard turns**: arrows/WASD to move, X to act, 1–6 to choose in an encounter.
- **Gear gates danger**: rope for the bridge, ice-axe for the ice, lantern for the dark
  cave and the curse, torch for the wolves, rations to lure a creature onto a hazard.
- **Real choices in ordinary encounters**: fight, flee, use gear, lure, or use the
  terrain — each with its honest outcome printed before you pick, and each changing
  how the encounter ends.
- **The pass changes on the way back**: the rope bridge collapses, rockfall litters
  the scree, the storm doubles, new creatures move in. Walk back to the Trailhead
  to finish the run; death ends it, with its cause, turns and regions visited.

All ASCII is drawn in code — no external art assets, no itch.io art used. An original
roguelike, not a fork or port of any existing one.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

`?seed=1` picks a seed; `?shot=start|play|return|end&seed=1` stages the four
screenshot scenes. The game runs offline in desktop Chrome with no network requests.

## Layout

- `game/src/config.js` — tuning, names, colours
- `game/src/random.js` — the seeded RNG
- `game/src/world.js` — the nine-region pass, its generation and its changed return
- `game/src/quest.js` — the seed's one quest and its true clue
- `game/src/encounters.js` — ordinary encounters and their real choices
- `game/src/engine.js` — turns, hazards, gear, death and victory (no DOM)
- `game/src/render.js` — the screen: map, HUD, panel, overlays
- `game/src/input.js` — the key map
- `game/src/shots.js` — the staged screenshot scenes, played by the real rules
- `game/src/main.js` — boot
