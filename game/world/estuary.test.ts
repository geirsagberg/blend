import { describe, expect, test } from "bun:test";
import { DRIFT, WAVES, breaks, currents, survey, swell } from "./estuary";

const chart = survey();
const sea = swell(chart);
const flow = currents(chart);

/** Which way the waves travel at a spot, and how many meters of open sea they cover in each meter there. */
function course(x: number, z: number) {
  const slope = (step: number) => (sea.along[WAVES.at(x, z) + step] - sea.along[WAVES.at(x, z) - step]) / 4;
  const [east, south] = [slope(1), slope(WAVES.wide)];
  return { east, south, rate: Math.hypot(east, south) };
}
/** The angle in degrees between the waves at a spot and the way straight in to the shore. */
function off(x: number, z: number, east: number, south: number) {
  const { east: a, south: b, rate } = course(x, z);
  return (Math.acos((a * east + b * south) / rate / Math.hypot(east, south)) * 180) / Math.PI;
}
const current = (field: Float32Array, x: number, z: number) => [field[DRIFT.at(x, z) * 2], field[DRIFT.at(x, z) * 2 + 1]];

describe("The swell", () => {
  test("The swell comes straight in from the open sea", () => {
    expect(off(0, -900, 0, 1)).toBeLessThan(3);
    expect(course(0, -900).rate).toBeCloseTo(1, 1);
  });

  test("The waves reach the harbor sand nearly straight on", () => {
    expect(off(20, -496, 0, 1)).toBeLessThan(20);
    expect(off(40, -492, 0, 1)).toBeLessThan(20);
  });

  test("The waves turn in towards the cliffs on both sides of the estuary", () => {
    for (const z of [-820, -780, -740]) expect(off(110, z, 1, 0)).toBeLessThan(50);
    for (const z of [-660, -640, -620]) expect(off(-84, z, -1, 0)).toBeLessThan(45);
  });

  test("The waves reach around the point into the bay under the weir, and are lower there", () => {
    expect(course(130, -550).east).toBeGreaterThan(0.8);
    expect(sea.open[WAVES.at(130, -550)]).toBeLessThan(0.6);
    expect(sea.open[WAVES.at(0, -650)]).toBeGreaterThan(0.95);
  });

  test("The waves break over the outer sand of the harbor and are low by the pier", () => {
    expect(sea.open[WAVES.at(40, -515)]).toBeGreaterThan(0.95);
    expect(sea.open[WAVES.at(40, -466)]).toBeLessThan(0.4);
  });

  test("No swell or surf gets into the pool behind the pier", () => {
    WAVES.each((x, z, i) => {
      const wet = !chart.land[Math.floor(z + 940) * WAVES.wide * 2 + Math.floor(x + 300)];
      if (wet && x > 5 && x < 75 && z > -450 && z < -430) expect(sea.open[i] + sea.beach[i]).toBe(0);
    });
  });

  test("The waves run straight down the duct of the fan works", () => {
    expect(off(-140, -545, -2, -1)).toBeLessThan(5);
  });

  test("The waves never jump, so no crest breaks off in open water", () => {
    WAVES.each((x, z, i) => {
      if (z > -540 || WAVES.isRim(i)) return;
      if (Math.abs(x) < 60) expect(course(x, z).rate).toBeLessThan(2.5);
    });
  });

  test("The waves go on past the edge of the chart without a seam", () => {
    WAVES.each((x, z, i) => {
      if (i < WAVES.wide) expect(Math.abs(sea.along[i] - z) + Math.abs(sea.across[i] - x)).toBeLessThan(0.1);
    });
  });
});

test("Spray rises along the cliff beside the fan works, never from open water", () => {
  const spots = breaks(chart, sea.wall);
  expect(spots.filter(({ x, z }) => Math.hypot(x + 90, z + 607) < 25).length).toBeGreaterThan(5);
  expect(spots.filter(({ x, z }) => Math.hypot(x, z + 700) < 40)).toEqual([]);
});

test("The cove behind the fan works is open sea up to its rocks", () => {
  for (const [x, z] of [[-83, -722], [-83, -706], [-95, -738]]) expect(chart.land[(z + 940) * WAVES.wide * 2 + x + 300]).toBe(0);
});

describe("The current", () => {
  test("The ebb runs out to sea against the waves, and the flood runs in with them", () => {
    for (const z of [-880, -780, -680]) expect(current(flow.flood, 0, z)[1]).toBeGreaterThan(0.5);
  });

  test("The ebb is stronger than the draft of the fan works out in the estuary", () => {
    expect(current(flow.steady, 0, -700)[1] - current(flow.flood, 0, -700)[1]).toBeLessThan(-0.4);
  });

  test("The fan works draw the sea in, more the closer it is", () => {
    const pull = (x: number, z: number) => Math.hypot(...(current(flow.steady, x, z) as [number, number]));
    expect(current(flow.steady, -100, -525)[0]).toBeLessThan(-1);
    expect(pull(-100, -525)).toBeGreaterThan(1.3 * pull(-30, -560));
    expect(pull(-30, -560)).toBeGreaterThan(pull(0, -700));
  });

  test("The weir pushes the water in the bay away from its wall", () => {
    expect(current(flow.steady, 145, -540)[0]).toBeLessThan(-0.3);
  });
});
