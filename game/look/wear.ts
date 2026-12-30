// Seen from above, the streets and the terraces occupy separate halves of one map.
import { CatmullRomCurve3, DataTexture, LinearFilter, MathUtils, Vector3 } from "three";
import { PLACES } from "../places";
import type { Tools } from "../world/city";
import { dressing, props, roofs } from "../world/houses";
import { GROUND, STREET, route } from "../world/level";
import { GRATE, noise } from "../world/place";
import { lanes } from "../world/streets";
import { SURFACES } from "./surfaces";

export const WEAR = { x: -128, z: -528, wide: 320, deep: 704, scale: 4, upper: 5 };
/** The way the wind blows, from the sea into the city. */
const LEE = new Vector3(-.35, 0, .94);
const [SILT, FEET, WATER, WORK] = [0, 1, 2, 3];

export function buildWear({ solid, marks, spots, vents, rounds, treads, hollows }: Tools) {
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

  // Each wheel follows the axle around the bend. The hollows that hold rain outlast the polish on the stones.
  function cart(points: Vector3[]) {
    const path = new CatmullRomCurve3(points);
    const steps = Math.ceil(path.getLength() * 1.5);
    for (const side of [-.76, .76]) {
      let prev: Vector3 | undefined;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, p = path.getPointAt(t), dir = path.getTangentAt(t);
        p.x += dir.z * side;
        p.z -= dir.x * side;
        if (prev) {
          const fade = Math.min(1, (i - .5) / 5, (steps - i + .5) / 5);
          const press = noise(p.x * .16, p.z * .16);
          stroke(FEET, prev, p, .5 + .24 * press, fade * MathUtils.smoothstep(press, .1, .64) * 230);
          stroke(WATER, prev, p, .38 + .65 * press, fade * (40 + 215 * press * press));
        }
        prev = p;
      }
    }
  }

  const loading = props.filter(({ name }) => /^(entry-(shutter|works)|yard-(cart|crates|coal|barrels|spares))/.test(name))
    .map(({ place }) => new Vector3(0, 0, 2.5).applyMatrix4(place)).filter((p) => Math.abs(p.y - GROUND) < .3);
  for (const [cx, cz, width, depth] of lanes) {
    const across = width > depth, half = Math.max(width, depth) / 2, edge = Math.min(width, depth) / 2 - .2;
    const at = (s: number, t: number) => new Vector3(cx + (across ? t : s), GROUND, cz + (across ? s : t));
    // Through traffic on long roads. In a yard the tracks lead only to a loading bay or a stack of goods.
    if (half >= 15) {
      const spans = Math.ceil(half / 6);
      cart(Array.from({ length: spans + 1 }, (_, i) => at((noise(cx + i, cz) - .5) * edge * .55, half * (2 * i / spans - 1))));
    }
    for (const stop of loading) {
      const s = across ? stop.z - cz : stop.x - cx, t = across ? stop.x - cx : stop.z - cz;
      if (Math.abs(s) > edge + .4 || Math.abs(t) > half) continue;
      const approach = (t < 0 ? 1 : -1) * Math.min(15, half + Math.abs(t));
      cart([at(-.27 * s, t + approach), at(0, t + approach * .48), at(s * .36, t + approach * .16), stop]);
    }
    for (const side of [-1, 1]) {
      const a = at(side * edge, .4 - half), b = at(side * edge, half - .4);
      bank(a, b, .6);
      stroke(WATER, a, b, .83, 125);
      const end = at(0, side * half);
      for (const [mx, mz, mw, md] of lanes) {
        if (across === (mw > md) || Math.abs(end.x - mx) > mw / 2 + .2 || Math.abs(end.z - mz) > md / 2 + .2) continue;
        const turn = across ? mx - cx : mz - cz;
        for (const s of [-1, 1]) {
          const exit = at(s * 7, turn);
          if (Math.abs(exit.x - mx) <= mw / 2 && Math.abs(exit.z - mz) <= md / 2)
            cart([at(0, turn - side * 8), at(s * 1.5, turn - side * 1.5), exit]);
        }
      }
    }
  }
  // At the goods arches carts cross the siding and pull up at the mouth, clear of the steps.
  for (const { name, place } of props) if (name.startsWith("yard-arch")) {
    const at = (x: number, z: number) => new Vector3(x, 0, z).applyMatrix4(place).setY(GROUND);
    const mouth = at(0, -10.8), road = at(0, -23);
    const load = loading.filter((p) => Math.abs(p.z - road.z) < 5 && Math.abs(p.x - road.x) > 6 && Math.abs(p.x - road.x) < 26)
      .sort((a, b) => a.distanceToSquared(mouth) - b.distanceToSquared(mouth))[0];
    if (load) cart([load, road.clone().lerp(load, .6), at((load.x - mouth.x) * .2, -18), mouth]);
  }
  for (const { carts } of PLACES) for (const path of carts ?? []) cart(path);

  for (const at of grates) stroke(WATER, at, at, 1.5, 229);

  // Splashes and what the wind carries settle at the foot of whatever stands on the ground, most on the side away from the sea.
  // Around a pier it lies in a ring. People sweep and walk along a house, so only a narrow strip stays, and in places none.
  const decks = solid.filter(({ surface }) => surface === "terrace");
  for (const { center, half, turn, surface } of [...route, ...solid]) {
    if (surface === "rock" || surface === "sand" || surface === "hillside" || SURFACES[surface]?.trodden) continue;
    const foot = center.y - half.y, head = center.y + half.y;
    const floor = [GROUND, STREET, ...decks.filter((d) => Math.abs(d.center.x - center.x) < d.half.x && Math.abs(d.center.z - center.z) < d.half.z).map((d) => d.center.y + d.half.y)]
      .find((y) => foot < y + .3 && head > y + .4);
    if (floor === undefined) continue;
    const at = (a: number, b: number) => new Vector3(a, 0, b).applyQuaternion(turn).add(center).setY(floor);
    const [u, v] = [half.x, half.z];
    for (const [a, b] of [[at(u, -v), at(u, v)], [at(-u, v), at(u, v)], [at(-u, -v), at(-u, v)], [at(-u, -v), at(u, -v)]]) {
      const lee = a.clone().add(b).multiplyScalar(.5).sub(center).setY(0).normalize().dot(LEE);
      const house = Math.min(u, v) > 2.5;
      const wide = (house ? .5 : Math.min(1.2, .3 + .52 * Math.min(u, v))) * (1 + .3 * lee);
      const count = Math.ceil(a.distanceTo(b) / 1.6);
      for (let i = 0; i < count; i++) {
        const p = a.clone().lerp(b, i / count), q = a.clone().lerp(b, (i + 1) / count);
        const load = noise(p.x * .4, p.z * .4);
        stroke(SILT, p, q, wide * (.6 + .7 * load), house ? 250 * load * load + 50 * lee : 165 + 60 * lee);
      }
      stroke(WATER, a, b, wide * 1.25, 122);
    }
  }

  for (const { center, half, turn, surface } of [...route, ...solid]) {
    const head = center.y + half.y;
    const at = (a: number, b: number) => new Vector3(a, 0, b).applyQuaternion(turn).add(center);
    if ((surface === "stair" && Math.abs(turn.x) > .03) || surface === "bridge") {
      const a = surface === "bridge" ? half.x : 0, b = a ? 0 : half.z + 1;
      stroke(FEET, at(-a, -b), at(a, b), 1.3, 200);
      // Nobody walks along the sides of a stair, so the dirt stays there.
      if (b) for (const s of [-1, 1]) {
        const side = s * (half.x - .15);
        stroke(SILT, at(side, -b), at(side, b), .75, 215);
        stroke(WATER, at(side, -b), at(side, b), .6, 120);
      }
    }
    if (surface === "terrace" || surface === "pavement" || surface === "fan_flags") {
      const lip = surface === "pavement" ? .42 : 0;
      for (const s of [-1, 1]) {
        const u = s * (half.x + lip), v = s * (half.z + lip);
        for (const [a, b] of [[at(u, -half.z), at(u, half.z)], [at(-half.x, v), at(half.x, v)]]) {
          a.y = b.y = head;
          bank(a, b, lip ? .55 : .6);
          stroke(WATER, a, b, .79, 120);
          if (surface === "terrace") stroke(WATER, a.setY(GROUND), b.setY(GROUND), .87, 154);
        }
      }
    }
    if (surface === "terrace") stroke(FEET, at(0, -half.z), at(0, half.z), 2, 143);
    // On a pavement people keep to the middle, and step up and down over the curb.
    // Those in a hurry cut the corner of the house, close enough to rub against it.
    if (surface === "pavement") for (const s of [-1, 1]) for (const t of [-1, 1]) {
      if (noise(center.x + s * 9.1, center.z + t * 7.3) < .4) continue;
      const corner = at(s * (half.x - 1.42), t * (half.z - 1.42)).setY(head);
      for (const to of [at(s * (half.x - 1.42), t * (half.z - 3)), at(s * (half.x - 3), t * (half.z - 1.42))]) stroke(FEET, corner, to.setY(head), .5, 205);
    }
    if (surface === "pavement") for (const [inside, wide, strength] of [[.75, .75, 165], [-.05, .36, 215]]) {
      const [u, v] = [half.x - inside, half.z - inside], y = head;
      for (const s of [-1, 1]) {
        stroke(FEET, at(s * u, -v).setY(y), at(s * u, v).setY(y), wide, strength);
        stroke(FEET, at(-u, s * v).setY(y), at(u, s * v).setY(y), wide, strength);
      }
    }
  }

  for (const { from, to, wide } of rounds) stroke(FEET, from, to, wide + .45, 166);
  // Dust gathers beside a line that feet keep clear.
  for (const { from, to, wide, swept } of treads) {
    stroke(FEET, from, to, wide, 255);
    if (!swept) stroke(SILT, from, to, wide * 2.2, 255);
  }
  for (const { from, to, wide } of hollows) stroke(WATER, from, to, wide, 255);
  for (const { at, size } of vents) if (at.y < STREET + 5) stroke(WORK, at, at, Math.min(2, size), 204);
  for (const { center, half, surface } of dressing) {
    if (surface === "lead" && half.y > 1 && center.y - half.y < STREET + .5)
      stroke(WATER, center.clone().setY(GROUND), center, 1.2, 245);
  }

  // People take the straight way from one door or counter to the next, where nothing stands between them.
  const doors = [
    ...props.filter(({ name }) => name.startsWith("entry-") || name === "yard-pump").map(({ place }) => place),
    ...[...spots].filter(([name]) => /^market-street-(booth|counter|fruit|grocer)|^door-bay/.test(name)).flatMap(([, places]) => places),
  ].map((place) => new Vector3(0, 0, 2.2).applyMatrix4(place)).filter(({ y }) => y < STREET + 1);
  const walls = [...route, ...solid].filter(({ center, half, surface }) => center.y - half.y < STREET + 1 && center.y + half.y > GROUND + .6 && !SURFACES[surface]?.trodden && surface !== "rock" && surface !== "sand" && surface !== "hillside");
  const WCELL = 16;
  const wkey = (ix: number, iz: number) => ix + 4096 * iz;
  const wallGrid = new Map<number, typeof walls>();
  for (let i = 0; i < walls.length; i++) {
    const wBox = walls[i];
    const x0 = Math.floor((wBox.center.x - wBox.half.x - 1) / WCELL), x1 = Math.floor((wBox.center.x + wBox.half.x + 1) / WCELL);
    const z0 = Math.floor((wBox.center.z - wBox.half.z - 1) / WCELL), z1 = Math.floor((wBox.center.z + wBox.half.z + 1) / WCELL);
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const k = wkey(ix, iz);
      let list = wallGrid.get(k);
      if (!list) wallGrid.set(k, (list = []));
      list.push(wBox);
    }
  }
  const seenWall = new Set<typeof walls[number]>();
  const open = (a: Vector3, b: Vector3) => {
    const steps = Math.ceil(a.distanceTo(b));
    const minX = Math.min(a.x, b.x) - 1, maxX = Math.max(a.x, b.x) + 1;
    const minZ = Math.min(a.z, b.z) - 1, maxZ = Math.max(a.z, b.z) + 1;
    const near: typeof walls = [];
    seenWall.clear();
    for (let iz = Math.floor(minZ / WCELL); iz <= Math.floor(maxZ / WCELL); iz++)
      for (let ix = Math.floor(minX / WCELL); ix <= Math.floor(maxX / WCELL); ix++) {
        const list = wallGrid.get(wkey(ix, iz));
        if (!list) continue;
        for (let j = 0; j < list.length; j++) {
          const wb = list[j];
          if (wb.center.x + wb.half.x > minX && wb.center.x - wb.half.x < maxX && wb.center.z + wb.half.z > minZ && wb.center.z - wb.half.z < maxZ && wb.center.y + wb.half.y > a.y + .5 && wb.center.y - wb.half.y < a.y + 1.5 && !seenWall.has(wb)) {
            seenWall.add(wb);
            near.push(wb);
          }
        }
      }
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = a.x + (b.x - a.x) * t, pz = a.z + (b.z - a.z) * t;
      for (let j = 0; j < near.length; j++) {
        const wb = near[j];
        if (Math.abs(px - wb.center.x) < wb.half.x + .4 && Math.abs(pz - wb.center.z) < wb.half.z + .4) return false;
      }
    }
    return true;
  };
  doors.forEach((a, i) => {
    const next = doors.filter((b, k) => k !== i && Math.abs(b.y - a.y) < .5 && b.distanceToSquared(a) < 26 * 26 && b.distanceToSquared(a) > 9)
      .sort((p, q) => p.distanceToSquared(a) - q.distanceToSquared(a)).slice(0, 5).filter((b) => open(a, b)).slice(0, 2);
    for (const b of next) {
      const bend = b.clone().sub(a).applyAxisAngle(new Vector3(0, 1, 0), Math.PI / 2).multiplyScalar(.12 * (noise(a.x, b.z) - .5));
      let prev = a;
      for (let k = 1; k <= 8; k++) {
        const p = a.clone().lerp(b, k / 8).addScaledVector(bend, Math.sin(k / 8 * Math.PI));
        stroke(FEET, prev, p, .95, 130 + 70 * noise(p.x * .3, p.z * .3));
        prev = p;
      }
    }
  });

  // Waves wash the edge, and ropes and boots polish it around the bollards.
  for (const { center, half, surface } of solid) {
    const at = (x: number, z: number) => new Vector3(center.x + x, center.y + half.y, center.z + z);
    if (surface === "harbor_iron" && Math.abs(center.y - half.y - STREET) < .1) stroke(FEET, at(0, 0), at(0, 0), 1.7, 255);
    if (surface !== "setts") continue;
    const [u, v] = [half.x - .5, half.z - .5];
    for (const [a, b] of [[at(-u, -v), at(u, -v)], [at(-u, v), at(u, v)], [at(-u, -v), at(-u, v)], [at(u, -v), at(u, v)]]) {
      stroke(WATER, a, b, 1.1, 115);
      bank(a, b, .6);
    }
  }

  for (const { name, place } of props) {
    const at = (x: number, z: number) => new Vector3(x, 0, z).applyMatrix4(place);
    if (name.startsWith("entry-")) {
      stroke(FEET, at(0, .2), at(0, 2.9), 1.32, 225);
      if (/works|shutter/.test(name)) stroke(WORK, at(-.7, .3), at(.46, 2), 1.05, 165);
    } else if (name === "house-pipes" && place.elements[13] < STREET + 1) {
      stroke(WATER, at(.35, .3).setY(GROUND), at(.35, .9).setY(GROUND), .8, 215);
      stroke(SILT, at(-.4, .5).setY(GROUND), at(1, .5).setY(GROUND), .5, 170);
    } else if (/^yard-(ash|setts|planks|hose)$/.test(name)) {
      const kind = name.slice(5);
      if (kind === "ash") stroke(WORK, at(-.7, 0), at(1.1, .3), 1.4, 255);
      if (kind === "setts" || kind === "ash") stroke(SILT, at(-.7, .2), at(1.2, 0), 1.5, 215);
      if (kind === "hose") stroke(WATER, at(.2, 0), at(2.2, .3), 1.1, 255);
      stroke(FEET, at(-1.6, 1.4), at(1.6, 1.4), .8, 175);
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
    if (/-main(-mended)?$/.test(name)) {
      const span = name.startsWith("market") ? 3 : 2;
      stroke(WATER, at(-span, 0).setY(GROUND), at(span, 0), .67, 163);
    }
  }

  // On a level roof rain runs to the long edges, and along them to a drain, where silt and leaves are caught. People keep to the
  // same ways from the door, and smoke comes down in the lee of the chimneys. No street runs under a house, so its roof takes the place on the map.
  for (const { frame, wide: long, deep: across, drains, walks, smoke, wet } of roofs) {
    const at = (x: number, z: number) => new Vector3(x, 0, z).applyMatrix4(frame).setY(GROUND);
    const down = ({ x, z }: Vector3) => new Vector3(x, GROUND, z);
    for (const s of [-1, 1]) {
      const edge = s * (across / 2 - .5), count = Math.ceil(long / 1.1);
      for (let i = 0; i < count; i++) {
        const [p, q] = [i, i + 1].map((k) => at((k / count - .5) * (long - .8), edge));
        const near = Math.exp(-Math.min(...drains.map((drain) => down(drain).distanceTo(p))) / 2.6), load = noise(p.x * .37, p.z * .37);
        stroke(SILT, p, q, .25 + .35 * load + .45 * near, 90 * load + 160 * near);
        stroke(WATER, p, q, .5 + .3 * load + .5 * near, 100 + 60 * load + 90 * near);
      }
    }
    for (const [a, b] of walks) stroke(FEET, down(a), down(b), .62, 215);
    for (const from of smoke) stroke(WORK, down(from), down(from).addScaledVector(LEE, 2.4), 1.25, 215);
    for (const spot of wet) { stroke(WATER, down(spot), down(spot), 1.3, 240); stroke(SILT, down(spot), down(spot), .9, 130); }
  }

  const texture = new DataTexture(data, w * 2, h);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export const UNDERFOOT = /* glsl */ `vec2 wearDx = dFdx(vWorld.xz), wearDz = dFdy(vWorld.xz);
#if defined(TRODDEN) || KIND == 28
  float underfoot = smoothstep(.6, .8, flatN.y) * smoothstep(84., 48., away_);
  vec4 wear = vec4(0.);
  float pool = 0., dull = 0.;
  if (underfoot > 0.) {
    vec2 g_ = vWorld.xz; float soft_ = .004 + away_ * .0012;
    bool below_ = ROOFED || vWorld.y < 0.;
    wear = wearAt(vWorld, wearDx, wearDz);
    float grit = away_ > 30. || max(wear.r, wear.a) < .05 ? .5 : noise(vec3(g_ * 47., 4.)) * .5 + noise(vec3(g_ * 113., 2.)) * .5;
    float edge = max(max(wear.r, wear.g), max(wear.b, wear.a)) < .004 ? 0. : noise(vec3(g_ * 3.2, 7.)) * .6 + noise(vec3(g_ * 17., 4.)) * .4 - .5;
    float joint_ = max(smoothstep(.88, .34, dot(tone, vec3(.33))), smoothstep(.93, .8, flatN.y));
    vec4 ragged = wear + edge * min(vec4(1.), wear * 4.) * vec4(.42, .55, .41, .5);
    float trod = smoothstep(.12, .7, ragged.g) * (1. - .35 * joint_);
    // Silt fills the joints first and then closes over the stones, so its border follows the paving.
    float silt = smoothstep(.40, .52, ragged.r + .22 * joint_ - .1) * (1. - .85 * trod);
    float work = below_ ? smoothstep(.2, .6, ragged.a) : 0.;
    // Water stands first where the map leads it. The harder it rains, the higher it rises over the low ground around.
    float rise = min(1., wetness);
    #ifdef PALE_STONE
    const float HOLLOW = .56;
    #else
    const float HOLLOW = .42;
    #endif
    pool = smoothstep(.48, .60, fbm(vec3(g_ * .21, 2.)) + mix(-.36, .05, rise) + HOLLOW * ragged.b - .10 * silt) * underfoot;
    // Wheels and feet polish the stone pale and pack the joints with dust. Where nobody goes it stays dark, with moss in the joints.
    #ifdef PALE_STONE
    vec3 grown = diffuseColor.rgb * mix(vec3(1.), vec3(.62, .57, .51), trod);
    #else
    vec3 grown = diffuseColor.rgb * mix(below_ ? vec3(.76, .77, .73) : vec3(.90, .89, .84), vec3(ROOFED ? 2.1 : below_ ? 1.48 : 1.22), trod);
    grown /= mix(vec3(1.), max(tone, vec3(.25)), .45 * trod);
    #endif
    grown = mix(grown, below_ ? vec3(.036, .050, .017) : vec3(.085, .096, .040), (below_ ? .85 : .5) * joint_ * (1. - trod) * (.3 + .7 * smoothstep(.02, .4, max(ragged.b, ragged.r))));
    // Silt dries to a crust with grit in it. Coal dust makes it black.
    vec3 mud = (below_ ? vec3(.058, .053, .046) : vec3(.25, .225, .175)) * (.35 + 1.1 * grit + .5 * edge);
    if (below_) mud *= mix(1., .4, smoothstep(.58, .72, grit));
    grown = mix(grown, mud, silt * .9);
    grown = mix(grown, below_ ? vec3(.017, .016, .015) * (.6 + grit) : grown, work * (.72 + .2 * silt));
    dull = max(silt, .8 * joint_ * (1. - .7 * rise)) * underfoot;
    roughHere = mix(roughHere, .93, dull);
    roughHere += underfoot * (-.3 * work * (1. - silt) - .16 * trod);
    bumpN = normalize(mix(bumpN, flatN, .5 * underfoot * max(trod, silt)));
    if (silt > 0. && away_ < 22.) {
      vec4 east = wearAt(vWorld + vec3(.12, 0., 0.), wearDx, wearDz), south = wearAt(vWorld + vec3(0., 0., .12), wearDx, wearDz);
      bumpN = normalize(bumpN + vec3(wear.r - east.r, 0., wear.r - south.r) * 3. * silt + (vec3(grit, 0., noise(vec3(g_ * 47., 9.))) - .5) * mix(.6, .3, rise) * silt * smoothstep(22., 9., away_));
    }
    // Leaves above, and leaves and straw below, gather where the wind and the water drop them.
    if (silt > .1 && away_ < 26.) for (float layer_ = 0.; layer_ < 2.; layer_++) {
      vec2 q_ = mat2(.8, .6, -.6, .8) * g_ * (5.2 + 2.3 * layer_) + 9. * layer_; vec3 id_ = vec3(floor(q_), 61. + layer_);
      float s_ = hash(id_), a_ = s_ * 251.;
      if (s_ > 1. - silt * (below_ ? .3 : .4)) {
        vec2 b_ = mat2(cos(a_), sin(a_), -sin(a_), cos(a_)) * (fract(q_) - .5);
        float kind_ = fract(s_ * 733.);
        bool straw_ = below_ && kind_ < .64;
        float out_ = straw_ ? max(abs(b_.x) - .42, abs(b_.y) * 9. - .2) : length(b_ * vec2(1., 2.2 + 3. * abs(b_.x))) - .33;
        vec3 what_ = straw_ ? vec3(.15, .112, .055) : mix(vec3(.17, .078, .024), vec3(.105, .092, .032), fract(kind_ * 17.)) * (below_ ? .7 : 1.4);
        grown = mix(grown, what_ * (.8 + .4 * smoothstep(.0, .04, abs(b_.y))), smoothstep(.02 + soft_ * 3., -.02, out_) * smoothstep(26., 14., away_));
      }
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, grown, underfoot);
  }
#endif`;
