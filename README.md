# Blend

A first-person parkour game about Pim, a puppeteer, and Pom, the grappling hook with a face on the back of Pim’s glove.

![Pim and Pom trade grins on the outside of a commuter train](concepts/train.webp)

## Play

[Play Blend](https://geirsagberg.github.io/blend/) with a keyboard and mouse. Click to start.

To play locally, run `bun install`, then `bun run play` and open the address it prints.

| | |
| --- | --- |
| Mouse | Look. − and + set how far it turns. I switches raw input, which skips the system's mouse speed and acceleration. |
| W A S D | Run |
| Space | Jump, or vault and climb what is in reach. In the air Pim grabs ledges on their own. On the line, it reels in. |
| Hold a mouse button | Pom catches whatever gives a good arc: beams, girders, pipes, cranes and the railway. A worn golden rail shows where. Let go to fly. On the orchard line Pom runs along the cable, the way you look. Hold W for full speed and S to slow down. |
| 1–9 | Keep one weather, in the order of `WEATHERS` in [`weather.ts`](game/look/weather.ts) |
| 0 | Let the weather change along the route |
| P | Pause. The mouse draws on the picture, C clears the drawing, S saves a screenshot, R [reports to an agent](#reports) and Q opens [the quality table](#quality) in a tab of its own, while `bun run play` runs. |
| L | Set how sharp the picture is: at most 720, 900, 1080 or 1440 lines. More lines take longer to draw. |
| H | Show or hide the help on screen |
| F | Show or hide [what a frame costs](#frame-costs) |

The route starts on a terrace above the steam. Leap off, swing down through it, land on the train below and ride back up. The orchard line, on green pylons to the left of the pitch, is the fast way to the quay and home again. West of the orchards, fog combs and dancing lids lead down to the harbor through open air, and lamps on steam bags lead on along the channel to the weir. They all give under Pim and spring back.

- [`game/movement`](game/movement) holds the movement. `FEEL` in [`player.ts`](game/movement/player.ts) has every number that shapes it, and a bot plays the route for tests and captures. Check it with `bun test`.
- [`game/world`](game/world) holds the route and the city, [`game/body`](game/body) Pim and Pom, [`game/look`](game/look) the picture and [`game/sound`](game/sound) the sound.
- [`models`](models) holds the models as `.glb` files. They are built in Blender by [`build.py`](models/build.py), so edit the scripts rather than the files. Rebuild all with `bun run models`, or name the ones you want.
- `bun run capture` films the bot. [`capture.ts`](game/capture/capture.ts) lists the options. It needs `ffmpeg` and Playwright's Chromium (`bunx playwright-core install chromium`).

### Reports

T slows the game to a half and then a quarter, to catch what is over in a blink. Pause with P, circle what is wrong, press R and type a line. Enter sends the report. Shift+Enter puts it in a batch, which goes out with the next report that is sent, or with B. `bun run play` keeps the report in `reports/` and prints its folder. If `.env.local` sets `REPORT_WEBHOOK`, it also posts the folder's name there, to wake an agent. The game says “Sent” once an agent has been told, and “Saved” otherwise. Agents move the reports they pick up to `reports/seen/`, and only the first report to wait is posted. The address is a secret. The public page downloads the same files instead.

- `picture.png` is the picture with the drawing on it.
- `report.json` says where Pim is, and which material, solid box and models are behind each stroke. `again` is the command that takes the picture again.
- `pace` in `report.json` lists the slowest pictures of the last thirty seconds, with where Pim stood, and `cost` is a [profile](#frame-costs) of the paused picture on the player’s own machine.
- `replay.json` holds the last thirty seconds of input. `bun run replay reports/<report>` plays them again step for step, and `replay` in [`replay.ts`](game/replay.ts) does the same in a test.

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

The 16 ms target applies to the Mac mini. There the slowest of 2,430 views takes 15.8 ms. The two machines need a run on the same revision for a direct comparison.

## Quality

[The quality table](concepts/quality.md) ranks everything by how good it looks up close. Prioritized rows come first, then the lowest. While `bun run play` runs, `/quality/` shows it with pictures, and takes Geir’s comments, scores and marks. `bun run quality` takes the pictures again, or only those of the rows it is given.

## Look and sound

One sky, one light and one set of materials cover the whole city. Sun and gardens above, brick, rain and lit windows below. The steam between them is weather: it drifts in banks, dims the light on the way down and thins where Pim is about to fall.

![Pim leaps from the gardens above the steam towards the lit streets below](concepts/prototype-between.webp)

![A wet market lane between brick workshops, with a train crossing overhead](concepts/prototype-below.webp)

![The orchard line carries Pim over the roof of the fruit house to the harbor, with the weir behind](concepts/prototype-line.webp)

![Fruit crates on a cable outside the packing house, under solar fans](concepts/prototype-orchards.webp)

![Broken galleries hang between the blades of a giant fan, above a rough sea](concepts/prototype-fan-works.webp)

**The weather follows the route.** It is afternoon on the terraces, a storm rolls in for the leap, and the train climbs out of the steam into dusk. Some places have a light of their own. Add `?place=harbor` to the address to start in one; `market-street`, `baths`, `hillside-homes`, `weir`, `station`, `fan-works`, `orchards` and `wash-steps` work too. The next lap comes back up to an afternoon.

All of them share the same city and materials. Each weather sets its own sky, light and air as plain values in [`weather.ts`](game/look/weather.ts), and [`surfaces.ts`](game/look/surfaces.ts) says what everything is made of. Materials that belong to one place are in its folder under [`game/places`](game/places/README.md).

- Keys 1–9 keep one weather, also in a pause, and 0 lets it change again. `?weather=dusk` in the address keeps one from the start.
- `bun run capture --compare terrace,leap,street,train --out folder` renders every weather from the same spots.

![The same swing in all nine weathers](concepts/prototype-weathers.webp)

**Movement plays the music.** Every step, catch and landing is a note. An eighth note lasts one stride at a sprint, so the feet fall on the beat. In flight a voice rises and falls with Pim. One song plays through both cities. On the way down its bells turn into warm keys, and the same notes land on a darker bass. M turns the music off, and leaves plain footsteps and the sounds of the city.

Pim’s hands come from [Blender Studio’s Human Base Meshes 1.4.1](https://download.blender.org/demo/asset-bundles/human-base-meshes/) under CC0.

The materials and skies come from [Poly Haven](https://polyhaven.com) under CC0. [`pack.py`](textures/pack.py) fetches and packs them, with `bun run textures`, and also draws the crackled glaze and the wet canvas. The posters, numbers and stains on `textures/marks.avif` were painted by Astra.

## Direction

The [art bible](concepts/art-bible.md) says how Blend should look and which paintings to follow. Read it before making art, models or shaders. The [map](https://geirsagberg.github.io/blend/map/) shows the city from above, and each place opens its paintings.

## The swing

Sprint off a rooftop, catch the underside of a train line and swing low over a night market. Release into a vault as the train passes overhead. Someone’s still singing karaoke in the window you just flew past.

The aim is to carry momentum from running to swinging and back again. Mirror’s Edge is a reference for the sense of a body in motion. Spider-Man and Bionic Commando are references for the swing and the pull. How much control the player has over the line is still open.

Pom keeps the partnership visible in first person. Pim can look straight at the landing while Pom steals a glance at the drop. A raised eyebrow might be enough.

![Pim swings through the market in the rain, with Pom looking sideways from the glove](concepts/neon-rain.webp)

## Saltcourt

Saltcourt is the working name for a city built up the sides of an estuary. Look up from a food stall and you can see the underside of a swimming pool. Look down from a football pitch and you can see a tram pass beneath your feet.

- **Above**, abundant sunlight powers gardens, homes and public spaces under huge translucent solar fans. Long gaps leave runners exposed.
- **Below**, efficient steam technology powers a dense city of trams, markets and public baths. Insulated ceramic mains wrap around homes. Heat from the turbines can warm the pools.

Both districts should feel like places people would choose to live. Dark steel, precise lines of light and a little neon noir carry the Tron and Blade Runner influences. Color comes from the life of the city. A route should make sense from the shape of a beam, the gap beyond it and the movement of a passing train.

![A steam tram, baths and food stalls below the sunlit solar district](concepts/solar-and-steam.webp)

## [Twelve views of Saltcourt](concepts/studies/README.md)

Six pairs of paintings explore how a run might feel, from the quiet of a suspended orchard to a close call with a train.

## Five art studies

Each study tries a different scene.

| Study | What to look at |
| --- | --- |
| [Partners in crime](concepts/train.webp) | Arcane-inspired painted planes and the shared grin between Pim and Pom. |
| [Neon rain](concepts/neon-rain.webp) | Rainy Tokyo in thick oils. The cable stays legible against busy streets and wet reflections. |
| [Rainbow estate](concepts/rainbow-estate.webp) | Gritty London at sunset. Laundry and rooftop football give the skyline a human scale. |
| [Dawn](concepts/dawn.webp) | Blue Eye Samurai-inspired restraint. A small silhouette against open sky makes the swing feel enormous. |
| [Freefall](concepts/freefall.webp) | Æon Flux-inspired linework, extreme foreshortening and improbable buildings. |

![Pim vaults a concrete wall beside a rooftop football match](concepts/rainbow-estate.webp)

![A swing beneath a solar canopy over the misty coast](concepts/dawn.webp)

![Pim and Pom upside down above pools and tennis courts](concepts/freefall.webp)

## Early explorations

[The rooftops](concepts/rooftops.webp) and [the first swing](concepts/first-swing.webp) capture the height and speed. The bright anchor rings, color-coded routes and repeated industrial towers are set aside.

[The bathhouse district](concepts/saltcourt.webp) explores a city where each building lifts water to its uphill neighbor. [Pim and Pom’s first swing](concepts/pim-and-pom.webp) brings the player close to diners and water lifts. Keep that intimacy. Go easy on bells, ornate machinery and period costumes.

![Four character studies, from left to right, Ama Rask, Brother Halibut, Pim and Pom, and Oma Quill](concepts/characters.webp)

The lineup pairs each trade with a way to climb. Ama Rask listens for leaks and carries a plumber’s hook. Brother Halibut clears canals with a mechanical eel. Pim handles Pom with a puppeteer’s touch. Oma Quill repairs chandeliers with a crystal plumb line. Ama stands by the water main in the station, Halibut on the harbor quay, and Oma in the court of the baths. Pim and Pom are the pair to keep exploring.
