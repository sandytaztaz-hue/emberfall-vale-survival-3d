# emberfall-vale-survival-3d

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/sandytaztaz-hue/emberfall-vale-survival-3d/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/sandytaztaz-hue/emberfall-vale-survival-3d/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Emberfall Vale drops Arka, a young forager, into a pine valley where he must survive five nights against three named wolves — Greymaw the alpha, Ash the swift and Bramble the brute. Days are for chopping pines, picking berries and mining stone; at dusk he raises a campfire, a lean-to shelter, a spike wall and a palisade; at night he holds the firelight with torch and axe while named events — Storm Front, Blood Moon, Aurora Night — change what is safe. Between nights, Old Fen the wandering trader sells six upgrades for pelts and points. The game tracks health, hunger and warmth across a full day/night cycle, with 12 craftables, an 8-slot inventory, cooking, a shop, 3 save slots and a per-night score graph, all painted in shaded 3D canvas art with WebAudio sound and no network requests.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser and press Enter to start a new game. No build step, no network requests: every file the game loads lives under `game/`.

## How to play

- WASD / arrows — move Arka
- Click — chop trees, mine stone, fight wolves
- E — gather berries, mushrooms, herbs, flint (or fish at the river)
- F — build a campfire (5 wood, 3 stone), then feed it with wood
- B — crafting menu (12 craftables) · Q — eat · 1–8 — pick an inventory slot
- P — pause · M — mute · S — save (from pause or results)

## Screenshots

The four screenshots in `screenshots/` are real renders of this game's own code, staged deterministically with `?shot=night|day|dusk|dawn` and captured in headless Chromium at 1280×720.

---

<sub>Entered on [make.fun](https://make.fun/?ref=6sv3wnda&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
