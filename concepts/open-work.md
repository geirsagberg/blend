# Open work

What is in progress and what comes next. Check Git and the running threads before you trust it. Replace lines when they change, and remove what is done.

## In progress

- **Raise the game towards its paintings**, the widest gap first, with Geir's sign-off on each place. Choose it from a sheet of every view beside its concept painting. When a view needs a concrete target, [paint a reference](art-generation.md#painting-a-reference-from-the-game) from its gray capture. `bun run capture --place all` makes the pictures, and `--gray` the gray model. The First Deck's theater is done. The next widest gaps are Wash Steps' hall, the weir from the pier, and the drop below the leap, where the main and the steam hide the lower city.

## Next

Geir's reports from the game always come first.

- **The harbor's waves** sound periodic and unreal (report `2026-12-29-09-57-11`). Geir approved a recording to replace them: `~/.t3/projects/wave-sound/assets/shore.webm`, a 60.5 s stereo loop of "Waves On The Beach" by ralph.whitehead (CC0, https://freesound.org/s/470647/). He has heard it only on its own. A builder ports it to `game/sound/waves.ts` from the unmerged `t3/reports-the-harbors-wave-sound`, following the project's README:
  - One looping `AudioBufferSourceNode` in stereo replaces `breakWave` and `createSwell`, with `loopEnd` at 60.5 s. The seed picks only the start offset.
  - Volume follows the distance to the shore and `weather.sea`, from −9 dB calm to +5 dB strong. The pan leans only lightly towards the shore, less than the old 0.6.
  - Captures decode the file before `OfflineAudioContext` renders.
  - Check that Safari decodes WebM with Opus, and let Geir judge the level and lean in the harbor.

1. **No rough grain in any painting.** Every painting [the places](places/README.md) follow has been repainted with Seedream 5.5, and [the comparison](https://geirsagberg.github.io/blend/compare/) shows each one beside its original. Geir goes through the other studies one at a time, and only those he points out are repainted. Train and Encore wait for a Blender study of how Pom sits on the back of the glove, in `concepts/studies/pom-pose/`.
2. **A thinner Pom.** In `models/pim.py`, Pom's face stands about 15 cm proud of the glove: the hood runs 5.2 cm deep behind the face, `MOUNT` lifts the head 6.9 cm, and the face's relief adds 3 cm. In [Crosswind](studies/crosswind.webp), Pom sits close to the glove like a large watch face. Cut the hood to about 2.5 cm and the mount to about 3 cm, and flatten the relief to about 2 cm. Keep the face's size and the 40° swivel, so that Pom's gaze still reads.

Then the worst flaw in [the quality table](quality.md), everywhere it occurs.

## Waiting for timing and a bake

Merged changes that may cost frame time or changed the scenery, for the thread that catches up ([when to time and bake](performance.md#when-to-time-and-bake)).

The next bake is a full one, because there is no record of a bake yet (a07582a). Commit `models/visibility.bin` with its record, `models/visibility/scenery.json.gz`. Later bakes renew only the cells that see a change.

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
