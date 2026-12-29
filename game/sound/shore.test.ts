import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { WEATHERS } from "../look/weather";
import { shoreLevel } from "./shore";
import { nearestOf } from "./sound";

const water = [new Vector3(0, 0, 0), new Vector3(500, 0, 0)];
const heard = (meters: number, sea: number) => shoreLevel(nearestOf(water, new Vector3(-meters, 0, 0), 20)[1], sea);
const decibels = (a: number, b: number) => 20 * Math.log10(a / b);

test("the shore fades all the way from the water to the city", () => {
  const walk = [0, 5, 10, 20, 40, 80, 160].map((meters) => heard(meters, 0.5));
  expect(walk).toEqual(walk.toSorted((a, b) => b - a));
  expect(decibels(walk[3], walk[0])).toBeCloseTo(-6, 1);
  expect(decibels(walk[6], walk[0])).toBeLessThan(-30);
});

test("a heavy swell is 14 decibels louder than a sea like a mirror, from anywhere", () => {
  for (const meters of [0, 30, 160]) expect(decibels(heard(meters, 1), heard(meters, 0))).toBeCloseTo(14);
});

test("a storm at the harbor is louder than its ebb", () => {
  expect(heard(5, WEATHERS.storm.sea)).toBeGreaterThan(heard(5, WEATHERS.ebb.sea));
});
