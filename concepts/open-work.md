# Open work

What is in progress and what comes next. Check Git and the running threads before you trust it. Replace lines when they change, and remove what is done.

## In progress

- **Raise the game towards its concept art**, one view at a time. Geir chooses the view. [Paint a reference](art-generation.md#painting-a-reference-from-the-game) over its gray capture, and Geir approves or adjusts it before a builder builds towards it. The First Deck's theater and Wash Steps' hall are done. Turned down: the weir from the pier, whose builder added a pier with bollards and white foam (`t3/the-weir-from-the-pier-towards-its`), and the thinned steam below the leap (`t3/the-drop-below-the-leap-towards-its`, of which only the wing curtain and the sandbag are in).

## Noticed in the game

What Geir notices while playing, from his reports and his words. Nothing here is built until Geir prioritizes it and plans it with the lead. He may then say to go ahead on the lead's judgement. A report goes in with its folder in `reports/seen/` and one line on what its picture shows.

Prioritized:

1. **Wash Steps' washing area doesn't match the geometry of its painting at all** (Geir, 29 December 2026). Block it out and repaint it properly. Windows on a single wall that doesn't enclose the building are see-through, perhaps with a nice glass effect. Plan with Geir before anyone builds.
2. **The arches that hold up the decks are too many, and block a lot of the city** (Geir, 29 December 2026). Geir, 30 December 2026: "The problem now is that the pillars are too numerous and create a claustrophobic inner city. I think removing the half-height arches will help create space, and doubling the width of the arches. Where there are three arches I guess two will do instead." The First Deck's theater and the rest of its raised strip are the main culprit, then the four decks in `decks.ts`. The piers keep their thickness. Wash Steps will be repainted and rebuilt in a separate job, so do whatever is easiest there. Fix the arches first, then decide what that means for the houses and chimneys beneath: the house at (72, 34) and the chimney rings near (−49, −175) and (44, −13) went when the arches were built (dbb21c1). At the deck at (52, −26) one wide arch replaces the two bays. The workshops stand behind it in the inland half, the truss lands on their seaward wall, and Pim swings out through the seaward half (Geir, 30 December 2026). Geir: "as part of the arches, reblocking and repainting is probably the right move". Geir approved the block-out (`0f15f96`). Geir, 30 December 2026: "Don't wait for my approval for the repaintings but go ahead and build them. I give you permission to fully publish the result if the reviewers agree it's high quality." Four references are painted in `concepts/places/first-deck/reference/` (`5c7f664`): `street`, `hanging-workshops`, `lifts-inside` and `lifts-arches`; `lifts` stays as it was (Geir). The build is on `geir/wider-arches` at `d35201d`, with main and the new rope code merged in; all 22 tours fly as before. Review material is in `~/Movies/Blend/2026-12-30-wider-arches/` on the Mac mini. Astra passed five of seven findings after one fix round, but not these, so it is not merged: the door and railed landing in the Lift Court's west bay can't be reached, since the lift doesn't stop there (Astra: a ladder from the court with an opening in the rail); and in the light well, a swing out under the single ring hits the underside of the hall floor and drops from 31 to 9 m/s, so main's check that Pim comes back in at over 20 m/s is left out. Astra: the ring's new place and the test's start 2.2 m higher changed the swing, so it is a loss against main.
3. **Paint a second reference for the Lift Court, from inside it** (Geir, 30 December 2026). The view captured there had Pim's arms in it, so capture it again without them.

Not prioritized:

- **Pim casts no shadow on the ground.** A full body would be nice to have. Meanwhile, a few rough shapes of Pim's body that only cast into the sun's shadow would give a rough shadow that points the right way.
- **The harbor's waves** (report `2026-12-29-09-57-11`) play from the recording Geir approved, in [`shore.ts`](../game/sound/shore.ts). Geir still has to judge its level against the city and how far it leans to the side, in the harbor: `LEVEL` in `shore.ts` and the lean of 0.25 in `sound.ts`.
- **No rough grain in any painting.** Every painting [the places](places/README.md) follow has been repainted with Seedream 5.5, and [the comparison](https://geirsagberg.github.io/blend/compare/) shows each one beside its original. Geir goes through the other studies one at a time, and only those he points out are repainted.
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
- The weir's bridge meets its tunnel mouths with three steps up to each tunnel walk. The other three mouths may end their walks in the same kind of drop, which nobody has looked at.

## Waiting for timing and a bake

Merged changes that may cost frame time or changed the scenery, for the thread that catches up ([when to time and bake](performance.md#when-to-time-and-bake)).

- The seated trees and the solid pier valve (merge `ecab6bf`): 430 trees moved and nine removed, across the hills. Baked; still to time.

## Choices to look at

Choices the lead made without Geir: one line each, with the reason and the commit. Geir removes a line when he has looked at it.

- The wider arches' hanger tops are built as pinned plates, not the flared gussets in `hanging-workshops`, which read like a column head (`d35201d`).
- The Lift Court has nine anchor plates on its inland face, one per rib, where `lifts-arches` paints six (`11bedd4`).


## Good to know

- The route in the README is a showcase. Its bot test must keep passing, but the work above comes first.
- [WebGPU landing](../spikes/landing/README.md) and [concrete comparison](performance.md#concrete-at-hillside-homes).
- Slowest views: the ten from `bun run capture --slowest 10`, 15.3–16.5 ms live on the M4 Mac mini with the bake of `8cc197d`, the slowest in afternoon at the weir (210, 27.3, −630). Every `--place` view takes at most 14.1 ms there. The mini doesn't predict the MacBook, where the ten took 16.4–17.3 ms at `63f1520`.
- Reports from the game wait in `reports/` in the main folder and move to `reports/seen/` when the lead records them above. `reports/batch/` belongs to the player. The "Report from Blend" scheduled task wakes the lead for them.
- After a pull that adds a file `serve.ts` imports, the play server can stay on the old code. Restart it if the game doesn’t load.
