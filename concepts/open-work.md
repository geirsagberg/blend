# Open work

What is in progress and what comes next. Check Git and the running threads before you trust it. Replace lines when they change, and remove what is done.

## In progress

- **Repaint the city**, one place at a time, with Geir's sign-off on each. Next is the place whose painting falls furthest below Hillside Homes. Choose it from a sheet of all paintings side by side, which Geir looks at once. Follow [the method](art-generation.md#repainting-a-place-so-that-it-fits-the-game), and correct the geometry in the game too.

## Next

Geir's reports from the game always come first.

1. **The First Deck's lifts move.** The cages ride between the street and the deck, and Pim can ride them.
2. **Arches under the other decks**, as under [the First Deck](places/first-deck/README.md), Wash Steps and the orchards. One older deck keeps its straight stilts, such as the one near (−40, 33, −34), with a reason in [the story](story.md).

Then the worst flaw in [the quality table](quality.md), everywhere it occurs.

## Good to know

- The route in the README is a showcase. Its bot test must keep passing, but the work above comes first.
- [WebGPU landing](../spikes/landing/README.md) and [concrete comparison](performance.md#concrete-at-hillside-homes).
- Slowest view: the weir, 15.3–16.1 ms live on the M4.
- Reports from the game wait in `reports/` in the main folder and move to `reports/seen/` when picked up. `reports/batch/` belongs to the player. A scheduled task wakes the leading thread for them, so point it at the new thread when the lead changes.
- After a pull that adds a file `serve.ts` imports, the play server can stay on the old code. Restart it if the game doesn’t load.
