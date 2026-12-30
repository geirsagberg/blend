# Open work

What is in progress and what comes next. Check Git and the running threads before you trust it. Replace lines when they change, and remove what is done. Each item keeps its number, so Geir can name it; a new item takes the next number, which is 59.

## In progress

- #2 **The running animation**, for #5: steps 1 and 2 are merged. Running forward and looking down, the hips sit behind the eyes and the eyes slide up to 20 cm forward over the chest; the stride's knee and thigh peaks are measured (merge `b216798`). Geir plays it next. Open: after a stop or jump looking down the eyes glide back over about half a second; between 40° and 60° down less of the body shows; at 76° down, full sideways head bob puts a near-plane corner 35.5 cm from Pim's center, past the 34 cm collision radius, so an oblique wall could clip (Astra: check before sliding further); the left arm still shoots out near obstacles (`LEFT.reach`). Later, from Astra's Mirror's Edge study: let the hips turn further under the view before the feet step around (`TWIST`, `hipTurn`), and a stronger leading leg sideways.
- #3 **Wash Steps**, for #4: the gray blockout to `walk.webp` is merged (`f701340`), with Geir's approval and Astra's go. Next, the reference is repainted over the approved gray capture, then the look is built towards it. Geir decides whether the hoist route is good enough once he can watch it ("it's really hard to answer without seeing"; `/?tour=wash-steps` and `/?tour=under-wash-steps` play the routes live, R replays, T slows): no input swings cleanly straight into the hall, so Pim swings up past the covered walk, drops through the garden opening and runs out at 10.5 m/s. Clear release windows: hoist 0.22 s, covered walk 0.20 s (main's old route 0.24 s), beam under the floor at least 0.41 s. Still open: the fan is small in the opening, the washroom windows look smaller than painted, the small washrooms' doors lead nowhere, and the fan deck's rail has no gate. Geir: "The windows should have glass with refractions"; build that in the materials pass.

## Noticed in the game

What Geir notices while playing, from his reports and his words. Nothing here is built until Geir prioritizes it and plans it with the lead. He may then say to go ahead on the lead's judgement. A report goes in with its folder in `reports/seen/` and one line on what its picture shows.

Prioritized:

1. #4 **Wash Steps' washing area doesn't match the geometry of its painting at all** (Geir, 29 December 2026). Blocked out; in progress as #3.
2. #5 **The running animation looks wrong when looking down** (report `2026-12-30-12-40-18`, ebb). Geir: "Running animation really doesn't look right when looking down. Do more research into other games, like mirror's edge, and FPS body mods to games like Skyrim". Looking straight down, Pim's legs stand stiff and together and the arms hang wide, with the feet far below the hands. Researched in [first-person-body.md](research/first-person-body.md); in progress as #2.

Not prioritized:

- #55 **Floating rock and mismatched ground on the hillside above the harbor** (reports `2026-12-30-15-22-23` and `2026-12-30-15-22-40`, storm, near (209, 16, −510)). Geir: "some mismatched geometry and a floating rock and grass", "another geometry mismatch". The first looks down at the harbor: rocks and grass at the slope's edge stand loose above the ground. The second looks along the slope: a patch of ground meets the grass at a hard straight seam, and a ledge juts out where the slope bends.
- #56 **The station tunnel's vault pokes through its arch** (report `2026-12-30-16-00-38`, station, clear, near (171, 12, −424)). Geir: "geometry pokes out". Above a train in the tunnel, the brick vault cuts through the stone arch ring beside it.
- #57 **Market stalls are too square** (report `2026-12-30-16-03-30`, market-street, storm). Geir: "market stalls are too square, the roof doesn't fit. The entire stall could be reworked in AAA quality. And placeholder storekeepers could be replaced with actual characters." The picture shows a box stall whose sloped awning overhangs its frame, with a blocky storekeeper behind the counter.
- #48 **Swing from large trees** (report `2026-12-30-15-24-27`, hillside, clear). Geir: "support swinging from large trees. This could also make it easier to get around in the hillsides where there are no other things to grab from".
- #47 **Close trees aren't really beautiful** (Geir, 30 December 2026): "The trees are also not really beautiful when looked at closely. The trees and hillsides are peripheral to the main city it is true. But I still think it would be useful to do some research into creating exceptionally beautiful trees close up." Research how to make exceptionally beautiful trees close up. Noted, not started.
- #11 **Pim casts no shadow on the ground.** A full body would be nice to have. Meanwhile, a few rough shapes of Pim's body that only cast into the sun's shadow would give a rough shadow that points the right way.
- #13 **Swing from the ladder in the tunnel's vent shaft** (report `2026-12-29-23-03-48`, dusk). Replace the cross bar by letting Pim hook the ladder, at first only its low and high ends: low to swing deeper into the tunnel, high to get onto the ladder and climb. Rather than a target on the top rung, reeling in all the way might turn into a grab, which would work for other holds too. Keep the opening at the top, without its bars, so Pim can climb out. The picture looks up the shaft from the brick vault, at the bar, the ladder and the grating on top. Waits for the coming changes to how Pom hooks and grabs (Geir, 30 December 2026).
- #14 **Sound:** the roll of a train follows its speed all the way to a stop. Footsteps come through where the city is loud. The song makes more room for wheels and wind in a tunnel.

## Suggestions

Ideas from agents, for when Geir plans. Nothing here is built until he picks it.

- #45 The weir's falls (merge `25c6fe0`): beside the railing the lip foam still shows as hard-edged white dashes, and at dusk the pale green lip blends into the basin too abruptly (`sheet`, most visible about 2 s into the dusk walk). From the pier the white band at the foot is even; vary its width (`water`).
- #50 The far trees (merge `ce66009`): from 45 to 100 m the crowns look clumpier than probe N, up to a fifth darker with the sun in front and a fifth brighter with it behind; trees look a little stretched from steeply above; no wind sway, as the close trees have none; no fallback without BC3 (keep the old far crowns there if phones matter); the old far crowns are still in the `.glb` files and `hills.py`, unused.
- #53 The pull-up (merge `356f1f1`): square grips on round pipes, brief clipping as a climb starts, Pom's clearance from the eyes, and the hands in roof huts, girders and two steel rails, whose drawn edges still stand past their solids.
- #15 On a bent line, Pim's speed can still run up in a single step: one of 4,800 random throws at the city's beams reached 211 m/s near (−72, 5, −322), jumping from 41 to 58 m/s in one step while the line was slack. Jumps through solids are fixed (`4ccd136`); this run-up isn't, and its cause isn't found.
- #16 Pom's line doesn't bend around things that move, or around hills. For trains, airships and lifts (medium): each bend rides with the box it lies on, and the line needs a rule for letting go so a train can't drag Pim; lifts first, as they move slowly and straight. Hills (large): they have no edges, so the line needs its own way to rest on and slide over ground. The orchard line is better left out.
- #17 Each `hill-wood-*` model is six trees in one, and only the middle trunk is seated on the ground. On steep slopes the outer ones can still stand too high or too deep.
- #19 Neon's ranks for frame time, measured in live pairs on the M4 Mac mini at 1600 × 900. The slowest views are bound by the graphics card, with the CPU about 13 ms below them. Its first rank, coarse hillside cells in the bake, saved 0.23 ms and was [dropped](performance.md#tried-on-the-m4).
  - Close foliage handing over to canopy at 18–28 m instead of 27–44 m (`plants.draw.ts`, the `smoothstep` in `paint.ts`): 0.2–1.4 ms. Risk: silhouettes soften or pop.
  - Ambient occlusion with 8 taps and a clamped radius, and the lamp halos at half size (`STEAM_AND_SHADE` and `COMPOSE` in `painter.ts`): 0.8–1.1 ms in every view.
  - Bloom in 5 passes, blended in `DEVELOP`, instead of `UnrealBloomPass`'s 13: about 0.4–1.2 ms.
- #20 When Pim reels in, Pom's line sometimes grows a little instead, up to about 0.7 m, mostly with no bend in it. It happened in about 2% of random throws, on main as well as on `geir/wider-arches`.
- #21 The door and railed landing in the Lift Court's west bay can't be reached, since the lift doesn't stop at their level. Astra suggests a ladder from the court, with an opening in the rail (merge `d684c40`).
- #22 The solar sails' ribs show no cue that Pom can hook them, the mechanic's platform on each terrace mast isn't solid, and the folding sail on Graft Quay isn't filmed. A sail low and far away can be caught from a gaze just above level (Astra, merge `8fa296d`).
- #23 Rooms behind house windows end inside their houses (`3988838`), but the hall windows (`HALL`, `hall-bay`) and the plain windows in `rooms.ts` don't know where their building ends, so theirs may still run past a corner. Nobody has watched the new end walls in motion or lit dormers up close (Astra).
- #24 Falling fast and looking almost straight up, Pom skips beams more than 60° overhead (`FEEL.steepest`), so the throw in report `2026-12-30-13-06-39` still finds nothing; pressing earlier in the fall catches the truss. Astra advises keeping the rule.
- #25 Replays store moving things, beams, floats and ladders as plain list numbers, so a change that adds one earlier in its list breaks old replays the way the turning mirrors did for solids. Astra says it can wait. Report `2026-12-30-13-13-41` starts on a bent line and only replays on its own commit. The mirrors lag the sun by 4.5 s after a weather change, and Pom's line passes through them (merge `1b1b966`).
- #27 The swimmers turn like walkers, in a flat half circle with the stroke going, and a foot and a hand cross the lane ropes at the turn. Astra suggests a tucked turn with a push off the wall, and a slight wake seen from the deck (merge `5c1177e`).
- #28 In storm, seen from Market Street, the fan's gold on the water now outshines the fan, since no steam bank lies in front of it. Astra suggests softening it in heavy haze (merge `592c97c`).
- #54 The view at (−197.7, 47.8, −79.3), yaw 5.24, afternoon, with the wide lens of a fast run, took 17.3 ms live in one of five timings on the MacBook with the bake of `78ea92b`, and 14.3–15.2 ms in the other four. No before and after was timed, so no merge is tied to it.

## Tools for later

Tools Geir has chosen, each to build when its work comes up.

- #58 **A sound renderer without the browser**, the next time we listen to or edit synthetic sounds. It renders `soundtrack` in Bun with [node-web-audio-api](https://github.com/ircam-ismm/node-web-audio-api), so `capture --solo` skips the browser, the world and the wait for the graphics card: a couple of seconds instead of about 12. It must decode `shore.webm` with ffmpeg, and its filters, compressor and echo differ a little from Chrome's, so Chrome still has the last word on a sound. A test could then catch sharp sounds. Try it first: compare one solo recording with Chrome's.

## Waiting for timing and a bake

Merged changes that may cost frame time or changed the scenery, for the thread that catches up ([when to time and bake](performance.md#when-to-time-and-bake)).

Nothing waits.

## Choices to look at

Choices the lead made without Geir: one line each, with the reason and the commit. Geir removes a line when he has looked at it.

## Good to know

- The route in the README is a showcase. Its bot test must keep passing, but the work above comes first.
- [WebGPU landing](../spikes/landing/README.md) and [concrete comparison](performance.md#concrete-at-hillside-homes).
- Slowest views: the ten from `bun run capture --slowest 10`, 14.9–15.7 ms on the M3 Max MacBook with the bake of `78ea92b`, the slowest in afternoon at (−210, 63.4, −30), yaw 5.24. Timed live once each, every `--place` view took at most 14.7 ms, and the far trees' report view 4.6. One of the ten has read over 16 ms once (#54).
- Reports from the game wait in `reports/` in the main folder and move to `reports/seen/` when the lead records them above. `reports/batch/` belongs to the player. The "Report from Blend" scheduled task wakes the lead for them.
- After a pull that adds a file `serve.ts` imports, the play server can stay on the old code. Restart it if the game doesn’t load.
