import { expect, test } from "bun:test";
import { PLACES } from ".";
import { COMMON } from "../look/surfaces";

test("no place gives a surface a name that is already taken", () => {
  const names = [COMMON, ...PLACES.map(({ surfaces }) => surfaces ?? {})].flatMap(Object.keys);
  expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
});
