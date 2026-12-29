# Open work

What is in progress and what comes next. Check Git and the running threads before you trust it. Replace lines when they change, and remove what is done.

## In progress

- **Raise the game towards its concept art**, one view at a time. Geir chooses the view. [Paint a reference](art-generation.md#painting-a-reference-from-the-game) over its gray capture, and Geir approves or adjusts it before a builder builds towards it. The First Deck's theater and Wash Steps' hall are done. Turned down: the weir from the pier, whose builder added a pier with bollards and white foam (`t3/the-weir-from-the-pier-towards-its`), and the thinned steam below the leap (`t3/the-drop-below-the-leap-towards-its`, of which only the wing curtain and the sandbag are in).

## Noticed in the game

What Geir notices while playing, from his reports and his words. Nothing here is built until Geir prioritizes it and plans it with the lead. He may then say to go ahead on the lead's judgement. A report goes in with its folder in `reports/seen/` and one line on what its picture shows.

Prioritized:

1. **Pom's rope passes through what lies between its ends**, because the line is one straight segment (`Rope` in `player.ts`), and it sometimes snaps taut too late. Looked into, nothing built: [the clip](file:///Users/sander/Movies/Blend/2026-12-30-rope/rope-through-and-late-snap.mp4) and a prototype on `t3/look-into-poms-rope-wrapping-and-the`, not for merging. Both changes switch on and off while playing in the branch's worktree: Q for the snug line, E for bending. Geir decides:
   - **The late snap:** after the hook bites, Pom never takes in slack while Pim swings towards it, so up to 10 m hangs loose and then jerks. Taking it in, as `holdRope` already does for movers, ends the jerk but makes the swing tighter and slower at the end, and two tour tests need retuning. Is the tighter swing a fair price?
   - **Bending around edges:** it costs about 0.01 ms a frame, and the line meets something in 19 of 114 recorded catches. In 6 of them the swing would leave at less than half of today's speed, because they only work by passing through a building. Hills still have no edges to bend around. Should the line bend and cost speed, or should Pom avoid catches that would hit a building?
2. **Wash Steps' washing area doesn't match the geometry of its painting at all** (Geir, 29 December 2026). Block it out and repaint it properly. Windows on a single wall that doesn't enclose the building are see-through, perhaps with a nice glass effect. Plan with Geir before anyone builds.
3. **The arches that hold up the new mains are too many, and block a lot of the city** (Geir, 29 December 2026). Fewer of them. Plan with Geir before anyone builds.

Not prioritized:

- **Pim casts no shadow on the ground.** A full body would be nice to have. Meanwhile, a few rough shapes of Pim's body that only cast into the sun's shadow would give a rough shadow that points the right way.
- **The harbor's waves** (report `2026-12-29-09-57-11`) play from the recording Geir approved, in [`shore.ts`](../game/sound/shore.ts). Geir still has to judge its level against the city and how far it leans to the side, in the harbor: `LEVEL` in `shore.ts` and the lean of 0.25 in `sound.ts`.
- **No rough grain in any painting.** Every painting [the places](places/README.md) follow has been repainted with Seedream 5.5, and [the comparison](https://geirsagberg.github.io/blend/compare/) shows each one beside its original. Geir goes through the other studies one at a time, and only those he points out are repainted.
- **Sound:** the roll of a train follows its speed all the way to a stop. Footsteps come through where the city is loud. The song makes more room for wheels and wind in a tunnel. The fans of the fan works drone, and their blades beat the air as Pim passes.

## Suggestions

Ideas from agents, for when Geir plans. Nothing here is built until he picks it.

- Each `hill-wood-*` model is six trees in one, and only the middle trunk is seated on the ground. On steep slopes the outer ones can still stand too high or too deep.
- `digOut` in `city.ts` and the filter in `plantings.ts` seem to remove drawn trees but leave their solid trunks behind, which Pim would bump into unseen. Read in the code, not tried in the game.
- Neon's ranks for frame time, measured in live pairs on the M4 Mac mini at 1600 × 900. The slowest views are bound by the graphics card, with the CPU about 13 ms below them. Its first rank, coarse hillside cells in the bake, saved 0.23 ms and was [dropped](performance.md#tried-on-the-m4).
  - Close foliage handing over to canopy at 18–28 m instead of 27–44 m (`plants.draw.ts`, the `smoothstep` in `paint.ts`): 0.2–1.4 ms. Risk: silhouettes soften or pop.
  - Ambient occlusion with 8 taps and a clamped radius, and the lamp halos at half size (`STEAM_AND_SHADE` and `COMPOSE` in `painter.ts`): 0.8–1.1 ms in every view.
  - Bloom in 5 passes, blended in `DEVELOP`, instead of `UnrealBloomPass`'s 13: about 0.4–1.2 ms.

## Waiting for timing and a bake

Merged changes that may cost frame time or changed the scenery, for the thread that catches up ([when to time and bake](performance.md#when-to-time-and-bake)).

- The seated trees and the solid pier valve (merge `ecab6bf`): 430 trees moved and nine removed, across the hills.

## Choices to look at

Choices the lead made without Geir: one line each, with the reason and the commit. Geir removes a line when he has looked at it.

- Only floating trees are seated. Seating every tree within 30 cm of the ground as well would have moved 3,650 more, mostly in the woods, for a flaw nobody reported (`f8c38bf` on `t3/make-the-pier-valve-solid-and-ground-the`, dropped).
- The faster startup draws the close hill trees, the hillside ground cover and the far named people just after the first picture, since none is near the start (`aae78c6`). Starting with `?place=` close to a hill may show them appear.
- Pom is on the outside of the cuff, the study's Palm out, at Geir's word in the builder's thread. [Train](train.webp) still shows Pom on the palm side and wasn't repainted. To make Pom look less wide beside the hand, the right wrist sits 20 mm further forward in `RIGHT.ready`, `RIGHT.brace` and `RIGHT.air` (ce5d9c6).
- The air shaft that rose from the lower tunnel through the station tunnel's floor is gone, with its tower, grille and Pom's hold, because the line passes over itself there (8527d16).
- The weir's bridge sits 29 cm lower so that it meets the tunnel mouths, with three steps up to each tunnel walk. The other three mouths may end their tunnel walks in the same kind of drop, which nobody has looked at (8527d16).
- The sun mirror has four winches, two ropes on each pivot, so the pulls balance. The east one stands in a 10 m roadway with room to pass on both sides. Up close its square panes look a little like a window (a097c85).
- One long, dark bed crack crosses the fan works' cliff below the lamp. Astra found it too strong up close and would break it in one or two places. It went out as it is, since every finding of the review was fixed.
- The recorded sea falls silent on Market Street, about 45–50 dB below its level at the water, as Astra advised. Nothing else of the sea plays there, since the low noise called `sea` is gone at Geir's word.
- The decks at (52, −26) and (−40, −118) each keep one bay open, so the trusses' swings and the railway pass through. Building the arches removed the house at (72, 34) and the chimney rings near (−49, −175) and (44, −13) (dbb21c1).

- The lift lanterns went out without a visible filler cap. Astra rated it low, and the place notes say who refills them (306c5c9).
- The Lift Court has a reference from the `lifts` view only. The second view captured from inside the court had Pim's arms in it, so the builder works from one painting (47495e6).
- To give every hill home steps that reach walkable ground, 24 homes stand up to 4.5 m to the side of where they were, and 16 up to 0.47 m higher (500068a).

## Good to know

- The route in the README is a showcase. Its bot test must keep passing, but the work above comes first.
- [WebGPU landing](../spikes/landing/README.md) and [concrete comparison](performance.md#concrete-at-hillside-homes).
- Slowest views: the ten from `bun run capture --slowest 10`, 15.3–16.5 ms live on the M4 Mac mini with the bake of `8cc197d`, the slowest in afternoon at the weir (210, 27.3, −630). Every `--place` view takes at most 14.1 ms there. The mini doesn't predict the MacBook, where the ten took 16.4–17.3 ms at `63f1520`.
- Reports from the game wait in `reports/` in the main folder and move to `reports/seen/` when the lead records them above. `reports/batch/` belongs to the player. The "Report from Blend" scheduled task wakes the lead for them.
- After a pull that adds a file `serve.ts` imports, the play server can stay on the old code. Restart it if the game doesn’t load.
