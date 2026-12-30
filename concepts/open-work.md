# Open work

What is in progress and what comes next. Check Git and the running threads before you trust it. Replace lines when they change, and remove what is done.

## In progress

- **Raise the game towards its concept art**, one view at a time. Geir chooses the view. [Paint a reference](art-generation.md#painting-a-reference-from-the-game) over its gray capture, and Geir approves or adjusts it before a builder builds towards it. The First Deck's theater and Wash Steps' hall are done. Turned down: the weir from the pier, whose builder added a pier with bollards and white foam (`t3/the-weir-from-the-pier-towards-its`), and the thinned steam below the leap (`t3/the-drop-below-the-leap-towards-its`, of which only the wing curtain and the sandbag are in).
- **The light well's beams**, prioritized item 3: a fix round on `geir/first-deck-light-well-beams`, for the fade between weathers and the beams in low sun.
- **Swimmers in the baths**, prioritized item 4: one builder, painting with Leonardo and modeling with Tripo.

## Noticed in the game

What Geir notices while playing, from his reports and his words. Nothing here is built until Geir prioritizes it and plans it with the lead. He may then say to go ahead on the lead's judgement. A report goes in with its folder in `reports/seen/` and one line on what its picture shows.

Prioritized:

1. **Wash Steps' washing area doesn't match the geometry of its painting at all** (Geir, 29 December 2026). Block it out and repaint it properly. Windows on a single wall that doesn't enclose the building are see-through, perhaps with a nice glass effect. Plan with Geir before anyone builds.
2. **Paint a second reference for the Lift Court, from inside it** (Geir, 30 December 2026). The view captured there had Pim's arms in it, so capture it again without them.
3. **The glare in First Deck's light well looks weird** (report `2026-12-29-23-00-13`, storm). Geir would like light beams coming down instead, in every weather where the sun can shine down the well. On the low-sun weathers, which reach the well only off its mirrors: "add all plausible beams" (Geir, 30 December 2026). The picture looks up the well, with a flat round glow on the dark brick of the house under the arches.
4. **Swimmers in the baths** (report `2026-12-29-23-05-08`, dusk). About three swimmers, made with Leonardo and Tripo: "also prioritize work on swimmers using leonardo and tripo" (Geir, 30 December 2026). The baths' README still says to leave out swimmers.

Not prioritized:

- **Pim casts no shadow on the ground.** A full body would be nice to have. Meanwhile, a few rough shapes of Pim's body that only cast into the sun's shadow would give a rough shadow that points the right way.
- **The harbor's waves** (report `2026-12-29-09-57-11`) play from the recording Geir approved, in [`shore.ts`](../game/sound/shore.ts). Geir still has to judge its level against the city and how far it leans to the side, in the harbor: `LEVEL` in `shore.ts` and the lean of 0.25 in `sound.ts`.
- **No rough grain in any painting.** Every painting [the places](places/README.md) follow has been repainted with Seedream 5.5, and [the comparison](https://geirsagberg.github.io/blend/compare/) shows each one beside its original. Geir goes through the other studies one at a time, and only those he points out are repainted.
- **The weir's waterfall looks bad** (report `2026-12-29-23-02-05`, dusk). The turned-down branch `t3/the-weir-from-the-pier-towards-its` made it somewhat better, but the weir needs a reference painting first. Geir will choose its view. Up close, the falling water is a wide, smeared ribbon that bends in an S.
- **Swing from the ladder in the tunnel's vent shaft** (report `2026-12-29-23-03-48`, dusk). Replace the cross bar by letting Pim hook the ladder, at first only its low and high ends: low to swing deeper into the tunnel, high to get onto the ladder and climb. Rather than a target on the top rung, reeling in all the way might turn into a grab, which would work for other holds too. Keep the opening at the top, without its bars, so Pim can climb out. The picture looks up the shaft from the brick vault, at the bar, the ladder and the grating on top.
- **The baths' water needs to look better** (report `2026-12-29-23-05-08`, dusk). The picture looks up through the glass floor of the pool, at bright caustic lines and lane ropes with no one in the water.
- **Sound:** the roll of a train follows its speed all the way to a stop. Footsteps come through where the city is loud. The song makes more room for wheels and wind in a tunnel. The fans of the fan works drone, and their blades beat the air as Pim passes.

## Suggestions

Ideas from agents, for when Geir plans. Nothing here is built until he picks it.

- In a few test throws, Pim still moves several meters in one step on Pom's line, at worst 730 m/s for a step (2,400 before the gliding rope, `013d06d`). Astra suggests looking into it separately, in `holdRope`.
- Pom's line doesn't bend around things that move, or around hills. For trains, airships and lifts (medium): each bend rides with the box it lies on, and the line needs a rule for letting go so a train can't drag Pim; lifts first, as they move slowly and straight. Hills (large): they have no edges, so the line needs its own way to rest on and slide over ground. The orchard line is better left out.
- Each `hill-wood-*` model is six trees in one, and only the middle trunk is seated on the ground. On steep slopes the outer ones can still stand too high or too deep.
- `digOut` in `city.ts` and the filter in `plantings.ts` seem to remove drawn trees but leave their solid trunks behind, which Pim would bump into unseen. Read in the code, not tried in the game.
- Neon's ranks for frame time, measured in live pairs on the M4 Mac mini at 1600 × 900. The slowest views are bound by the graphics card, with the CPU about 13 ms below them. Its first rank, coarse hillside cells in the bake, saved 0.23 ms and was [dropped](performance.md#tried-on-the-m4).
  - Close foliage handing over to canopy at 18–28 m instead of 27–44 m (`plants.draw.ts`, the `smoothstep` in `paint.ts`): 0.2–1.4 ms. Risk: silhouettes soften or pop.
  - Ambient occlusion with 8 taps and a clamped radius, and the lamp halos at half size (`STEAM_AND_SHADE` and `COMPOSE` in `painter.ts`): 0.8–1.1 ms in every view.
  - Bloom in 5 passes, blended in `DEVELOP`, instead of `UnrealBloomPass`'s 13: about 0.4–1.2 ms.
- When Pim reels in, Pom's line sometimes grows a little instead, up to about 0.7 m, mostly with no bend in it. It happened in about 2% of random throws, on main as well as on `geir/wider-arches`.
- The door and railed landing in the Lift Court's west bay can't be reached, since the lift doesn't stop at their level. Astra suggests a ladder from the court, with an opening in the rail (merge `d684c40`).
- In storm, seen from Market Street, the fan's gold on the water now outshines the fan, since no steam bank lies in front of it. Astra suggests softening it in heavy haze (merge `592c97c`).
- The weir's bridge meets its tunnel mouths with three steps up to each tunnel walk. The other three mouths may end their walks in the same kind of drop, which nobody has looked at.

## Waiting for timing and a bake

Merged changes that may cost frame time or changed the scenery, for the thread that catches up ([when to time and bake](performance.md#when-to-time-and-bake)).

- The seated trees and the solid pier valve (merge `ecab6bf`): 430 trees moved and nine removed, across the hills. Baked; still to time.
- The wider arches (merge `d684c40`): fewer piers and no lower arches under the First Deck, the Lift Court and the four decks in `decks.ts`, with new models for the hangers, ties and workshop bays. Neither baked nor timed.
- The fan's glow in fog and on the water (merge `592c97c`): the mist behind the blades gets the city's haze per pixel, and the sea's glow has a little more arithmetic. Shaders only, no bake needed.
- The shaft foot on Market Street and the damp patches (merge `06ed34e`): the daylight sheet is about 2% longer, and the wall shader turns its damp noise. Shaders only, no bake needed.

## Choices to look at

Choices the lead made without Geir: one line each, with the reason and the commit. Geir removes a line when he has looked at it.

- The wider arches' hanger tops are built as pinned plates, not the flared gussets in `hanging-workshops`, which read like a column head (`d35201d`).
- The fan's glow on the water reaches less far than before, so from the pier most of the glints near the viewer are gone (`1f50df3`).
- The damp patches turned on every brick, stone and concrete wall in the city, not only the pier, since they share one shader (`0512e01`).
- The swimmers: two swim lengths, one breaststroke and one freestyle, and the third rests at the end holding the edge. They wear the steam side's swimwear, since the baths stand in the lower city. Capped at 150 Leonardo and 350 Tripo credits (brief of 30 December 2026).
- The Lift Court has nine anchor plates on its inland face, one per rib, where `lifts-arches` paints six (`11bedd4`).


## Good to know

- The route in the README is a showcase. Its bot test must keep passing, but the work above comes first.
- [WebGPU landing](../spikes/landing/README.md) and [concrete comparison](performance.md#concrete-at-hillside-homes).
- Slowest views: the ten from `bun run capture --slowest 10`, 15.3–16.5 ms live on the M4 Mac mini with the bake of `8cc197d`, the slowest in afternoon at the weir (210, 27.3, −630). Every `--place` view takes at most 14.1 ms there. The mini doesn't predict the MacBook, where the ten took 16.4–17.3 ms at `63f1520`.
- Reports from the game wait in `reports/` in the main folder and move to `reports/seen/` when the lead records them above. `reports/batch/` belongs to the player. The "Report from Blend" scheduled task wakes the lead for them.
- After a pull that adds a file `serve.ts` imports, the play server can stay on the old code. Restart it if the game doesn’t load.
