# Working on the game

| Folder | What it holds |
| --- | --- |
| [`movement`](movement) | How Pim moves. `FEEL` in [`player.ts`](movement/player.ts) has every number that shapes it. |
| [`world`](world) | The city and its solid parts |
| [`places`](places/README.md) | The places in the city, and how to build one |
| [`body`](body) | Pim and Pom |
| [`look`](look) | The picture. Each weather in [`weather.ts`](look/weather.ts) sets its own sky, light and air, and [`surfaces.ts`](look/surfaces.ts) says what everything is made of. |
| [`sound`](sound) | The sound. Read [the sound guide](../concepts/sound.md) first. |
| [`capture`](capture) | Films and pictures of the game, played by a bot |

## Start where you work

`bun run play` prints the address. H shows and hides the keys, and `/work` shows [the open work](../concepts/open-work.md) as a page.

- `?place=harbor` starts in a place, with its own light. `?place=x,y,z` starts at a spot, with yaw and pitch in radians after it if wanted.
- `?weather=dusk` keeps one weather.
- `?tour=wash-steps` plays a run from `TOURS` in [`tours`](capture/tours/index.ts), and the pause view lists them all. Move to take over.

`bun run capture` films the bot. [`capture.ts`](capture/capture.ts) lists the options. It needs `ffmpeg` and Playwright's Chromium (`bunx playwright-core install chromium`).

## Generated files

- **Models:** Blender builds `models/*.glb` from the Python scripts there. Rebuild all with `bun run models`, or name the ones you want.
- **Textures:** `bun run textures` fetches and packs them. [`pack.py`](../textures/pack.py) names their sources.
- **`models/visibility.bin`:** the scenery hidden from each spot Pim can stand on. [When to time and bake](../concepts/performance.md#when-to-time-and-bake) says who bakes it again.
- **`models/impostors.bin`:** pictures that stand in for the hill trees far away. After a change to one of those trees, run `bun run impostors`.

## Reports

Pause with P, circle what is wrong, press R, type a line and press Enter. Shift+Enter keeps it for a batch, which goes with the next report or with B.

`bun run play` saves reports in `reports/` of the main checkout. If `.env.local` there sets `REPORT_WEBHOOK`, a secret address, it also tells the lead. The public page downloads the report instead. [How agents work](../concepts/agent-work.md#reading-a-report) says what a report holds.
