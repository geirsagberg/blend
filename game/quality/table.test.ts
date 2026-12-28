import { expect, test } from "bun:test";
import { isChange, quality } from "./table";

const heading = `# Quality

| | What | Score | Astra | Neon | Geir | Geir’s comment | Worst flaw | Next step | State |
| --: | --- | --: | --: | --: | --: | --- | --- | --- | --- |
`;
const rest = "\n\n## Sound\n\n| Other | table |\n";
const source = heading + `| 1 | A | 4 | 4 | 3.5 | | | Flat  glass | Add light | |
| 2 | B | 2 | | 2 | | | Dark | | |
| 3 | C | | | | | | Missing | | closed |
| 4 | D | | | | | | Rough | | |` + rest;

test("A priority comes before unscored and low rows while closed rows stay last", () => {
  expect(quality(source, { name: "A", state: "prioritized" })?.text).toBe(heading + `| 1 | A | 3.75 | 4 | 3.5 | | | Flat  glass | Add light | prioritized |
| 2 | D | | | | | | Rough | | |
| 3 | B | 2 | | 2 | | | Dark | | |
| 4 | C | | | | | | Missing | | closed |` + rest);
});

test("Geir's score takes precedence until he clears it", () => {
  const rated = quality(source, { name: "A", geir: 1.5 })!;
  expect(rated.rows[1]).toMatchObject({ name: "A", score: 1.5 });
  expect(quality(rated.text, { name: "A", geir: null })).toEqual(quality(source));
});

test("Removing a mark returns the row to its place among open rows", () => {
  const closed = quality(source, { name: "B", state: "closed" })!;
  expect(quality(closed.text, { name: "B", state: "" })).toEqual(quality(source));
});

test("Geir's comment is kept as he wrote it, on one line of the table", () => {
  const commented = quality(source, { name: "B", comment: " Too dark | dull,\nadd lamps " })!;
  expect(commented.text).toContain("| Too dark \\| dull, add lamps | Dark |");
  expect(quality(commented.text)!.rows.find(({ name }) => name === "B")!.comment).toBe("Too dark | dull, add lamps");
  expect(quality(commented.text, { name: "B", comment: "" })).toEqual(quality(source));
});

test("Only one valid change to a known row is accepted", () => {
  expect(quality(source, { name: "Gone", geir: 2 })).toBeNull();
  for (const geir of [1, 2.5, 5, null]) expect(isChange({ name: "A", geir })).toBe(true);
  for (const geir of [0, 1.1, 5.5, "2"]) expect(isChange({ name: "A", geir })).toBe(false);
  expect(isChange({ name: "A", state: "built" })).toBe(false);
  expect(isChange({ name: "A", state: "", geir: 2 })).toBe(false);
});
