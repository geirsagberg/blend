# Blend

A first-person parkour game about Pim, a puppeteer, and Pom, the grappling hook with a face on the cuff of Pim’s glove.

![Pim and Pom trade grins on the outside of a commuter train](concepts/train.webp)

## Play

[Play Blend](https://geirsagberg.github.io/blend/) with a keyboard and mouse. Click to start.

To play locally, run `bun install`, then `bun run play` and open the address it prints. `/work` there shows [the open work](concepts/open-work.md) as a page.

| | |
| --- | --- |
| Mouse | Look. − and + set how far it turns. I switches raw input, which skips the system's mouse speed and acceleration. |
| W A S D | Run. On a ladder, W climbs up and S climbs down. |
| Space | Jump, or vault and climb what is in reach. In the air Pim grabs ledges on their own. On the line, it reels in. |
| C | Hold to let out line and swing wider. |
| Hold a mouse button | Pom catches whatever gives a good arc: beams, girders, pipes, cranes, the lowest ribs of the solar sails and the railway. A worn golden rail shows where. The line stays snug and bends around the edges it meets. Let go to fly. On the orchard line Pom runs along the cable, the way you look. Hold W for full speed and S to slow down. |
| 1–9 | Keep one weather, in the order of `WEATHERS` in [`weather.ts`](game/look/weather.ts) |
| 0 | Let the weather change along the route |
| P | Pause. The mouse draws on the picture, C clears the drawing, S saves a screenshot and R [reports to an agent](#reports). |
| N | Free float, for debugging: fly where you look, through anything. Space rises, C sinks and Shift flies faster. Press N again to drop Pim there. |
| L | Set how sharp the picture is: at most 720, 900, 1080 or 1440 lines. More lines take longer to draw. |
| H | Show or hide the help on screen |
| F | Show or hide [what a frame costs](concepts/performance.md#reading-a-profile) |

Face a ladder and jump towards it to grab it. Space jumps off, or hold S and press Space to drop.

The route starts on the First Deck, high above the steam. Run down the lane and through the mirror court to the stage. Leap off, swing down through it, land on the train below and ride back up. The orchard line, on green pylons to the left of the stage, is the fast way to the quay and home again. West of the orchards, fog combs and dancing lids lead down to the harbor through open air, and lamps on steam bags lead on along the channel to the weir. They all give under Pim and spring back.

- [`game/movement`](game/movement) holds the movement. `FEEL` in [`player.ts`](game/movement/player.ts) has every number that shapes it, and a bot plays the route for tests and captures. Check it with `bun test`.
- [`game/world`](game/world) holds the route and the city, [`game/body`](game/body) Pim and Pom, [`game/look`](game/look) the picture and [`game/sound`](game/sound) the sound.
- [`models`](models) holds the models as `.glb` files. They are built in Blender by [`build.py`](models/build.py), so edit the scripts rather than the files. Rebuild all with `bun run models`, or name the ones you want.
- `models/visibility.bin` lists the scenery hidden from each spot Pim can stand on. [When to time and bake](concepts/performance.md#when-to-time-and-bake) says who bakes it again, and when.
- `models/impostors.bin` holds pictures of the hill trees, which stand in for them far away. After a change to one of those trees, take them again with `bun run impostors`.
- `bun run capture` films the bot. [`capture.ts`](game/capture/capture.ts) lists the options. It needs `ffmpeg` and Playwright's Chromium (`bunx playwright-core install chromium`).

### Reports

T slows the game to a half, then a quarter. Pause with P, circle what is wrong, press R and type a line. Enter sends the report, and Shift+Enter adds it to a batch that goes with the next one, or with B. `bun run play` saves it in the main checkout's `reports/`. If `.env.local` there sets `REPORT_WEBHOOK`, a secret address, it also tells the lead, and the game says “Sent” instead of “Saved”. The public page downloads the report instead. [How agents work](concepts/agent-work.md#reading-a-report) says what a report holds.

## Look and sound

One sky, one light and one set of materials cover the whole city. Sun and gardens above, brick, rain and lit windows below. The steam between them is weather: it drifts in banks, dims the light on the way down and thins where Pim is about to fall.

**The weather follows the route.** It is afternoon on the First Deck, a storm rolls in for the leap, and the train climbs out of the steam into dusk. Some places have a light of their own. Add `?place=harbor` to the address to start in one; `market-street`, `baths`, `hillside-homes`, `weir`, `station`, `fan-works`, `orchards`, `wash-steps` and `first-deck` work too, and so does a spot as `?place=x,y,z`, with yaw and pitch in radians after it if wanted. The next lap comes back up to an afternoon.

All of them share the same city and materials. Each weather sets its own sky, light and air as plain values in [`weather.ts`](game/look/weather.ts), and [`surfaces.ts`](game/look/surfaces.ts) says what everything is made of. Materials that belong to one place are in its folder under [`game/places`](game/places/README.md).

- `?weather=dusk` in the address keeps one weather from the start.
- `bun run capture --compare lane,leap,street,train --out folder` renders every weather from the same spots.
- `?tour=wash-steps` plays a route by itself, for debugging. `TOURS` in [`tours`](game/capture/tours/index.ts) has the names. Press a movement key or move the mouse to take over, and R to see it again from the start. T slows it down.

**Movement plays the music.** Every step, catch and landing is a note. An eighth note lasts one stride at a sprint, so the feet fall on the beat. In flight a voice rises and falls with Pim. One song plays through both cities. On the way down its bells turn into warm keys, and the same notes land on a darker bass. M turns the music off, and leaves plain footsteps and the sounds of the city. Read [the sound guide](concepts/sound.md) before you add or change a sound.

The materials and skies come from Poly Haven. [`pack.py`](textures/pack.py) fetches and packs them, with `bun run textures`, and also draws the crackled and crazed glazes, the wet canvas and the faces of the gauges. The posters, numbers and stains on `textures/marks.avif` were painted by Astra.

[Credits](CREDITS.md) lists the work of others that Blend is built with.

## Direction

The [art bible](concepts/art-bible.md) says what Blend should feel like and what each kind of picture is for. The [map](https://geirsagberg.github.io/blend/map/) shows the city from above, and each place opens its paintings.

[The ideas behind Blend](concepts/ideas.md) tells about the swing, Saltcourt and the first paintings.

## License

You may play, study, change and share Blend, but not use it commercially.

- **The game**, with its code, city and models: [PolyForm Noncommercial 1.0.0](LICENSE.md).
- **Art made with image and model generators**: [CC0](LICENSE-ART.txt), so use it as you like. That is the pictures in `concepts/`, the marks in `textures/marks.avif`, and the people in `models/person-*.glb` and `models/cast-*.glb`.
- **Work by others** keeps its own license. The [credits](CREDITS.md) list it.
