import { expect, test } from "bun:test";
import { city } from "../world/city";
import { buildWear, WEAR } from "./wear";

const { data, width } = buildWear(city).image as { data: Uint8Array; width: number };
function at(x: number, z: number, terrace = false) {
  const i = Math.floor((x - WEAR.x) * WEAR.scale) + (terrace ? width / 2 : 0);
  const j = Math.floor((z - WEAR.z) * WEAR.scale);
  const k = (j * width + i) * 4;
  return { silt: data[k], traffic: data[k + 1], water: data[k + 2], work: data[k + 3] };
}

test("Silt gathers along the gutter and is deepest at the grate", () => {
  const gutter = at(-94.8, -380);
  expect(gutter.silt).toBeGreaterThan(at(-90, -380).silt);
  expect(at(-94.8, -388).silt).toBeGreaterThan(gutter.silt);
  expect(at(-94.8, -388).water).toBeGreaterThan(gutter.water);
});

test("The walk on the starting terrace leaves the street underneath unworn", () => {
  expect(at(3.6, -4, true).traffic).toBeGreaterThan(100);
  expect(at(3.6, -4).traffic).toBe(0);
});

test("Coal spills in front of the bunker and stays off the deck above", () => {
  expect(at(-91, -231.9).work).toBeGreaterThan(180);
  expect(at(-91, -231.9, true).work).toBe(0);
});
