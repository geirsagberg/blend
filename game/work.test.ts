import { afterAll, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { branchesIn, findPicture, readItems } from "./work";

const SAMPLE = `# Open work

What is in progress and what comes next.

## In progress

- **The orchards' pier ladders**, prioritized item 4: built on \`geir/reduce-pier-ladders\`, in review.
- **The pool's water**: one builder.

## Noticed in the game

What Geir notices while playing.

Prioritized:

1. **Wash Steps** (Geir, 29 December 2026). Block it out.
2. **The pool's water** (report \`2026-12-30-13-05-57\`, clear, baths).

Not prioritized:

- **Blocky grass turfs** (report \`2026-12-30-12-39-07\`, ebb).

## Suggestions

Ideas from agents.

- Neon's ranks for frame time.
  - Close foliage.
  - Bloom in 5 passes.
- A second idea.

## Waiting for timing and a bake

- The seated trees.

## Choices to look at

One line each.


## Good to know

- The route is a showcase.
`;

const reports = await mkdtemp(join(tmpdir(), "blend-reports-"));
afterAll(() => rm(reports, { recursive: true }));

test("the dashboard finds each section and its items", () => {
  const items = readItems(SAMPLE);
  const counts = ["In progress", "Prioritized", "Not prioritized", "Waiting for timing and a bake", "Suggestions", "Choices to look at"].map((name) => items.get(name)?.length);
  expect(counts).toEqual([2, 2, 1, 1, 2, 0]);
  expect(items.get("Prioritized")![0]).toBe("**Wash Steps** (Geir, 29 December 2026). Block it out.");
  expect(items.get("Suggestions")![0]).toBe("Neon's ranks for frame time.\n- Close foliage.\n- Bloom in 5 passes.");
});

test("an item in progress names the branch it is built on, but not one that was turned down", () => {
  expect(branchesIn(readItems(SAMPLE).get("In progress")![0])).toEqual(["geir/reduce-pier-ladders"]);
  expect(branchesIn("One view at a time. Turned down: the weir from the pier (`t3/the-weir`).")).toEqual([]);
});

test("a report's id finds its picture before and after the lead has recorded it", async () => {
  await Bun.write(join(reports, "seen/2026-12-30-13-05-57/picture.png"), "seen");
  await Bun.write(join(reports, "2026-12-30-12-39-07/picture.png"), "waiting");
  expect(await (await findPicture("2026-12-30-13-05-57", reports))?.text()).toBe("seen");
  expect(await (await findPicture("2026-12-30-12-39-07", reports))?.text()).toBe("waiting");
  expect(await findPicture("2026-12-30-00-00-00", reports)).toBeUndefined();
});

test("a crafted id finds nothing outside the reports", async () => {
  await Bun.write(join(reports, "picture.png"), "outside");
  for (const id of ["..", "../seen/2026-12-30-13-05-57", "2026-12-30-13-05-57/../..", "%2e%2e", ""]) expect(await findPicture(id, join(reports, "seen"))).toBeUndefined();
});
