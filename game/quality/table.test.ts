import { expect, test } from "bun:test";
import { isChange, quality } from "./table";

const heading = `# Quality

| | What | Geir | Geir’s comment | Worst flaw | Next step | State |
| --: | --- | --: | --- | --- | --- | --- |
`;
const rest = "\n\n## Sound\n\n| Other | table |\n";
const source = heading + `| 1 | A | | | Flat  glass | Add light | |
| 2 | B | 2 | | Dark | | |
| 3 | C | | | Rough | | |
| 4 | D | | | Missing | | closed |` + rest;

test("A prioritized row comes first and closed rows stay last, while the others keep their order", () => {
  expect(quality(source, { name: "C", state: "prioritized" })?.text).toBe(heading + `| 1 | C | | | Rough | | prioritized |
| 2 | A | | | Flat  glass | Add light | |
| 3 | B | 2 | | Dark | | |
| 4 | D | | | Missing | | closed |` + rest);
});

test("Geir's number is kept until he clears it", () => {
  const rated = quality(source, { name: "A", geir: 1.5 })!;
  expect(rated.rows[0]).toMatchObject({ name: "A", geir: 1.5 });
  expect(quality(rated.text, { name: "A", geir: null })).toEqual(quality(source));
});

test("Removing a mark puts the row back among the open rows", () => {
  const closed = quality(source, { name: "C", state: "closed" })!;
  expect(closed.rows.map(({ name }) => name)).toEqual(["A", "B", "C", "D"]);
  expect(quality(closed.text, { name: "C", state: "" })).toEqual(quality(source));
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
