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

test("Silt lies against the foot of a railway pier, and less of it out on the open paving", () => {
  const pier = city.solid.find(({ surface, center, half }) => surface === "boards" && center.y - half.y < -20 && center.y - half.y > -25 && half.y > 5 && half.x > .8)!;
  const beside = at(pier.center.x + pier.half.x + .3, pier.center.z);
  expect(beside.silt).toBeGreaterThan(60);
  expect(beside.water).toBeGreaterThan(at(pier.center.x + pier.half.x + 4, pier.center.z).water);
});

test("Wheels leave two tracks with a rougher crown between them", () => {
  const along = Array.from({ length: 40 }, (_, i) => -390 + i);
  // The middle value, since footpaths cross the lane here and there.
  const across = (x: number) => along.map((z) => at(x, z).traffic).sort((a, b) => a - b)[along.length / 2];
  const crown = across(-90), left = Math.max(...[-91.4, -91.1, -90.8, -90.5].map(across)), right = Math.max(...[-89.5, -89.2, -88.9, -88.6].map(across));
  expect(left).toBeGreaterThan(crown + 40);
  expect(right).toBeGreaterThan(crown + 40);
});
