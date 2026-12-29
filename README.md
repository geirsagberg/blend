# Blend

A first-person parkour game about Pim, a puppeteer, and Pom, the grappling hook with a face on the cuff of Pim’s glove.

![Pim and Pom trade grins on the outside of a commuter train](concepts/train.webp)

## Play

[Play Blend](https://geirsagberg.github.io/blend/) with a keyboard and mouse. Click to start.

To play locally, run `bun install`, then `bun run play` and open the address it prints.

Run `bun run spike` for the separate [WebGPU landing](spikes/landing/README.md). Click to fly, look with the mouse and move with WASD. Q and E move down and up. Hold Shift for speed. Esc releases the mouse.

| | |
| --- | --- |
| Mouse | Look. − and + set how far it turns. I switches raw input, which skips the system's mouse speed and acceleration. |
| W A S D | Run. On a ladder, W climbs up and S climbs down. |
| Space | Jump, or vault and climb what is in reach. In the air Pim grabs ledges on their own. On the line, it reels in. |
| Hold a mouse button | Pom catches whatever gives a good arc: beams, girders, pipes, cranes and the railway. A worn golden rail shows where. Let go to fly. On the orchard line Pom runs along the cable, the way you look. Hold W for full speed and S to slow down. |
| 1–9 | Keep one weather, in the order of `WEATHERS` in [`weather.ts`](game/look/weather.ts) |
| 0 | Let the weather change along the route |
| P | Pause. The mouse draws on the picture, C clears the drawing, S saves a screenshot, R [reports to an agent](#reports) and Q opens [the quality table](#quality) in a tab of its own, while `bun run play` runs. |
| L | Set how sharp the picture is: at most 720, 900, 1080 or 1440 lines. More lines take longer to draw. |
| H | Show or hide the help on screen |
| F | Show or hide [what a frame costs](#frame-costs) |

Face a ladder and jump towards it to grab it. Space jumps off, or hold S and press Space to drop.

The route starts on the First Deck, high above the steam. Run down the lane and through the mirror court to the stage. Leap off, swing down through it, land on the train below and ride back up. The orchard line, on green pylons to the left of the stage, is the fast way to the quay and home again. West of the orchards, fog combs and dancing lids lead down to the harbor through open air, and lamps on steam bags lead on along the channel to the weir. They all give under Pim and spring back.

- [`game/movement`](game/movement) holds the movement. `FEEL` in [`player.ts`](game/movement/player.ts) has every number that shapes it, and a bot plays the route for tests and captures. Check it with `bun test`.
- [`game/world`](game/world) holds the route and the city, [`game/body`](game/body) Pim and Pom, [`game/look`](game/look) the picture and [`game/sound`](game/sound) the sound.
- [`models`](models) holds the models as `.glb` files. They are built in Blender by [`build.py`](models/build.py), so edit the scripts rather than the files. Rebuild all with `bun run models`, or name the ones you want.
- `models/visibility.bin` lists the scenery that is hidden from each spot Pim can stand on, so the game can skip it. When any building, prop, plant or hill differs from what the lists were made from, the game warns in the console and draws everything until the next bake. That bake looks again only from where a change can be seen. Don't bake as part of other work; [When to time and bake](concepts/performance.md#when-to-time-and-bake) says who does it and when.
- `bun run capture` films the bot. [`capture.ts`](game/capture/capture.ts) lists the options. It needs `ffmpeg` and Playwright's Chromium (`bunx playwright-core install chromium`).

### Reports

T slows the game to a half and then a quarter, to catch what is over in a blink. Pause with P, circle what is wrong, press R and type a line. Enter sends the report. Shift+Enter puts it in a batch, which goes out with the next report that is sent, or with B. `bun run play` keeps the report in the main checkout's `reports/`, also when it runs from a worktree, and prints its folder. If the main checkout's `.env.local` sets `REPORT_WEBHOOK`, it also posts the folder's name there, to wake an agent. The game says “Sent” once an agent has been told, and “Saved” otherwise. Agents move the reports they pick up to `reports/seen/`, and only the first report to wait is posted. The address is a secret. The public page downloads the same files instead.

- `picture.png` is the picture with the drawing on it.
- `report.json` says where Pim is, and which material, solid box and models are behind each stroke. `again` is the command that takes the picture again. `code` names the branch and commit the game ran, so a report from a worktree is replayed on its own code.
- `pace` in `report.json` lists the slowest pictures of the last thirty seconds, with where Pim stood, and `cost` is a [profile](#frame-costs) of the paused picture on the player’s own machine.
- `replay.json` holds the last thirty seconds of input. `bun run replay reports/<report>` plays them again step for step, and `replay` in [`replay.ts`](game/replay.ts) does the same in a test.

Read a report in layers, and stop when you know enough. The lead puts the first layer in the brief.

1. `picture.png`, and the core of the report: `jq -c '{note,place,again,weather,at:.ahead.point,models:[.ahead.models[].model]}' report.json`
2. `drawn`, when it is unclear what the player circled.
3. `player`, for faults in movement and collision.
4. `pace` and `cost`, when something is slow.
5. The replay, when the fault depends on what the player did just before. Play it with `bun run replay` instead of reading the file.

### Frame costs

`bun run capture --profile` measures a spot, every view of a place, or a list from `--views`, and `--slowest` finds the spots worth measuring.

- `saves` is how much faster a frame gets without a pass. The passes overlap on the graphics card, so together they save more than a whole frame. Without `world` there are no shadows either.
- `live` runs the game at the spot, including movement, animation and uploads. The other timings redraw a frozen frame.
- `tiny` reduces each screen dimension by 20. Geometry and shadows still cost time.
- At that size, `one triangle` caps each draw at one triangle. `shared material` also replaces the world materials with one plain material. `single pass` then draws the world once, including foliage once. These comparisons include changes in sorting and shader work.
- `plain materials` draws that single world pass at full size with all its geometry. The processor and graphics card work in parallel, so the differences do not add up.
- `script` is the time of the processor. `game` is movement, animation and everything else before the drawing starts.
- Shadows are made in every other frame, and their numbers are averages.
- Below the passes stand the models with the most triangles in view. Those named `all` are merged by surface.

F shows the passes while playing, and how many pictures came late. What the graphics card needs is only in a profile, since it slows its clock when it has time to spare.

#### M3 Max MacBook

At `9d7bc7d`, Chromium with Metal averaged **8.1 ms per frame** at 1600×900 across three runs of the route. Each run sampled 11 points. The slowest 20-frame sample averaged 11.1 ms. A separate scan of 1,884 stationary views found a high of 9.9 ms using the best of three 24-frame averages for each finalist. Both tests can miss individual stutters.

One run at 800×450 averaged 7.5 ms, within the 7.4–8.6 ms range at 1600×900. Cutting the pixel count by 75% gave no clear win. Profile draw calls before lowering resolution.

The 16 ms target applies to this MacBook. At `63f1520` the slowest of 2,556 views took 17.4 ms. The Mac mini's times don't follow from the MacBook's, as [the performance guide](concepts/performance.md#the-macbook-and-the-mac-mini) shows.

## Quality

[The quality table](concepts/quality.md) lists the worst flaw of everything in the city. Prioritized rows come first. While `bun run play` runs, `/quality/` shows it with pictures, and takes Geir’s comments, numbers and marks. `bun run quality` takes the pictures again, or only those of the rows it is given.

## Look and sound

One sky, one light and one set of materials cover the whole city. Sun and gardens above, brick, rain and lit windows below. The steam between them is weather: it drifts in banks, dims the light on the way down and thins where Pim is about to fall.

![Pim leaps from the gardens above the steam towards the lit streets below](concepts/prototype-between.webp)

![A wet market lane between brick workshops, with a train crossing overhead](concepts/prototype-below.webp)

![The orchard line carries Pim over the roof of the fruit house to the harbor, with the weir behind](concepts/prototype-line.webp)

![Fruit crates on a cable outside the packing house, under solar fans](concepts/prototype-orchards.webp)

![Broken galleries hang between the blades of a giant fan, above a rough sea](concepts/prototype-fan-works.webp)

**The weather follows the route.** It is afternoon on the First Deck, a storm rolls in for the leap, and the train climbs out of the steam into dusk. Some places have a light of their own. Add `?place=harbor` to the address to start in one; `market-street`, `baths`, `hillside-homes`, `weir`, `station`, `fan-works`, `orchards`, `wash-steps` and `first-deck` work too. The next lap comes back up to an afternoon.

All of them share the same city and materials. Each weather sets its own sky, light and air as plain values in [`weather.ts`](game/look/weather.ts), and [`surfaces.ts`](game/look/surfaces.ts) says what everything is made of. Materials that belong to one place are in its folder under [`game/places`](game/places/README.md).

- Keys 1–9 keep one weather, also in a pause, and 0 lets it change again. `?weather=dusk` in the address keeps one from the start.
- `bun run capture --compare lane,leap,street,train --out folder` renders every weather from the same spots.

![The same swing in all nine weathers](concepts/prototype-weathers.webp)

**Movement plays the music.** Every step, catch and landing is a note. An eighth note lasts one stride at a sprint, so the feet fall on the beat. In flight a voice rises and falls with Pim. One song plays through both cities. On the way down its bells turn into warm keys, and the same notes land on a darker bass. M turns the music off, and leaves plain footsteps and the sounds of the city.

Pim’s hands come from [Blender Studio’s Human Base Meshes 1.4.1](https://download.blender.org/demo/asset-bundles/human-base-meshes/) under CC0.

The sea at the shore is a recording of [Waves On The Beach](https://freesound.org/s/470647/) at Gylly Beach, Falmouth, by ralph.whitehead under CC0.

The materials and skies come from [Poly Haven](https://polyhaven.com) under CC0. [`pack.py`](textures/pack.py) fetches and packs them, with `bun run textures`, and also draws the crackled and crazed glazes, the wet canvas and the faces of the gauges. The posters, numbers and stains on `textures/marks.avif` were painted by Astra.

## Direction

The [art bible](concepts/art-bible.md) says how Blend should look and which paintings to follow. Read it before making art, models or shaders. The [map](https://geirsagberg.github.io/blend/map/) shows the city from above, and each place opens its paintings.

[The ideas behind Blend](concepts/ideas.md) tells about the swing, Saltcourt and the first paintings.
