# Open work

What is in progress and what comes next. Check Git and the running threads before you trust it. Replace lines when they change, and remove what is done.

## In progress

- **Raise the game towards its paintings**, the widest gap first, with Geir's sign-off on each place. Choose it from a sheet of every view beside its concept painting. When a view needs a concrete target, [paint a reference](art-generation.md#painting-a-reference-from-the-game) from its gray capture. `bun run capture --place all` makes the pictures, and `--gray` the gray model. The First Deck's theater is done. The next widest gaps are Wash Steps' hall, the weir from the pier, and the drop below the leap, where the main and the steam hide the lower city.

- **Arches under the other decks**, as under [the First Deck](places/first-deck/README.md), Wash Steps and the orchards: the terraces `carry` holds up in `game/world/city.ts`. The old deck at (−40, 33, −34) keeps its straight stilts, braced and patched, as [the story](story.md) says. A builder works on it.

- **The Lift Court at full quality**, right behind the start: built from [its reference](places/first-deck/reference/lifts.webp), with the brick winding house, attendants' booths, goods for the theater and a cart way between raised kerbs. A builder works on it, led from the lifts thread.

- **Captures share the graphics card.** Pictures share the capture lock, at most two at once for memory, and frame times take it alone. The capture tool shows the queue. A builder works on it, led from the lifts thread.

## Next

Geir's reports from the game always come first.

1. **No rough grain in any painting.** Repaint each concept painting that still has GPT Image's even grain, as [the art generation guide](art-generation.md#concept-paintings-and-references) says.

Then the worst flaw in [the quality table](quality.md), everywhere it occurs.

## Waiting for timing and a bake

Merged changes that may cost frame time or changed the scenery, for the thread that catches up ([when to time and bake](performance.md#when-to-time-and-bake)).

## Choices to look at

Choices the lead made without Geir: one line each, with the reason and the commit. Geir removes a line when he has looked at it.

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
