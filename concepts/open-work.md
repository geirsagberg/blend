# Open work

What is in progress and what comes next. Check Git and the running threads before you trust it. Replace lines when they change, and remove what is done.

## In progress

- **Raise the game towards its paintings**, the widest gap first, with Geir's sign-off on each place. Choose it from a sheet of every view beside its concept painting. When a view needs a concrete target, [paint a reference](art-generation.md#painting-a-reference-from-the-game) from its gray capture. `bun run capture --place all` makes the pictures, and `--gray` the gray model. The First Deck's theater is done. The next widest gaps are Wash Steps' hall, the weir from the pier, and the drop below the leap, where the main and the steam hide the lower city.

- **Arches under the other decks**, as under [the First Deck](places/first-deck/README.md), Wash Steps and the orchards: the terraces `carry` holds up in `game/world/city.ts`. The old deck at (−40, 33, −34) keeps its straight stilts, braced and patched, as [the story](story.md) says. A builder works on it.

- **Steps from the hill doors**, row 32 of [the quality table](quality.md): every villa and cottage door in the hills gets a way down to the slope. `models/hills.py` and `game/world/hills.ts`. Led from Geir's MacBook, which reviews and merges it.

## Next

Geir's reports from the game always come first.

1. **Captures share the graphics card.** Stills, sheets and clips are drawn one fixed step at a time, so they come out the same however busy the card is. Only frame times need the card alone. `capture.ts` takes the lock itself: shared for pictures, at most two at once for memory, and alone for timing. `--place` can skip its timing, and the tool shows who holds and waits for the lock. Led from the lifts thread, after the lift lanterns.
2. **No rough grain in any painting.** Repaint each concept painting that still has GPT Image's even grain, as [the art generation guide](art-generation.md#concept-paintings-and-references) says.

Then the worst flaw in [the quality table](quality.md), everywhere it occurs.

## Choices to look at

Choices the lead made without Geir: one line each, with the reason and the commit. Geir removes a line when he has looked at it.

- The theater's `stage` view keeps its camera on the first rows, so its planters don't show as in the painting. Moving it would only change the picture, not the play (f4b5d34).

## Good to know

- The route in the README is a showcase. Its bot test must keep passing, but the work above comes first.
- [WebGPU landing](../spikes/landing/README.md) and [concrete comparison](performance.md#concrete-at-hillside-homes).
- Slowest view: the weir, 15.3–16.1 ms live on the M4.
- Reports from the game wait in `reports/` in the main folder and move to `reports/seen/` when picked up. `reports/batch/` belongs to the player. The "Report from Blend" scheduled task wakes the lead for them.
- After a pull that adds a file `serve.ts` imports, the play server can stay on the old code. Restart it if the game doesn’t load.
