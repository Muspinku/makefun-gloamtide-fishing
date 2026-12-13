# GLOAMTIDE

**Fish the hour the harbor forgets.** A dusk-to-midnight fishing game about
reading the tide clock, trusting your lantern, and knowing exactly when to
let go of the reel. **24 species × 4 tide zones**, 18 tackle upgrades, a
tide-clock almanac, and a ledger that prices every dusk.

[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Muspinku/makefun-gloamtide-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Muspinku/makefun-gloamtide-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

## How to play

You fish one night at a time, from **18:00 to midnight** — twelve casts per
night. Every cast advances the clock half an hour, and every two hours the
tide shifts which of the four zones is *active*: the Lantern Shallows, the
Tideglass Channel, the Violet Deepwater, and the Midnight Trench. Fish bite
best in the active zone, and different species keep different hours — some
only rise at dusk, others only after the harbor lights go out.

Hold to charge your cast, release to throw. When the bobber dips and the
**!** flashes, strike fast. Then the fight begins: hold to reel the fish in,
but watch the tension gauge. When the fish surges, let go — reel through a
surge and the line snaps, taking the fish *and* your bait with it. Leave the
line slack too long and the fish shakes the hook free instead.

At midnight the ledger closes: every catch is priced, your day value is
tallied, and you spend coins on better rods, stronger line, brighter lures,
and a lantern that calls rarer things up from the dark. Fill the almanac —
all **24 species** — one dusk at a time.

## Controls

| Input | Action |
| --- | --- |
| Hold Space / mouse | Charge cast power, release to throw |
| Space / click on **!** | Hook the fish |
| Hold Space / mouse | Reel in (release during a surge!) |
| ← / → | Shift your spot along the pier |
| 1–4 | Aim at a tide zone |
| L | Open the ledger & almanac |
| S | Open the tackle shop |
| H | Help |
| M | Mute / unmute |
| R | Restart the night |
| Enter | Continue / start |

## Content

- **24 original species**, six per zone, each drawn procedurally from its
  own body plan — body ratio, tail style, dorsal fin, pattern, and hue —
  scaled by its actual weight, with bioluminescent markings after dark.
- **4 tide zones** whose activity rotates with the tide clock.
- **18 tackle upgrades** across rods, line, lures, and lanterns.
- A priced **ledger** of every catch and an **almanac** tracking discovery.
- Procedural WebAudio: cast whoosh, plop, bite blip, reel clicks, splashes,
  catch chimes, the snap of a broken line, and quiet harbor water.
- Fully offline, zero network requests, no storage — progress lives in
  memory for the session.

## Project layout

```
game/
  index.html        shell: canvas + HUD overlay
  styles.css        HUD, panels, gauges
  src/
    config.js       tuning constants, zones, palette
    random.js       seeded RNG (mulberry32), weighted picks
    species.js      24 species + 18 upgrades (pure data/logic)
    physics.js      cast, bite, and tension model (pure)
    audio.js        procedural WebAudio
    renderer.js     canvas scene: sky, harbor, water, fish, line
    ui.js           HUD, catch card, ledger/shop panels
    shots.js        deterministic staged scenes for screenshots
    main.js         game state machine and input
main.ts             packager: copies game + screenshots, writes dossier
serve.ts            local static server (Node stdlib)
test-headless.mjs   pure-logic tests for species/physics/random
shots.json          screenshot scene list
```

## Run

```
node serve.ts
```

Then open http://localhost:8080 (use `--port N` to change the port).
Deterministic scenes for screenshots: `?shot=cover|cast|catch|ledger`,
and `?seed=N` fixes the random seed.

## Test

```
node test-headless.mjs
```

Asserts the catalog shape (24 species, 4 zones, 18 upgrades), the tension
model (reel, surge, slack, snap, escape), deterministic RNG, and fish
valuation. The tested modules never touch the DOM.
