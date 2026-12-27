// Seen from above, the streets and the terraces occupy separate halves of one map.
import { DataTexture, LinearFilter, Vector3 } from "three";
import type { Tools } from "../world/city";
import { dressing, props } from "../world/houses";
import { GROUND, STREET, route } from "../world/level";
import { GRATE, noise } from "../world/place";
import { lanes } from "../world/streets";
import { SURFACES } from "./surfaces";

export const WEAR = { x: -128, z: -528, wide: 320, deep: 704, scale: 4, upper: 5 };
/** The way the wind blows, from the sea into the city. */
const LEE = new Vector3(-.35, 0, .94);
const [SILT, FEET, WATER, WORK] = [0, 1, 2, 3];

export function buildWear({ solid, marks, spots, vents, rounds }: Tools) {
  const { x, z, wide, deep, scale, upper } = WEAR;
  const w = wide * scale, h = deep * scale;
  const data = new Uint8Array(w * h * 8);

  // A stroke has a round end. Overlapping strokes keep the stronger trace.
  function stroke(channel: number, a: Vector3, b: Vector3, radius: number, strength: number) {
    const ax = (a.x - x) * scale - .5, az = (a.z - z) * scale - .5;
    const dx = (b.x - a.x) * scale, dz = (b.z - a.z) * scale;
    const inv = 1 / Math.max(.001, dx * dx + dz * dz), r = radius * scale;
    const left = Math.max(0, Math.ceil(ax + Math.min(0, dx) - r)), right = Math.min(w - 1, ax + Math.max(0, dx) + r);
    const top = Math.max(0, Math.ceil(az + Math.min(0, dz) - r)), bottom = Math.min(h - 1, az + Math.max(0, dz) + r);
    const first = channel + (a.y >= upper ? w * 4 : 0);
    for (let j = top; j <= bottom; j++) {
      for (let i = left; i <= right; i++) {
        const t = Math.min(1, Math.max(0, ((i - ax) * dx + (j - az) * dz) * inv));
        const u = i - ax - dx * t, v = j - az - dz * t;
        const amount = 1 - (u * u + v * v) / (r * r);
        const k = first + (j * w * 2 + i) * 4;
        if (amount > 0) data[k] = Math.max(data[k], strength * amount * amount);
      }
    }
  }

  const grates = marks.filter(({ cell }) => cell === GRATE).map(({ place }) => new Vector3().setFromMatrixPosition(place));
  // Water carries silt along an edge and drops it before the next grate. Far from a grate only a thin line is left, and in places none.
  function bank(a: Vector3, b: Vector3, thick: number) {
    const near = grates.filter((g) => Math.abs(g.y - a.y) < 1 && g.x > Math.min(a.x, b.x) - 7 && g.x < Math.max(a.x, b.x) + 7 && g.z > Math.min(a.z, b.z) - 7 && g.z < Math.max(a.z, b.z) + 7);
    const count = Math.ceil(a.distanceTo(b) / 1.2);
    for (let i = 0; i < count; i++) {
      const p = a.clone().lerp(b, i / count), q = a.clone().lerp(b, (i + 1) / count);
      const close = Math.exp(-Math.min(...near.map((g) => g.distanceTo(p)), 99) / 3.4);
      const load = close + (1 - close) * noise(p.x * 0.23, p.z * 0.23);
      stroke(SILT, p, q, thick * (0.45 + 0.75 * load), 80 + 175 * load);
    }
  }

  // The wheels wander a little. At a junction they fan out into the crossing road.
  for (const [cx, cz, width, depth] of lanes) {
    const across = width > depth, half = Math.max(width, depth) / 2, edge = Math.min(width, depth) / 2 - .2;
    const at = (s: number, t: number) => new Vector3(cx + (across ? t : s), GROUND, cz + (across ? s : t));
    for (const side of [-1, 1]) {
      const a = at(side * (edge - .2), .4 - half), b = at(side * (edge - .2), half - .4);
      bank(a, b, .85);
      stroke(WATER, a, b, .83, 125);
      const wheel = (t: number) => at(side * .78 + .32 * Math.sin((cx + cz + t) * .18), t);
      for (let t = -half; t < half; t += 3) {
        const p = wheel(t), q = wheel(Math.min(t + 3, half));
        stroke(FEET, p, q, .62, 150 + 100 * noise(p.x * .2, p.z * .2));
        stroke(WATER, p, q, .46, 100);
      }
      const end = at(0, side * half);
      for (const [mx, mz, mw, md] of lanes) {
        if (across === (mw > md) || Math.abs(end.x - mx) > mw / 2 + .2 || Math.abs(end.z - mz) > md / 2 + .2) continue;
        const turn = across ? mx - cx : mz - cz;
        for (const s of [-1, 1]) {
          let prev = at(0, turn - side * 6);
          for (let i = 1; i <= 5; i++) {
            const t = i / 5, next = at(s * 6 * t * t, turn - side * 6 * (1 - t) ** 2);
            if (Math.abs(next.x - mx) > mw / 2 && Math.abs(next.z - mz) > md / 2) break;
            stroke(FEET, prev, next, 1.5, 150);
            prev = next;
          }
        }
      }
    }
  }

  for (const at of grates) stroke(WATER, at, at, 1.5, 229);

  // Splashes and what the wind carries settle at the foot of whatever stands on the ground, most on the side away from the sea.
  const decks = solid.filter(({ surface }) => surface === "terrace");
  for (const { center, half, turn, surface } of [...route, ...solid]) {
    if (surface === "rock" || surface === "sand" || surface === "hillside" || SURFACES[surface]?.trodden) continue;
    const foot = center.y - half.y, head = center.y + half.y;
    const floor = [GROUND, STREET, ...decks.filter((d) => Math.abs(d.center.x - center.x) < d.half.x && Math.abs(d.center.z - center.z) < d.half.z).map((d) => d.center.y + d.half.y)]
      .find((y) => foot < y + .3 && foot > y - 4 && head > y + .4);
    if (floor === undefined) continue;
    const at = (a: number, b: number) => new Vector3(a, 0, b).applyQuaternion(turn).add(center).setY(floor);
    const [u, v] = [half.x, half.z];
    for (const [a, b] of [[at(u, -v), at(u, v)], [at(-u, v), at(u, v)], [at(-u, -v), at(-u, v)], [at(-u, -v), at(u, -v)]]) {
      const lee = a.clone().add(b).multiplyScalar(.5).sub(center).setY(0).normalize().dot(LEE);
      const wide = Math.min(1, .35 + .25 * Math.min(u, v)) * (1 + .3 * lee);
      const count = Math.ceil(a.distanceTo(b) / 1.6);
      for (let i = 0; i < count; i++) {
        const p = a.clone().lerp(b, i / count), q = a.clone().lerp(b, (i + 1) / count);
        stroke(SILT, p, q, wide * (.6 + .7 * noise(p.x * .4, p.z * .4)), 165 + 60 * lee);
      }
      stroke(WATER, a, b, wide, 95);
    }
  }

  for (const { center, half, turn, surface } of [...route, ...solid]) {
    const head = center.y + half.y;
    const at = (a: number, b: number) => new Vector3(a, 0, b).applyQuaternion(turn).add(center);
    if ((surface === "stair" && Math.abs(turn.x) > .03) || surface === "bridge") {
      const a = surface === "bridge" ? half.x : 0, b = a ? 0 : half.z + 1;
      stroke(FEET, at(-a, -b), at(a, b), 1.3, 200);
    }
    if (surface === "terrace" || surface === "pavement" || surface === "fan_flags") {
      const lip = surface === "pavement" ? .34 : 0;
      for (const s of [-1, 1]) {
        const u = s * (half.x + lip), v = s * (half.z + lip);
        for (const [a, b] of [[at(u, -half.z), at(u, half.z)], [at(-half.x, v), at(half.x, v)]]) {
          a.y = b.y = head;
          bank(a, b, lip ? .75 : .6);
          stroke(WATER, a, b, .79, 120);
          if (surface === "terrace") stroke(WATER, a.setY(GROUND), b.setY(GROUND), .87, 154);
        }
      }
    }
    if (surface === "terrace") stroke(FEET, at(0, -half.z), at(0, half.z), 2, 143);
  }

  for (const { from, to, wide } of rounds) stroke(FEET, from, to, wide + .45, 166);
  for (const { at, size } of vents) if (at.y < STREET + 5) stroke(WORK, at, at, Math.min(2, size), 204);
  for (const { center, half, surface } of dressing) {
    if (surface === "lead" && half.y > 1 && center.y - half.y < STREET + .5)
      stroke(WATER, center.clone().setY(GROUND), center, 1.2, 245);
  }

  for (const { name, place } of props) {
    const at = (x: number, z: number) => new Vector3(x, 0, z).applyMatrix4(place);
    if (name.startsWith("entry-")) {
      stroke(FEET, at(0, .2), at(0, 2.9), 1.32, 225);
      if (/works|shutter/.test(name)) stroke(WORK, at(-.7, .3), at(.46, 2), 1.05, 165);
    } else if (name.startsWith("yard-run")) {
      stroke(WATER, at(-2, .62), at(2, .62), .58, 165);
    } else if (name.startsWith("yard-") && !name.startsWith("yard-arch")) {
      const coal = name === "yard-coal", pump = name === "yard-pump";
      stroke(FEET, at(0, 1.4), at(.45, 3.3), 1.05, 188);
      stroke(WORK, at(-.56, 1), at(.48, coal ? 2.6 : 1.83), coal ? 1.9 : 1.12, coal || name === "yard-barrels" ? 255 : 138);
      if (coal) stroke(SILT, at(-1.2, 1.9), at(1.2, 1.9), 1, 255);
      if (pump) stroke(WATER, at(.7, .55), at(-.4, 2.4), 1.13, 255);
    }
  }
  for (const [name, places] of spots) for (const place of places) {
    const at = (x: number, z: number) => new Vector3(x, 0, z).applyMatrix4(place);
    if (name === "market-street-drain") {
      stroke(SILT, at(0, -.25), at(0, .72), .88, 222);
      stroke(WATER, at(0, -1.2), at(.2, 1.6), 1.62, 234);
    }
    if (/^market-street-(booth|counter|fruit|grocer)|^door-bay/.test(name)) stroke(FEET, at(0, .7), at(0, 3), 1.5, 190);
    if (name.endsWith("-main")) {
      const span = name === "market-street-main" ? 3 : 2;
      stroke(WATER, at(-span, 0).setY(GROUND), at(span, 0), .67, 163);
    }
  }

  const texture = new DataTexture(data, w * 2, h);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
