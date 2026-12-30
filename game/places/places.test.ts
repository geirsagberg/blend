import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { PLACES } from ".";
import { COMMON } from "../look/surfaces";

const GAME = join(import.meta.dir, "..");
/** The lists with a line for each place. */
const LISTS = ["places/index.ts", "places/draw.ts", "capture/tours/index.ts"];
const files = [...new Bun.Glob("**/*.ts").scanSync(GAME)].filter((file) => !file.endsWith(".test.ts")).sort();
/** The files of the game that each file imports, as `find` reads them from its text. */
const importsBy = (find: (text: string) => string[]) => new Map(files.map((file) => {
  const path = join(GAME, file);
  return [file, find(readFileSync(path, "utf8")).filter((to) => to.startsWith(".")).map((to) => relative(GAME, Bun.resolveSync(to, dirname(path))))];
}));
const running = importsBy((text) => new Bun.Transpiler({ loader: "ts" }).scanImports(text).map(({ path }) => path));
/** With the imports of types, which are gone once the game runs. */
const written = importsBy((text) => [...text.matchAll(/\b(?:from|import)\s*\(?\s*"([^"]+)"/g)].map(([, to]) => to));
const placeOf = (file: string) => file.match(/^places\/([^/]+)\//)?.[1];

test("no place gives a surface a name that is already taken", () => {
  const names = [COMMON, ...PLACES.map(({ surfaces }) => surfaces ?? {})].flatMap(Object.keys);
  expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
});

test("only the lists of places import a place from outside its folder", () => {
  const crossing = files.filter((file) => !LISTS.includes(file)).flatMap((file) => written.get(file)!.filter((to) => placeOf(to) && placeOf(to) !== placeOf(file)).map((to) => `${file} imports ${to}`));
  expect(crossing).toEqual([]);
});

test("movement and the places run without anything that draws", () => {
  const cameFrom = new Map(files.filter((file) => file.startsWith("movement/") || file === "places/index.ts").map((file) => [file, ""]));
  for (const [file] of cameFrom) for (const to of running.get(file) ?? []) if (!cameFrom.has(to)) cameFrom.set(to, file);
  expect([...cameFrom].filter(([file]) => /\bdraw\.ts$/.test(file)).map(([file, from]) => `${from} imports ${file}`)).toEqual([]);
  expect(cameFrom.size).toBeGreaterThan(50);
});
