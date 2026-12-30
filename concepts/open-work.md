# Open work

What is in progress and what comes next. Check Git and the running threads before you trust it. Replace lines when they change, and remove what is done.

## In progress

- **Raise the game towards its concept art**, one view at a time. Geir chooses the view. [Paint a reference](art-generation.md#painting-a-reference-from-the-game) over its gray capture, and Geir approves or adjusts it before a builder builds towards it. The First Deck's theater and Wash Steps' hall are done. Turned down: the weir from the pier, whose builder added a pier with bollards and white foam (`t3/the-weir-from-the-pier-towards-its`), and the thinned steam below the leap (`t3/the-drop-below-the-leap-towards-its`, of which only the wing curtain and the sandbag are in).
- **Turning mirrors**, prioritized item 3: Geir chose whole mirrors that follow the sun exactly, with the weather moved into the fixed step so their solids turn and replays stay exact. Turning panes in fixed frames were turned down, since their glass nearly disappears from the deck. A Neon performance pass follows if the timing needs it.
- **The fan's glow on the water**, prioritized item 4: one builder, for both the repetition and the reach.
- **The truss at the baths, the running research, ebb's sky and the orchards window**, prioritized items 5–8: one builder each. The pool's water (item 9) waits for a free builder.

## Noticed in the game

What Geir notices while playing, from his reports and his words. Nothing here is built until Geir prioritizes it and plans it with the lead. He may then say to go ahead on the lead's judgement. A report goes in with its folder in `reports/seen/` and one line on what its picture shows.

Prioritized:

1. **Wash Steps' washing area doesn't match the geometry of its painting at all** (Geir, 29 December 2026). Block it out and repaint it properly. Windows on a single wall that doesn't enclose the building are see-through, perhaps with a nice glass effect. Plan with Geir before anyone builds.
2. **Paint a second reference for the Lift Court, from inside it** (Geir, 30 December 2026). The view captured there had Pim's arms in it, so capture it again without them.
3. **Turn First Deck's mirrors towards the sun** (Geir, 30 December 2026). Asked about the beams, where the mirrors stand still set for the afternoon: "can we make them turn towards the light?"
4. **The fan's glow on the water repeats in a pattern from low angles** (report `2026-12-30-13-13-41`, ebb, harbor). Geir: "Is it feasible to remove the repetitiveness of the reflection from low angles?" Seen from the beach beside the fan, its gold on the water breaks into the same small shapes over and over. Geir also notes the glow reaches too far to the right when seen from the right (30 December 2026). Prioritized by Geir, 30 December 2026.
5. **Is the curved truss by the railway grabbable?** (report `2026-12-30-13-06-39`, clear, baths). Geir: "is this part grabbable? doesn't seem like it". Looking straight up from near the baths at a steel truss walkway that bends from a concrete pier towards the railway. Geir: "go" (30 December 2026).
6. **The running animation looks wrong when looking down** (report `2026-12-30-12-40-18`, ebb). Geir: "Running animation really doesn't look right when looking down. Do more research into other games, like mirror's edge, and FPS body mods to games like Skyrim". Looking straight down, Pim's legs stand stiff and together and the arms hang wide, with the feet far below the hands. Research first (Geir, 30 December 2026).
7. **Ebb's sky looks miscolored from the lower city** (report `2026-12-30-12-35-06`, ebb). Geir: "this weather gets a weird look when in the lower city. Not sure how to improve it. Any ideas?", and later: "It was the miscoloring of the sky, it looks polarized somehow. Probably from some shader meant to make the lower city feel darker?" The sky over a square on Market Street is a deep saturated blue with olive-green clouds around a low sun. Done when resources allow (Geir, 30 December 2026).
8. **A window's inside picture shows past the edge of its building** (report `2026-12-30-12-38-12`, ebb). Geir: "the depth shader seems to protrude past the edge of the building. Is there any way to fix this?" The room drawn behind a big arched window in the orchards reaches across the window's stone frame and the wall beside it. Done when resources allow (Geir, 30 December 2026).
9. **The pool's water looks opaque from below** (report `2026-12-30-13-05-57`, clear, baths). Geir: "The water still seems opaque. I should be able to glimpse the building behind, preferrably with some nice refraction effect". Looking up through the glass floor towards the tower beside the pool, the water is flat turquoise and hides what lies beyond its edge. Together with the older report: **The baths' water needs to look better** (report `2026-12-29-23-05-08`, dusk). The picture looks up through the glass floor of the pool, at bright caustic lines and lane ropes with no one in the water. Done when resources allow (Geir, 30 December 2026).

Not prioritized:

- **Blocky grass turfs, and a wall that should be uniform** (report `2026-12-30-12-39-07`, ebb). Flat squares of grass and dark seams lie on a terrace by the street, and the retaining wall's coping steps unevenly. Low priority, nice to have (Geir, 30 December 2026).
- **Pim casts no shadow on the ground.** A full body would be nice to have. Meanwhile, a few rough shapes of Pim's body that only cast into the sun's shadow would give a rough shadow that points the right way.
- **The harbor's waves** (report `2026-12-29-09-57-11`) play from the recording Geir approved, in [`shore.ts`](../game/sound/shore.ts). Geir still has to judge its level against the city and how far it leans to the side, in the harbor: `LEVEL` in `shore.ts` and the lean of 0.25 in `sound.ts`.
- **No rough grain in any painting.** Every painting [the places](places/README.md) follow has been repainted with Seedream 5.5, and [the comparison](https://geirsagberg.github.io/blend/compare/) shows each one beside its original. Geir goes through the other studies one at a time, and only those he points out are repainted.
- **The weir's waterfall looks bad** (report `2026-12-29-23-02-05`, dusk). The turned-down branch `t3/the-weir-from-the-pier-towards-its` made it somewhat better, but the weir needs a reference painting first. Geir will choose its view. Up close, the falling water is a wide, smeared ribbon that bends in an S.
- **Swing from the ladder in the tunnel's vent shaft** (report `2026-12-29-23-03-48`, dusk). Replace the cross bar by letting Pim hook the ladder, at first only its low and high ends: low to swing deeper into the tunnel, high to get onto the ladder and climb. Rather than a target on the top rung, reeling in all the way might turn into a grab, which would work for other holds too. Keep the opening at the top, without its bars, so Pim can climb out. The picture looks up the shaft from the brick vault, at the bar, the ladder and the grating on top. Waits for the coming changes to how Pom hooks and grabs (Geir, 30 December 2026).
- **Sound:** the roll of a train follows its speed all the way to a stop. Footsteps come through where the city is loud. The song makes more room for wheels and wind in a tunnel. The fans of the fan works drone, and their blades beat the air as Pim passes.

## Suggestions

Ideas from agents, for when Geir plans. Nothing here is built until he picks it.

- On a bent line, Pim's speed can still run up in a single step: one of 4,800 random throws at the city's beams reached 211 m/s near (−72, 5, −322), jumping from 41 to 58 m/s in one step while the line was slack. Jumps through solids are fixed (`4ccd136`); this run-up isn't, and its cause isn't found.
- Pom's line doesn't bend around things that move, or around hills. For trains, airships and lifts (medium): each bend rides with the box it lies on, and the line needs a rule for letting go so a train can't drag Pim; lifts first, as they move slowly and straight. Hills (large): they have no edges, so the line needs its own way to rest on and slide over ground. The orchard line is better left out.
- Each `hill-wood-*` model is six trees in one, and only the middle trunk is seated on the ground. On steep slopes the outer ones can still stand too high or too deep.
- `digOut` in `city.ts` and the filter in `plantings.ts` seem to remove drawn trees but leave their solid trunks behind, which Pim would bump into unseen. Read in the code, not tried in the game.
- Neon's ranks for frame time, measured in live pairs on the M4 Mac mini at 1600 × 900. The slowest views are bound by the graphics card, with the CPU about 13 ms below them. Its first rank, coarse hillside cells in the bake, saved 0.23 ms and was [dropped](performance.md#tried-on-the-m4).
  - Close foliage handing over to canopy at 18–28 m instead of 27–44 m (`plants.draw.ts`, the `smoothstep` in `paint.ts`): 0.2–1.4 ms. Risk: silhouettes soften or pop.
  - Ambient occlusion with 8 taps and a clamped radius, and the lamp halos at half size (`STEAM_AND_SHADE` and `COMPOSE` in `painter.ts`): 0.8–1.1 ms in every view.
  - Bloom in 5 passes, blended in `DEVELOP`, instead of `UnrealBloomPass`'s 13: about 0.4–1.2 ms.
- When Pim reels in, Pom's line sometimes grows a little instead, up to about 0.7 m, mostly with no bend in it. It happened in about 2% of random throws, on main as well as on `geir/wider-arches`.
- The door and railed landing in the Lift Court's west bay can't be reached, since the lift doesn't stop at their level. Astra suggests a ladder from the court, with an opening in the rail (merge `d684c40`).
- The solar sails' ribs show no cue that Pom can hook them, the mechanic's platform on each terrace mast isn't solid, and the folding sail on Graft Quay isn't filmed. A sail low and far away can be caught from a gaze just above level (Astra, merge `8fa296d`).
- The orchards' pier ladder climbs 48 m without a rest. Astra suggests a rest platform if Geir wants to revisit it (merge `dde1cb8`).
- The swimmers turn like walkers, in a flat half circle with the stroke going, and a foot and a hand cross the lane ropes at the turn. Astra suggests a tucked turn with a push off the wall, and a slight wake seen from the deck (merge `5c1177e`).
- In storm, seen from Market Street, the fan's gold on the water now outshines the fan, since no steam bank lies in front of it. Astra suggests softening it in heavy haze (merge `592c97c`).
- The weir's bridge meets its tunnel mouths with three steps up to each tunnel walk. The other three mouths may end their walks in the same kind of drop, which nobody has looked at.

## Waiting for timing and a bake

Merged changes that may cost frame time or changed the scenery, for the thread that catches up ([when to time and bake](performance.md#when-to-time-and-bake)).

- The seated trees and the solid pier valve (merge `ecab6bf`): 430 trees moved and nine removed, across the hills. Baked; still to time.
- The wider arches (merge `d684c40`): fewer piers and no lower arches under the First Deck, the Lift Court and the four decks in `decks.ts`, with new models for the hangers, ties and workshop bays. Neither baked nor timed.
- The fan's glow in fog and on the water (merge `592c97c`): the mist behind the blades gets the city's haze per pixel, and the sea's glow has a little more arithmetic. Shaders only, no bake needed.
- The sunbeams down First Deck's light well (merge `d1ac698`): beams drawn as volumes in the half-size steam picture, up to 20 samples a pixel, now in every weather with sun, and a light on the square that reaches 31 m. Tracing the mirrors adds about 65 ms to loading. No bake needed.
- The ghost sign on Market Street (merge `c37cb38`): one plane, a shader variant and a 406 kB texture. Time the report view, and watch it for flicker in motion and from far away. No bake needed.
- The orchards' cable way (merge `3e2055a`): the A-frame model grew from 178 to 222 kB, so it needs a bake. The line's collision now sweeps the whole move in short steps, but only for moves longer than 0.34 m.
- One ladder of nine kept on the orchards' piers, with a landing and a drain hopper (merge `dde1cb8`): the scenery changed, so it needs a bake. Less was added than removed.
- The swimmers in the baths (merge `5c1177e`): three skinned people, up to six extra animated draws of about 16,000 triangles within 14 m, light bending worked out per vertex, and longer pose tables for everyone. Time the report view under the pool and the deck by the boilerman. No bake needed.
- The shaft foot on Market Street and the damp patches (merge `06ed34e`): the daylight sheet is about 2% longer, and the wall shader turns its damp noise. Shaders only, no bake needed.

## Choices to look at

Choices the lead made without Geir: one line each, with the reason and the commit. Geir removes a line when he has looked at it.



## Good to know

- The route in the README is a showcase. Its bot test must keep passing, but the work above comes first.
- [WebGPU landing](../spikes/landing/README.md) and [concrete comparison](performance.md#concrete-at-hillside-homes).
- Slowest views: the ten from `bun run capture --slowest 10`, 15.3–16.5 ms live on the M4 Mac mini with the bake of `8cc197d`, the slowest in afternoon at the weir (210, 27.3, −630). Every `--place` view takes at most 14.1 ms there. The mini doesn't predict the MacBook, where the ten took 16.4–17.3 ms at `63f1520`.
- Reports from the game wait in `reports/` in the main folder and move to `reports/seen/` when the lead records them above. `reports/batch/` belongs to the player. The "Report from Blend" scheduled task wakes the lead for them.
- After a pull that adds a file `serve.ts` imports, the play server can stay on the old code. Restart it if the game doesn’t load.
