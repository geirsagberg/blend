import { expect, test } from "bun:test";
import { IMPOSTORS_FILE, madeOf } from "../../models/impostors/made";
import { IMPOSTORS, readImpostors } from "./impostors";

const file = readImpostors(Bun.gunzipSync(await Bun.file(IMPOSTORS_FILE).bytes()));

test("the pictures of far trees were taken of the trees as they are (if not, run `bun run impostors`)", async () => {
  expect(file.made).toBe(await madeOf());
  expect(file.trees.map(({ name }) => name)).toEqual(IMPOSTORS);
});
