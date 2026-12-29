import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { city } from "../world/city";
import { roofs } from "../world/houses";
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

test("The walk through the lane of the First Deck leaves the street underneath unworn", () => {
  expect(at(2.6, 20, true).traffic).toBeGreaterThan(100);
  expect(at(2.6, 20).traffic).toBe(0);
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
  // Cross the road where the carts pass the mills, before the footpath cuts across it.
  for (const [x, z] of [[-89.5, -376], [-89.75, -374]]) {
    const crown = at(x, z).traffic;
    expect(at(x - .75, z).traffic).toBeGreaterThan(crown + 40);
    expect(at(x + .75, z).traffic).toBeGreaterThan(crown + 40);
  }
});

test("The cart tracks bend towards the last fishing boat and fade at the landing", () => {
  for (const [x, z] of [[61, -451.95], [64, -452.7]]) {
    const crown = at(x, z).traffic;
    expect(at(x, z - .75).traffic).toBeGreaterThan(crown + 40);
    expect(at(x, z + .75).traffic).toBeGreaterThan(crown + 40);
  }
  expect(at(68, -454.75).traffic).toBeLessThan(20);
  expect(at(68, -453.25).traffic).toBeLessThan(20);
});

test("A level roof is worn on the way from its door, sooty beside its chimneys and silted up at its drains", () => {
  for (const { walks, smoke, drains, frame } of roofs) {
    for (const [a, b] of walks) expect(at((a.x + b.x) / 2, (a.z + b.z) / 2).traffic).toBeGreaterThan(100);
    for (const { x, z } of smoke) expect(at(x, z).work).toBeGreaterThan(100);
    const middle = new Vector3().setFromMatrixPosition(frame), open = at(middle.x, middle.z).silt;
    expect(drains.filter(({ x, z }) => at(x, z).silt > open).length).toBeGreaterThan(0);
  }
});
