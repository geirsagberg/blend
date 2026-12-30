# Open work

What is in progress and what comes next. Check Git and the running threads before you trust it. Replace lines when they change, and remove what is done. Each item keeps its number, so Geir can name it; a new item takes the next number, which is 47.

## In progress

- #1 **Raise the game towards its concept art**, one view at a time. Geir chooses the view. [Paint a reference](art-generation.md#painting-a-reference-from-the-game) over its gray capture, and Geir approves or adjusts it before a builder builds towards it. The First Deck's theater and Wash Steps' hall are done. Train is repainted so Pim looks at Pom (Geir: "repainting is almost closed, but change Pim to look at Pom during Train"). Turned down: the weir from the pier, whose builder added a pier with bollards and white foam (`t3/the-weir-from-the-pier-towards-its`), and the thinned steam below the leap (`t3/the-drop-below-the-leap-towards-its`, of which only the wing curtain and the sandbag are in).
- #2 **The running animation**, for #5: steps 1 and 2 are merged. Running forward and looking down, the hips sit behind the eyes and the eyes slide up to 20 cm forward over the chest; the stride's knee and thigh peaks are measured (merge `b216798`). Geir plays it next. Open: after a stop or jump looking down the eyes glide back over about half a second; between 40° and 60° down less of the body shows; at 76° down, full sideways head bob puts a near-plane corner 35.5 cm from Pim's center, past the 34 cm collision radius, so an oblique wall could clip (Astra: check before sliding further); the left arm still shoots out near obstacles (`LEFT.reach`). Later, from Astra's Mirror's Edge study: let the hips turn further under the view before the feet step around (`TWIST`, `hipTurn`), and a stronger leading leg sideways.
- #3 **Wash Steps**, for #4: the gray blockout to `walk.webp` is on `geir/wash-steps-blockout`, not merged. Second round: a covered walk with two arches replaces the power truss, and the lane view is dropped. Astra held the merge on movement; one fix round covers Astra's findings and Geir's two reports: the hoist's default swing hits the porch rail, dropping from 34 to 11 m/s in one tick, and releases at 0.51 and 0.53 s get stuck (`intoTheWashrooms` in `tour.ts`; its test measures after the impact); the lower route's release window that clears the bay above 20 m/s and catches the street beam shrank from 0.24 to 0.10 s (its test counts pier hits as successes); a late hoist release at 0.75 s snaps Pim 1.58 m in one tick towards the drying closet by the stair (at 5.158 s). Otherwise go: keep the covered walk, no hold needed from the pitch. Geir played the branch and approved it, apart from two reports: `2026-12-30-15-06-19` (harvest, the stair down): "support blocking the stairs", a braced frame across the flight; and `2026-12-30-15-07-18` (harvest): "no windows where there is a building immediately behind", an arched window opening onto brick. Later: glass in the stair windows. Still open: the fan is small in the opening, the washroom windows look smaller than painted, the small washrooms' doors lead nowhere, and the fan deck's rail has no gate.

## Noticed in the game

What Geir notices while playing, from his reports and his words. Nothing here is built until Geir prioritizes it and plans it with the lead. He may then say to go ahead on the lead's judgement. A report goes in with its folder in `reports/seen/` and one line on what its picture shows.

Prioritized:

1. #4 **Wash Steps' washing area doesn't match the geometry of its painting at all** (Geir, 29 December 2026). Block it out and repaint it properly. Windows on a single wall that doesn't enclose the building are see-through, perhaps with a nice glass effect. Plan with Geir before anyone builds.
2. #5 **The running animation looks wrong when looking down** (report `2026-12-30-12-40-18`, ebb). Geir: "Running animation really doesn't look right when looking down. Do more research into other games, like mirror's edge, and FPS body mods to games like Skyrim". Looking straight down, Pim's legs stand stiff and together and the arms hang wide, with the feet far below the hands. Research first (Geir, 30 December 2026).
3. #7 **Far-away trees** (report `2026-12-30-13-56-25`, First Deck, afternoon). Geir: "How do other games make far away trees look better?" Researched in [far-trees.md](research/far-trees.md). Geir: "the round blobs are the main issue. Sure the shadows help a little; the haze masks it somewhat. But this feels like a copout. We can go all the way, AAA style. Impostors and all the good stuff. It should be possible to achieve really good look without killing perf. so out of the four probes, probe N is far better". A builder builds impostors baked from the close trees, with a clean handover and the crowns' shade.
4. #8 **Pulling up looks like gliding** (report `2026-12-30-13-58-15`, baths, storm). Geir: "pulling up looks like Pim just gliding up while holding arms forward, not like actually pulling up. Look at other games and blender animations. is inverse kinematics feasible?" Researched in [pulling-up.md](research/pulling-up.md). Geir, after its comparison: "looks quite good. One thing. Could the fingers open to a more proper grab on ledges? that is, wrapping the ledges as snugly as possible. Perhaps normalized to grabbing 90-degree ledges if that simplifies things." A builder builds its option 2 (planted hands, a catch, a pull and a push) with fingers that wrap the edge. The legs already use two-bone IK (`bendLimb` in `legs.ts`).

Not prioritized:

- #11 **Pim casts no shadow on the ground.** A full body would be nice to have. Meanwhile, a few rough shapes of Pim's body that only cast into the sun's shadow would give a rough shadow that points the right way.
- #13 **Swing from the ladder in the tunnel's vent shaft** (report `2026-12-29-23-03-48`, dusk). Replace the cross bar by letting Pim hook the ladder, at first only its low and high ends: low to swing deeper into the tunnel, high to get onto the ladder and climb. Rather than a target on the top rung, reeling in all the way might turn into a grab, which would work for other holds too. Keep the opening at the top, without its bars, so Pim can climb out. The picture looks up the shaft from the brick vault, at the bar, the ladder and the grating on top. Waits for the coming changes to how Pom hooks and grabs (Geir, 30 December 2026).
- #14 **Sound:** the roll of a train follows its speed all the way to a stop. Footsteps come through where the city is loud. The song makes more room for wheels and wind in a tunnel. The fans of the fan works drone, and their blades beat the air as Pim passes.

## Suggestions

Ideas from agents, for when Geir plans. Nothing here is built until he picks it.

- #45 The weir's falls (merge `25c6fe0`): beside the railing the lip foam still shows as hard-edged white dashes, and at dusk the pale green lip blends into the basin too abruptly (`sheet`, most visible about 2 s into the dusk walk). From the pier the white band at the foot is even; vary its width (`water`).
- #15 On a bent line, Pim's speed can still run up in a single step: one of 4,800 random throws at the city's beams reached 211 m/s near (−72, 5, −322), jumping from 41 to 58 m/s in one step while the line was slack. Jumps through solids are fixed (`4ccd136`); this run-up isn't, and its cause isn't found.
- #16 Pom's line doesn't bend around things that move, or around hills. For trains, airships and lifts (medium): each bend rides with the box it lies on, and the line needs a rule for letting go so a train can't drag Pim; lifts first, as they move slowly and straight. Hills (large): they have no edges, so the line needs its own way to rest on and slide over ground. The orchard line is better left out.
- #17 Each `hill-wood-*` model is six trees in one, and only the middle trunk is seated on the ground. On steep slopes the outer ones can still stand too high or too deep.
- #18 `digOut` in `city.ts` and the filter in `plantings.ts` seem to remove drawn trees but leave their solid trunks behind, which Pim would bump into unseen. Read in the code, not tried in the game.
- #19 Neon's ranks for frame time, measured in live pairs on the M4 Mac mini at 1600 × 900. The slowest views are bound by the graphics card, with the CPU about 13 ms below them. Its first rank, coarse hillside cells in the bake, saved 0.23 ms and was [dropped](performance.md#tried-on-the-m4).
  - Close foliage handing over to canopy at 18–28 m instead of 27–44 m (`plants.draw.ts`, the `smoothstep` in `paint.ts`): 0.2–1.4 ms. Risk: silhouettes soften or pop.
  - Ambient occlusion with 8 taps and a clamped radius, and the lamp halos at half size (`STEAM_AND_SHADE` and `COMPOSE` in `painter.ts`): 0.8–1.1 ms in every view.
  - Bloom in 5 passes, blended in `DEVELOP`, instead of `UnrealBloomPass`'s 13: about 0.4–1.2 ms.
- #20 When Pim reels in, Pom's line sometimes grows a little instead, up to about 0.7 m, mostly with no bend in it. It happened in about 2% of random throws, on main as well as on `geir/wider-arches`.
- #21 The door and railed landing in the Lift Court's west bay can't be reached, since the lift doesn't stop at their level. Astra suggests a ladder from the court, with an opening in the rail (merge `d684c40`).
- #22 The solar sails' ribs show no cue that Pom can hook them, the mechanic's platform on each terrace mast isn't solid, and the folding sail on Graft Quay isn't filmed. A sail low and far away can be caught from a gaze just above level (Astra, merge `8fa296d`).
- #23 Rooms behind house windows end inside their houses (`3988838`), but the hall windows (`HALL`, `hall-bay`) and the plain windows in `rooms.ts` don't know where their building ends, so theirs may still run past a corner. Nobody has watched the new end walls in motion or lit dormers up close (Astra). The arch stones are painted 5 cm wider than their jambs.
- #24 Falling fast and looking almost straight up, Pom skips beams more than 60° overhead (`FEEL.steepest`), so the throw in report `2026-12-30-13-06-39` still finds nothing; pressing earlier in the fall catches the truss. Astra advises keeping the rule. A rail stretch with one sample left, such as the 3.5 m bay before the 808 m tunnel, gets no holds in `layRails` (merge `0aede81`).
- #25 Replays store moving things, beams, floats and ladders as plain list numbers, so a change that adds one earlier in its list breaks old replays the way the turning mirrors did for solids. Astra says it can wait. Report `2026-12-30-13-13-41` starts on a bent line and only replays on its own commit. The mirrors lag the sun by 4.5 s after a weather change, and Pom's line passes through them (merge `1b1b966`).
- #26 The orchards' pier ladder climbs 48 m without a rest. Astra suggests a rest platform if Geir wants to revisit it (merge `dde1cb8`).
- #27 The swimmers turn like walkers, in a flat half circle with the stroke going, and a foot and a hand cross the lane ropes at the turn. Astra suggests a tucked turn with a push off the wall, and a slight wake seen from the deck (merge `5c1177e`).
- #28 In storm, seen from Market Street, the fan's gold on the water now outshines the fan, since no steam bank lies in front of it. Astra suggests softening it in heavy haze (merge `592c97c`).
- #29 The weir's bridge meets its tunnel mouths with three steps up to each tunnel walk. The other three mouths may end their walks in the same kind of drop, which nobody has looked at.

## Waiting for timing and a bake

Merged changes that may cost frame time or changed the scenery, for the thread that catches up ([when to time and bake](performance.md#when-to-time-and-bake)).

- #43 The valley's terrace wall at one height with seamless grass (merge `bbb2754`): slightly fewer boxes and no shader change, but the wall's top moved by up to 1.4 m along the whole valley, so it needs a bake.
- #44 The weir's falls rebuilt (merge `25c6fe0`): the pool's foam is see-through over a wide area with six or seven noise reads per pixel, ripples and lip foam add reads near the walk, and 380 spray puffs instead of 310; the water's shape changed, so it needs a bake. Time the slow afternoon view at (210, 27.3, −630). If it regresses, Astra suggests first trimming the wash beyond its 50 m fade, then going back to 310 puffs.
- #46 The pool's water seen from above (merge `5c5685b`): the half-size copy now also runs from the deck whenever the pool's box is in view within 85 m, with up to three more texture reads per water pixel that shows the floor. The report view drew in 13 ms before. Time it on main against the merge's parent, alternating: `bun run capture --profile --views ~/Movies/Blend/2026-12-30-pool-from-above/time-views.json`; check the deck and storm especially (Astra). No bake needed.
- #30 The seated trees and the solid pier valve (merge `ecab6bf`): 430 trees moved and nine removed, across the hills. Baked; still to time.
- #31 The wider arches (merge `d684c40`): fewer piers and no lower arches under the First Deck, the Lift Court and the four decks in `decks.ts`, with new models for the hangers, ties and workshop bays. Neither baked nor timed.
- #32 The fan's glow in fog and on the water (merge `592c97c`): the mist behind the blades gets the city's haze per pixel, and the sea's glow has a little more arithmetic. Shaders only, no bake needed.
- #33 The sunbeams down First Deck's light well (merge `d1ac698`): beams drawn as volumes in the half-size steam picture, up to 20 samples a pixel, now in every weather with sun, and a light on the square that reaches 31 m. Tracing the mirrors adds about 65 ms to loading. No bake needed.
- #34 The ghost sign on Market Street (merge `c37cb38`): one plane, a shader variant and a 406 kB texture. Time the report view, and watch it for flicker in motion and from far away. No bake needed.
- #35 The pool's water seen from below (merge `ac98abb`): one half-size copy of the picture and one break in the world pass, only below the surface within 85 m with the pool's box in view; up to four more texture reads per water pixel. The report view drew in 9.1 ms in one live run with no before. Time both report views and the approach. No bake needed.
- #36 Turning mirrors on First Deck (merge `1b1b966`): about two more draws in the picture and in each shadow pass, up to three more shaders to compile at load, and the scenery changed, so it needs a bake. If a view goes over 16 ms, Neon does a performance pass (Geir, 30 December 2026).
- #37 The fan's glow on the water (merge `6af8ae3`): two noise reads per water pixel instead of three, and a little more arithmetic. Time the report view `2026-12-30-13-13-41`. No bake needed.
- #38 The orchards' cable way (merge `3e2055a`): the A-frame model grew from 178 to 222 kB, so it needs a bake. The line's collision now sweeps the whole move in short steps, but only for moves longer than 0.34 m.
- #39 One ladder of nine kept on the orchards' piers, with a landing and a drain hopper (merge `dde1cb8`): the scenery changed, so it needs a bake. Less was added than removed.
- #40 The swimmers in the baths (merge `5c1177e`): three skinned people, up to six extra animated draws of about 16,000 triangles within 14 m, light bending worked out per vertex, and longer pose tables for everyone. Time the report view under the pool and the deck by the boilerman. No bake needed.
- #41 The shaft foot on Market Street and the damp patches (merge `06ed34e`): the daylight sheet is about 2% longer, and the wall shader turns its damp noise. Shaders only, no bake needed.

## Choices to look at

Choices the lead made without Geir: one line each, with the reason and the commit. Geir removes a line when he has looked at it.



## Good to know

- The route in the README is a showcase. Its bot test must keep passing, but the work above comes first.
- [WebGPU landing](../spikes/landing/README.md) and [concrete comparison](performance.md#concrete-at-hillside-homes).
- Slowest views: the ten from `bun run capture --slowest 10`, 15.3–16.5 ms live on the M4 Mac mini with the bake of `8cc197d`, the slowest in afternoon at the weir (210, 27.3, −630). Every `--place` view takes at most 14.1 ms there. The mini doesn't predict the MacBook, where the ten took 16.4–17.3 ms at `63f1520`.
- Reports from the game wait in `reports/` in the main folder and move to `reports/seen/` when the lead records them above. `reports/batch/` belongs to the player. The "Report from Blend" scheduled task wakes the lead for them.
- After a pull that adds a file `serve.ts` imports, the play server can stay on the old code. Restart it if the game doesn’t load.
