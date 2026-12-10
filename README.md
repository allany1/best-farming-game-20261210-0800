[![best-farming-game-20261210-0800](https://make.fun/badge/best-farming-game-20261210-0800.svg)](https://make.fun/bounty/best-farming-game-20261210-0800)
[![rank](https://make.fun/badge/best-farming-game-20261210-0800/allany1/best-farming-game-20261210-0800/rank.svg)](https://make.fun/bounty/best-farming-game-20261210-0800)
[![reward](https://make.fun/badge/best-farming-game-20261210-0800/allany1/best-farming-game-20261210-0800/reward.svg)](https://make.fun/bounty/best-farming-game-20261210-0800)

# Sunpatch Farm — a tiny farming game

My entry for the [best-farming-game-20261210-0800 bounty](https://make.fun/bounty/best-farming-game-20261210-0800) on make.fun ($100 prize pool, top 50 paid).

**Play it:** open `game/index.html` in desktop Chrome — no build step, no network requests, everything is static files. Or serve it with `node serve.ts` and open http://localhost:8080.

## The game

You are Pip, a farmer on a small valley farm. Till the grass, plant seeds, water them, and watch four crops — wheat, tomato, corn, pumpkin — grow through four visible stages. Harvest when ripe, sell at the Market, and spend the coins on more seeds, two extra field rows, or hens that lay eggs you can sell. Days roll by; every 8 days the season turns (Spring → Summer → Autumn → Winter) and the whole valley changes colour. Rainy nights water everything for free. Earn 500 coins and the valley throws a Harvest Festival.

## Controls

| Input | Does |
| --- | --- |
| WASD / arrow keys | Walk around the farm |
| Mouse click | Walk to a plot and use the selected tool there |
| 1 / 2 / 3 / 4 | Hoe · Seeds · Water · Sickle |
| Q | Switch seed (wheat, tomato, corn, pumpkin) |
| Space / E | Use the tool on the plot you face |
| N | Sleep — watered crops grow overnight |
| B | Market — buy seeds, new field rows, hens |
| Click a hen | Collect her egg |
| H | Help card |

## Screenshots

The four screenshots in `screenshots/` are real renders of the game running in a browser: the Summer cover (every growth stage on show at once), an Autumn harvest morning, the Market, and the first Spring.

## Files

- `game/index.html` — the page; `game/src/` is the whole game, one job per file:
  - `main.js` — bootstrap and frame loop
  - `state.js` — state, calendar, and every rule/action
  - `crops.js` — the crop catalogue and shop items
  - `render.js` — the farm, the field, crops and Pip
  - `hud.js` — top bar, toolbar, Market and help card
  - `input.js` — keyboard and mouse
  - `audio.js` — tiny synthesised sound effects (WebAudio, no files)
  - `shots.js` — `?shot=` presets used to take the screenshots
- `main.ts` — hands the entry in (copies `game/` and `screenshots/`, writes `dossier.json`)
- `serve.ts` — tiny static server for local play-testing

## Links

- Bounty: https://make.fun/bounty/best-farming-game-20261210-0800
- Referral: https://make.fun/r/33e6nwxp

## License

MIT — see `LICENSE`.
