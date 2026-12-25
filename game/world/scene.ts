// Dresses the level: white Saltcourt in the sun above, the lamplit streets below, and the trains that join them.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LAMPS, SHAFTS } from "../look/light";
import { paint, shared } from "../look/paint";
import { type Box, CARS, FIRST_CAR, STEAM, STREET, TRACK_LENGTH, TRAINS, alongTrack, beams, placeCar, solids } from "./level";
import { type Spot, load, matrixAt, scatter } from "./models";

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const AMBER = [1, 0.52, 0.2];
const ROSE = [1, 0.22, 0.38];
const AQUA = [0.16, 0.78, 0.76];
export type Lamp = { at: THREE.Vector3; reach: number; color: THREE.Vector3 };

const boxGeometry = ({ center, half }: Box) => new THREE.BoxGeometry(half.x * 2, half.y * 2, half.z * 2).translate(center.x, center.y, center.z);

const track = Array.from({ length: Math.round(TRACK_LENGTH / 6) }, (_, i) => {
  const at = alongTrack(i * 6, new THREE.Vector3());
  return { at, next: alongTrack(i * 6 + 6, new THREE.Vector3()) };
});
const clearOfTrack = (x: number, z: number, gap: number) => track.every(({ at }) => Math.hypot(at.x - x, at.z - z) > gap);

export async function buildWorld() {
  const world = new THREE.Scene();
  const above = new THREE.Group();
  const below = new THREE.Group();
  const both = new THREE.Group();
  world.add(above, below, both);
  const roll = random(5);
  const lamps: Lamp[] = [];
  const light = (x: number, y: number, z: number, reach: number, color: number[], power = 1) =>
    lamps.push({ at: new THREE.Vector3(x, y, z), reach, color: new THREE.Vector3(...color).multiplyScalar(power) });

  const spots = new Map<THREE.Group, Map<string, THREE.Matrix4[]>>([above, below, both].map((g) => [g, new Map()]));
  const place = (group: THREE.Group, name: string, matrix: THREE.Matrix4) => {
    const names = spots.get(group)!;
    names.set(name, [...(names.get(name) ?? []), matrix]);
  };
  const put = (group: THREE.Group, name: string, spot: Spot) => place(group, name, matrixAt(spot));

  // What Pim can touch is drawn from the same boxes that stop them.
  const fixed = solids.slice(0, FIRST_CAR);
  const draw = (group: THREE.Group, name: string, boxes: Box[], color: string) => {
    const mesh = new THREE.Mesh(mergeGeometries(boxes.map(boxGeometry)), paint(name, { color: new THREE.Color(color), grain: 0.35 }));
    group.add(mesh);
  };
  const of = (...surfaces: string[]) => fixed.filter((b) => surfaces.includes(b.surface));
  draw(above, "terrace", of("terrace", "wall", "planter"), "#fbf5e9");
  draw(above, "pitch", of("pitch"), "#fbf5e9");
  draw(below, "street", of("street", "stop"), "#4b5470");
  draw(both, "tower", of("tower"), "#ffffff");

  // ---------------------------------------------------------------- above
  for (const box of of("planter")) {
    const { x, z } = box.center;
    const y = box.center.y + box.half.y;
    put(above, "garden-tree", { x, y, z: z + 0.8, turn: z, scale: 0.62 + 0.2 * roll() });
  }
  const people = crowd(roll);
  for (const [x, y, z] of [[5.8, 40, 7], [-5, 40, -13], [11, 40, -12], [-6.8, 39, -44], [5.5, 41, -56]]) people.gather(x, y, z);
  people.match(0, 38, -84);
  put(above, "goal", { x: 11.4, y: 38, z: -84, turn: Math.PI / 2 });
  put(above, "goal", { x: -11.4, y: 38, z: -84, turn: -Math.PI / 2 });
  for (const [x, y, z, turn] of [[0, 45.2, -17.5, 0.12], [1, 44.6, -40, -0.2], [-1, 46.4, -60.5, 0.1]]) put(above, "washing", { x, y, z, turn, scale: 1.45 });
  for (const [x, y, z] of [[-8.8, 45.2, -16.5], [8.6, 45.2, -18.6], [-7.6, 44.6, -41.8], [9.6, 44.6, -38.2]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 6, 8).translate(x, y - 3, z), paint("post", { color: new THREE.Color("#f3ece0") }));
    above.add(post);
  }

  // The solar city stands in the steam like an archipelago.
  const near: [string, number, number, number, number, number][] = [
    ["tower-funnel", -34, 33, -22, 0.4, 1], ["tower-discs", 42, 26, -8, 1, 1], ["tower-loop", -44, 18, -78, 0.5, 1.15],
    ["tower-funnel", 34, 26, -98, 2, 0.8], ["tower-discs", -34, 24, -132, 2.2, 0.95], ["tower-funnel", 48, 44, -176, 1, 1.15],
    ["tower-loop", 34, 16, -232, -0.5, 1.2], ["tower-discs", -46, 20, -214, 0, 1.1], ["tower-funnel", -26, 38, 40, 0, 0.9], ["tower-loop", 6, 16, -330, 0.15, 1.7],
  ];
  for (const [name, x, y, z, turn, scale] of near) put(above, name, { x, y, z, turn, scale });
  put(above, "solar-fan", { x: -34, y: 33.5, z: -22, turn: -0.5, scale: 1.25 });
  put(above, "solar-fan", { x: 48, y: 44, z: -176, turn: 0.4, scale: 1.8 });
  put(above, "solar-fan", { x: 34, y: 26.5, z: -98, turn: 0.5, scale: 1.1 });
  put(above, "solar-fan", { x: -26, y: 38, z: 40, turn: -2.4, scale: 1.2 });
  put(above, "solar-fan", { x: 13, y: 40, z: -19, turn: 0.35, scale: 0.72 });
  put(above, "solar-fan", { x: -31, y: 22, z: -66, turn: -0.5, scale: 1.3 });
  const kinds = ["tower-funnel", "tower-discs", "tower-funnel", "tower-loop"];
  for (let i = 0; i < 90; i++) {
    const angle = roll() * Math.PI * 2;
    const far = 150 + roll() ** 0.8 * 620;
    const x = Math.sin(angle) * far;
    const z = -120 - Math.cos(angle) * far;
    if ((Math.abs(x) < 34 + (-z - 300) * 0.06 && z < 60 && z > -900) || !clearOfTrack(x, z, 34)) continue;
    const name = kinds[i % 4];
    const scale = 1 + roll() * 1.5;
    const y = name === "tower-funnel" ? 24 + roll() * 46 * scale : name === "tower-loop" ? 14 : 16 + roll() * 20;
    put(above, name, { x, y, z, turn: roll() * 6, scale });
    if (name === "tower-funnel" && roll() < 0.75) put(above, "solar-fan", { x, y, z, turn: Math.atan2(x, -z) * -0.4, scale: scale * (1.1 + roll() * 0.7) });
  }

  // ---------------------------------------------------------------- beams and rails
  beams.forEach(({ a, b }) => {
    const group = a.y > STEAM + 2 ? above : below;
    const along = b.clone().sub(a);
    const length = along.length();
    const bays = Math.round(length / 4);
    const turn = Math.atan2(-along.z, along.x);
    for (let i = 0; i < bays; i++) {
      const at = a.clone().addScaledVector(along, (i + 0.5) / bays);
      place(group, "beam-bay", matrixAt({ x: at.x, y: at.y, z: at.z, turn }).scale(new THREE.Vector3(length / bays / 4, 1, 1)));
    }
    for (const end of [a, b]) {
      if (group === above) put(above, "pier", { x: end.x, y: end.y + 1, z: end.z, turn });
      else for (const k of [0.2, 0.5, 0.8]) light(THREE.MathUtils.lerp(a.x, b.x, k), a.y - 0.6, THREE.MathUtils.lerp(a.z, b.z, k), 15, AMBER, 0.5);
    }
  });
  track.forEach(({ at, next }, i) => {
    const m = new THREE.Matrix4().lookAt(next, at, new THREE.Vector3(0, 1, 0)).multiply(new THREE.Matrix4().makeRotationY(Math.PI));
    const middle = at.clone().add(next).multiplyScalar(0.5);
    const group = Math.abs(middle.y - STEAM) < 3 ? both : middle.y > STEAM ? above : below;
    place(group, "rail-bay", m.setPosition(middle));
    if (i % 7 === 0 && at.y > STREET + 4) put(group, "pier", { x: at.x, y: at.y - 1.9, z: at.z, turn: Math.atan2(next.x - at.x, next.z - at.z) });
  });

  // ---------------------------------------------------------------- below
  const stalls = ["stall-red", "stall-gold", "stall-purple"];
  for (const [i, box] of of("stall").entries()) {
    const { x, z } = box.center;
    const inward = x < -5 ? Math.PI / 2 : -Math.PI / 2;
    put(below, stalls[i % 3], { x, y: STREET, z, turn: inward + Math.PI });
    light(x + (x < -5 ? 2.4 : -2.4), STREET + 2.3, z, 13, [AMBER, AMBER, ROSE][i % 3], 0.95);
    people.gather(x + (x < -5 ? 5.4 : -5.2), STREET, z + 3 + roll() * 5);
  }
  for (let i = 0; i < 16; i++) people.gather(-6 + roll() * 13, STREET, -152 - i * 14);
  for (const [x, y, z, scale] of [[-19.5, -9, -186, 1], [-20, -13.5, -199, 0.8], [-19.5, -7, -262, 1.1], [-20, -13, -276, 0.85], [33.5, -4, -222, 0.9]]) {
    put(below, "bath", { x, y, z, scale });
    light(x + (x < 0 ? 2 : -2), y + 1.5, z, 17, AQUA, 0.85);
  }
  const rotors: { at: THREE.Vector3; turn: number; scale: number }[] = [];
  for (const [x, y, z, turn, scale] of [[-8, -7, -402, 0, 1.7], [-19.6, -5, -226, Math.PI / 2, 0.75], [33.4, -6, -262, -Math.PI / 2, 0.85], [-19.6, -4, -318, Math.PI / 2, 0.95], [40, -8, -140, -0.7, 1.2]]) {
    put(below, "turbine", { x, y, z, turn, scale });
    rotors.push({ at: new THREE.Vector3(x, y, z), turn, scale });
    light(x + Math.sin(turn) * 4 * scale, y, z + Math.cos(turn) * 4 * scale, 30 * scale, [1, 0.42, 0.13], 1.15);
  }
  for (const [x, z, turn] of [[-19, -166, Math.PI / 2], [-19, -300, Math.PI / 2], [33, -186, -Math.PI / 2], [33, -302, -Math.PI / 2]]) put(below, "steam-mains", { x, y: STREET, z, turn });
  for (let z = -148; z > -384; z -= 22) {
    const x = z % 4 ? -4.6 : 6.6;
    light(x, STREET + 5.2, z, 16, z % 3 ? AQUA : ROSE, 0.7);
    below.add(new THREE.Mesh(mergeGeometries([new THREE.CylinderGeometry(0.06, 0.1, 5, 8).translate(x, STREET + 2.5, z), new THREE.TorusGeometry(0.55, 0.05, 6, 24).translate(x, STREET + 5.4, z)]), paint("post", { color: new THREE.Color("#2f2a3d") })));
    below.add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 8, 24).translate(x, STREET + 5.4, z), paint("lamp", { color: new THREE.Color("#ffe2ae") })));
  }
  // More of the district behind the street, and the streets that hang from the solar deck.
  const blocks: Box[] = [];
  for (let i = 0; i < 120; i++) {
    const x = (roll() < 0.5 ? -1 : 1) * (58 + roll() * 210);
    const z = 60 - roll() * 660;
    const wide = 14 + roll() * 16;
    if (!clearOfTrack(x, z, 26)) continue;
    const top = -20 + roll() * 28;
    blocks.push({ center: new THREE.Vector3(x, top - 40, z), half: new THREE.Vector3(wide / 2, 40, wide / 2), turn: new THREE.Quaternion(), surface: "tower" });
  }
  for (let i = 0; i < 9; i++) blocks.push({ center: new THREE.Vector3(-70 + i * 21, -46 + (i % 3) * 7, -432 - (i % 2) * 14), half: new THREE.Vector3(9.5, 48, 9), turn: new THREE.Quaternion(), surface: "tower" });
  for (let i = 0; i < 14; i++) blocks.push({ center: new THREE.Vector3(-44 + i * 6.4, -78 + ((i * 7) % 5) * 5, -100 - (i % 3) * 8), half: new THREE.Vector3(4, 40, 5), turn: new THREE.Quaternion(), surface: "tower" });
  draw(below, "tower", blocks, "#ffffff");
  for (const [x, z, scale] of [[-15, -181, 0.5], [30, -204, 0.55], [-15, -247, 0.55], [29, -288, 0.6], [-14, -334, 0.7], [6, -404, 1], [40, -440, 1.1], [-34, -402, 1.05], [-70, -330, 1.2], [-60, -90, 1.2], [70, -90, 1.1], [10, -470, 1.3], [-90, -210, 1.4], [110, -240, 1.3]]) {
    put(below, "spire-below", { x, y: STEAM + 1.5, z, turn: x * 0.2, scale });
    light(x, STEAM + 1.5 - 35 * scale, z, 18 * scale, AMBER, 0.9);
  }

  const vents = [
    ...of("stall").map(({ center }) => ({ at: center.clone().setY(STREET + 3.4), size: 3.4, rise: 7 })),
    ...rotors.flatMap(({ at, turn, scale }) => [-1, 1].map((s) => ({ at: at.clone().add(new THREE.Vector3(Math.cos(turn) * s * 9 * scale, 4 * scale, -Math.sin(turn) * s * 9 * scale)), size: 7 * scale, rise: 14 }))),
    ...[[-19.5, -9, -186], [-19.5, -7, -262], [33.5, -4, -222], [-14, 9, -245], [30, 6, -205], [-16, 5, -300]].map(([x, y, z]) => ({ at: new THREE.Vector3(x, y, z), size: 6, rise: 10 })),
  ];
  const plumes = steam(vents);
  below.add(plumes.mesh);
  // The deck has openings, and the sun comes through them.
  const shafts = [[2, -206, 7], [-9, -262, 4.5], [22, -240, 5], [4, -330, 8], [-30, -390, 9], [48, -300, 9], [-52, -180, 8], [60, -160, 8], [10, -420, 7]].map(([x, z, r]) => new THREE.Vector4(x, z, r, 1));

  for (const [group, names] of spots) for (const [name, places] of names) group.add((await scatter(name, places)).group);
  const spinning = await scatter("turbine-rotor", rotors.map(() => new THREE.Matrix4()));
  below.add(spinning.group);

  // ---------------------------------------------------------------- things that move
  const noses = await scatter("train-nose", Array.from({ length: TRAINS }, () => new THREE.Matrix4()));
  const bodies = await scatter("train-car", Array.from({ length: TRAINS * (CARS - 1) }, () => new THREE.Matrix4()));
  both.add(noses.group, bodies.group);
  const birds = await flock();
  above.add(birds.mesh);
  both.add(await people.arrive());

  const position = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const matrix = new THREE.Matrix4();
  const headlights = Array.from({ length: TRAINS }, (): Lamp => ({ at: new THREE.Vector3(), reach: 22, color: new THREE.Vector3(1, 0.8, 0.5) }));
  const interiors = Array.from({ length: TRAINS * CARS }, (): Lamp => ({ at: new THREE.Vector3(), reach: 13, color: new THREE.Vector3(1, 0.6, 0.28).multiplyScalar(0.6) }));
  const all = [...lamps, ...headlights, ...interiors];

  return {
    world,
    lamps: all,
    update(time: number, eye: THREE.Vector3, speed: number, open: boolean) {
      people.update(time, eye, speed);
      above.visible = eye.y > STEAM - 3;
      below.visible = open || eye.y < STEAM + 14;
      for (let train = 0; train < TRAINS; train++)
        for (let car = 0; car < CARS; car++) {
          placeCar(train, car, time, position, turn);
          matrix.compose(position, turn, one);
          interiors[train * CARS + car].at.set(0, 2.2, 0).applyMatrix4(matrix);
          if (car) bodies.move(train * (CARS - 1) + car - 1, matrix);
          else {
            noses.move(train, matrix);
            headlights[train].at.set(0, 1.6, -12).applyMatrix4(matrix);
          }
        }
      if (below.visible) rotors.forEach((r, i) => spinning.move(i, matrixAt({ x: r.at.x, y: r.at.y, z: r.at.z, turn: r.turn, scale: r.scale }).multiply(new THREE.Matrix4().makeRotationZ(time * (i ? 1.7 : -0.9)))));
      if (above.visible) birds.update(time);
      if (below.visible) plumes.update(time, eye);
      chooseLamps(all, eye);
      shafts
        .map((shaft) => ({ shaft, d: Math.hypot(shaft.x - eye.x, shaft.y - eye.z) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, SHAFTS)
        .forEach(({ shaft, d }, i, near) => i < SHAFTS - 1 && shared.uShaft.value[i].copy(shaft).setW(THREE.MathUtils.smoothstep(near[SHAFTS - 1].d - d, 0, 20)));
    },
  };
}

/** The nearest lamps light the scene. Each fades in with distance, so none of them pops. */
function chooseLamps(lamps: Lamp[], eye: THREE.Vector3) {
  if (eye.y > STEAM + 14) return;
  const near = lamps
    .map((lamp) => ({ lamp, d: lamp.at.distanceTo(eye) - lamp.reach }))
    .sort((a, b) => a.d - b.d)
    .slice(0, LAMPS + 1);
  const edge = near[LAMPS].d;
  for (let i = 0; i < LAMPS; i++) {
    const { lamp, d } = near[i];
    shared.uLamp.value[i].set(lamp.at.x, lamp.at.y, lamp.at.z, lamp.reach);
    shared.uGlow.value[i].copy(lamp.color).multiplyScalar(THREE.MathUtils.smoothstep(edge - d, 0, 14));
  }
}

/** Plumes that swell as they rise, and always face Pim. */
function steam(vents: { at: THREE.Vector3; size: number; rise: number }[]) {
  const each = 3;
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), paint("steam", { color: new THREE.Color(0, 0, 0) }), vents.length * each);
  mesh.frustumCulled = false;
  mesh.layers.set(1);
  const matrix = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  return {
    mesh,
    update(time: number, eye: THREE.Vector3) {
      vents.forEach((vent, v) => {
        for (let i = 0; i < each; i++) {
          const life = (time * 0.16 + v * 0.37 + i / each) % 1;
          at.copy(vent.at);
          at.y += life * vent.rise;
          at.x += Math.sin(life * 4 + v) * life * 1.6;
          const size = vent.size * Math.sin(Math.min(1, life * 1.15) * Math.PI) ** 0.7 * (0.5 + life * 0.7);
          matrix.lookAt(eye, at, up).scale(new THREE.Vector3(size, size, size)).setPosition(at);
          mesh.setMatrixAt(v * each + i, matrix);
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

async function flock() {
  const roll = random(31);
  const count = 40;
  const birds = Array.from({ length: count }, () => ({ x: (roll() - 0.5) * 40, y: (roll() - 0.5) * 9, z: roll() * 36, beat: roll() * 6 }));
  const model = await load("bird");
  let geometry: THREE.BufferGeometry | undefined;
  model.traverse((node) => {
    if (node instanceof THREE.Mesh) geometry = node.geometry;
  });
  const mesh = new THREE.InstancedMesh(geometry!, paint("ink", { color: new THREE.Color("#4a3fb0") }), count);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(time: number) {
      // The flock circles the first terraces.
      const angle = time * 0.13;
      const spin = matrixAt({ x: -4 + Math.sin(angle) * 62, y: 60 + Math.sin(time * 0.3) * 5, z: -70 + Math.cos(angle) * 88, turn: angle + Math.PI / 2 });
      birds.forEach((b, i) => {
        const flap = Math.sin(time * 11 + b.beat);
        mesh.setMatrixAt(i, spin.clone().multiply(matrixAt({ x: b.x, y: b.y + flap * 0.12, z: b.z, scale: 1.7 })).multiply(new THREE.Matrix4().makeScale(1, 1 + flap * 2.6, 1)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** People stand and talk, or play football. Those nearby turn to watch Pim go by, and some hop when it was close. */
function crowd(roll: () => number) {
  const KINDS = 6;
  /** Matches the stride drawn for runners, so their feet hold the ground. */
  const RUN = 3.2;
  type Person = { x: number; y: number; z: number; turn: number; now: number; cheer: number; laps?: { radius: number; way: number; start: number } };
  const standing: Person[][] = Array.from({ length: KINDS }, () => []);
  const running: Person[][] = Array.from({ length: KINDS }, () => []);
  const crews: { person: Person; index: number; move: (i: number, place: THREE.Matrix4) => void }[] = [];
  let last = 0;
  return {
    gather(x: number, y: number, z: number) {
      const count = 3 + Math.floor(roll() * 2);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + roll() * 0.6;
        const r = 0.55 + roll() * 0.5;
        const turn = a + (roll() - 0.5);
        standing[Math.floor(roll() * KINDS)].push({ x: x + Math.sin(a) * r, y, z: z + Math.cos(a) * r, turn, now: turn, cheer: 0 });
      }
    },
    match(x: number, y: number, z: number) {
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1;
        const laps = { radius: 2.2 + roll() * 1.6, way: roll() < 0.5 ? -1 : 1, start: roll() * 6 };
        running[i % KINDS].push({ x: x + side * (5.2 + roll() * 3), y, z: z + (i - 3.5) * 3.2, turn: 0, now: 0, cheer: 0, laps });
      }
    },
    async arrive() {
      const group = new THREE.Group();
      for (const [set, runs] of [[standing, false], [running, true]] as const)
        for (const [kind, people] of set.entries()) {
          if (!people.length) continue;
          const model = await scatter(`person-${kind}`, people.map((p) => matrixAt(p)), runs);
          group.add(model.group);
          people.forEach((person, index) => crews.push({ person, index, move: model.move }));
        }
      return group;
    },
    update(time: number, eye: THREE.Vector3, speed: number) {
      const passed = Math.max(0, Math.min(0.1, time - last));
      last = time;
      for (const { person: p, index, move } of crews) {
        const distance = Math.hypot(p.x - eye.x, p.y + 1.6 - eye.y, p.z - eye.z);
        if (distance > 90) continue;
        if (p.laps) {
          const { radius, way, start } = p.laps;
          const a = start + (time * way * RUN) / radius;
          move(index, matrixAt({ x: p.x + Math.sin(a) * radius, y: p.y, z: p.z + Math.cos(a) * radius, turn: Math.atan2(-Math.cos(a) * way, Math.sin(a) * way) }));
          continue;
        }
        const near = distance < 16;
        const wanted = near ? Math.atan2(p.x - eye.x, p.z - eye.z) : p.turn;
        p.now += Math.atan2(Math.sin(wanted - p.now), Math.cos(wanted - p.now)) * Math.min(1, passed * (near ? 7 : 1.5));
        // One in three hops, once for every close pass.
        if (distance > 10) p.cheer = 0;
        else if (p.cheer || (distance < 6 && speed > 7 && index % 3 === 0)) p.cheer = Math.min(1, p.cheer + passed * 2.4);
        move(index, matrixAt({ x: p.x, y: p.y + Math.sin(p.cheer * Math.PI) * 0.14, z: p.z, turn: p.now }));
      }
    },
  };
}
