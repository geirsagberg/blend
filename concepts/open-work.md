# Open work

What is in progress and what comes next. Check Git and the running threads before you trust it. Replace lines when they change, and remove what is done.

## In progress

- **Raise the game towards its paintings**, the widest gap first, with Geir's sign-off on each place. Choose it from a sheet of every view beside its concept painting. When a view needs a concrete target, [paint a reference](art-generation.md#painting-a-reference-from-the-game) from its gray capture. `bun run capture --place all` makes the pictures, and `--gray` the gray model. The First Deck's theater is done. The next widest gaps are Wash Steps' hall, the weir from the pier, and the drop below the leap, where the main and the steam hide the lower city.

- **Bake visibility only where the scenery changed.** A builder is paused with uncommitted work in its worktree, on `t3/bake-visibility-only-where-the-scenery`. What it found:
  - Each cell's list names scenery by mesh index, so adding or removing a mesh can renumber every list.
  - The game spots a stale file by `layoutOf` in `game/world/visibility.ts`, which hashes the mesh count and each mesh's bounds, corners and copies. Moving a piece inside a large merged mesh may change none of these, so the game could trust a wrong list and hide what Pim can see. Not reproduced yet.
  - A change affects every cell that sees the changed piece where it was or where it is now, however far away, and the cells where a mesh stops being close or changes draw distance.

  Its bake (`run.ts`, `bake.ts`) works out those cells against a record of the last bake, `models/visibility/scenery.json.gz`, and bakes everything when the record is missing or doesn't match. `run.ts` refuses without `--settled`, but says so only after waiting for the capture lock. Left to do:
  1. Close the `layoutOf` hole with the record: the bake keeps a fingerprint of every piece of scenery (its model, position, turn and size), and both the game's stale check and the partial bake compare the scenery with it. Any change then shows up, and names the pieces whose cells need baking again. Reproduce the hole first, so a test shows it closed.
  2. A test without the graphics card.
  3. One full bake as a baseline. It should match the committed file.
  4. Move one house, bake it partially and in full, and compare the lists.
  5. Refuse before taking the lock, then the docs, `bun run check`, commit and push.

## Next

Geir's reports from the game always come first.

- **The harbor's waves** sound periodic and unreal (report `2026-12-29-09-57-11`). Generating them in code failed: Geir found the result horrible. A separate research project in `~/.t3/projects/wave-sound` works out how, and a builder ports its result here. The attempt stays unmerged on `t3/reports-the-harbors-wave-sound`.

1. **No rough grain in any painting.** Every painting [the places](places/README.md) follow has been repainted with Seedream 5.5, and [the comparison](https://geirsagberg.github.io/blend/compare/) shows each one beside its original. The studies no place follows still have GPT Image's even grain: the art studies in `concepts/`, `studies/`, `floating/`, `core/built/`, and the fan works' `hillside` and `pressure`.

Then the worst flaw in [the quality table](quality.md), everywhere it occurs.

## Waiting for timing and a bake

Merged changes that may cost frame time or changed the scenery, for the thread that catches up ([when to time and bake](performance.md#when-to-time-and-bake)).

- The arches under four more decks and the braced old deck (dbb21c1): new scenery, houses moved, many more pieces under the decks.
- The Lift Court (d636745): new scenery, a 39,000-triangle winding house, eight planters with olives, seven lamps, a wider stone shader on the flags and a roof vent's steam. Most at risk: `lifts`, `start` looking inland, and the views up at the headframes from the lift yard.
- The station's arches and the solar sails' glass (6b59abe): a new shader on every sail, with more body color in rain, and the gantry's post gone.
- The railway's walks, cut to the bends (8527d16): the game builds the walk decks, troughs, handrails, tunnel walk and Market Street girders itself, three steps at each mouth of the weir, and the air shaft below the station tunnel gone.
- The sun mirror over Market Street (a097c85): a new glass shader on its panes, a beam that follows it, and four winches in the yards and streets below.
- The fog and the hillside's rock (merge of `t3/reports-fog-banding-and-rock-pattern`): the steam march goes from 20 to 24 steps, and the rock shader gains a noise lookup per pixel and a second set of joints at corners. Time the weir and the fan works' cliff.
- The rebuilt solar sails of the terraces: six copies with more triangles, and two trees fewer. Alternating timings of four views on the MacBook showed no clear change.

## Choices to look at

Choices the lead made without Geir: one line each, with the reason and the commit. Geir removes a line when he has looked at it.

- The air shaft that rose from the lower tunnel through the station tunnel's floor is gone, with its tower, grille and Pom's hold, because the line passes over itself there (8527d16).
- The weir's bridge sits 29 cm lower so that it meets the tunnel mouths, with three steps up to each tunnel walk. The other three mouths may end their tunnel walks in the same kind of drop, which nobody has looked at (8527d16).
- The sun mirror has four winches, two ropes on each pivot, so the pulls balance. The east one stands in a 10 m roadway with room to pass on both sides. Up close its square panes look a little like a window (a097c85).
- One long, dark bed crack crosses the fan works' cliff below the lamp. Astra found it too strong up close and would break it in one or two places. It went out as it is, since every finding of the review was fixed.
- The decks at (52, −26) and (−40, −118) each keep one bay open, so the trusses' swings and the railway pass through. Building the arches removed the house at (72, 34) and the chimney rings near (−49, −175) and (44, −13) (dbb21c1).

- The lift lanterns went out without a visible filler cap. Astra rated it low, and the place notes say who refills them (306c5c9).
- The Lift Court has a reference from the `lifts` view only. The second view captured from inside the court had Pim's arms in it, so the builder works from one painting (47495e6).
- To give every hill home steps that reach walkable ground, 24 homes stand up to 4.5 m to the side of where they were, and 16 up to 0.47 m higher (500068a).
- The theater's `stage` view keeps its camera on the first rows, so its planters don't show as in the painting. Moving it would only change the picture, not the play (f4b5d34).

## Good to know

- The route in the README is a showcase. Its bot test must keep passing, but the work above comes first.
- [WebGPU landing](../spikes/landing/README.md) and [concrete comparison](performance.md#concrete-at-hillside-homes).
- Slowest views: the ten from `bun run capture --slowest 10`, 16.4–17.3 ms live on the MacBook at `63f1520`.
- Reports from the game wait in `reports/` in the main folder and move to `reports/seen/` when picked up. `reports/batch/` belongs to the player. The "Report from Blend" scheduled task wakes the lead for them.
- After a pull that adds a file `serve.ts` imports, the play server can stay on the old code. Restart it if the game doesn’t load.
