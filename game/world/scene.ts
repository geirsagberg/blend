// Draws the city that `city.ts` lays out, and what moves in it: trains, birds, people and steam.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LAMPS } from "../look/air";
import { drifting } from "../look/drift";
import { paint, shared } from "../look/paint";
import { type Lamp, type Mark, type Vent, city } from "./city";
import { drawHouses } from "./houses.draw";
import { type Box, CARS, QUAY, TRAINS, WATER, orchardLine, placeCar } from "./level";
import { boxGeometry, load, scatter } from "./models";
import { matrixAt, random } from "./place";
import { drawPlaces } from "./places/draw";

/** One of the 4 by 4 pictures on the sheet of marks, a finger's breadth off the surface. */
const markGeometry = ({ cell, place }: Mark) => {
  const flat = new THREE.PlaneGeometry(1, 1);
  const uv = flat.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ((cell % 4) + uv.getX(i)) / 4, 1 - (Math.floor(cell / 4) + 1 - uv.getY(i)) / 4);
  return flat.applyMatrix4(place);
};
/** Wide ground and thin nets cast no shadow worth drawing. */
const SHADOWLESS = new Set(["ground", "hillside", "net"]);

export async function buildWorld() {
  const world = new THREE.Scene();
  const air = new THREE.Scene();
  const people = crowd(random(5));
  for (const { at, room } of city.crowds) people.gather(at.x, at.y, at.z, room);
  people.match(0, 38, -84);

  const water = new THREE.Mesh(new THREE.PlaneGeometry(5200, 2600).rotateX(-Math.PI / 2).translate(0, WATER, QUAY - 1290), paint("water"));
  world.add(water, ridge(1500, 70, 1), ridge(2100, 190, 2));

  for (const [surface, boxes] of city.built) {
    const mesh = new THREE.Mesh(mergeGeometries(boxes.map(boxGeometry)), paint(surface));
    mesh.castShadow = !SHADOWLESS.has(surface);
    // Houses hide most of the ground, so it is drawn after them.
    if (SHADOWLESS.has(surface)) mesh.renderOrder = 1;
    mesh.receiveShadow = true;
    world.add(mesh);
  }
  const marks = new THREE.Mesh(mergeGeometries(city.marks.map(markGeometry)), paint("mark"));
  marks.receiveShadow = true;
  world.add(marks);
  world.add(...(await Promise.all([...city.spots].map(([name, places]) => scatter(name, places)))).map((made) => made.group));

  const houses = await drawHouses();
  world.add(...houses.world);

  const plumes = steam(city.vents);
  air.add(plumes.mesh);

  // ---------------------------------------------------------------- things that move
  const noses = await scatter("train-nose", Array.from({ length: TRAINS }, () => new THREE.Matrix4()), "moves");
  const bodies = await scatter("train-car", Array.from({ length: TRAINS * (CARS - 1) }, () => new THREE.Matrix4()), "moves");
  const birds = await flock();
  // The orchard line: a bright cable for Pom, and crates that travel slowly along the other.
  const cable = (at: (distance: number, out: THREE.Vector3) => THREE.Vector3, length: number, radius: number, surface: string) => {
    const path = new THREE.CatmullRomCurve3(Array.from({ length: 161 }, (_, i) => at((i / 160) * length, new THREE.Vector3())));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, 320, radius, 6), paint(surface, { catch: surface === "rail" }));
    mesh.castShadow = true;
    return mesh;
  };
  const { ride, crates } = orchardLine;
  const count = Math.floor(crates.length / 34);
  const carriers = await scatter("fruit-carrier", Array.from({ length: count }, () => new THREE.Matrix4()), "moves");
  world.add(cable(ride.at, ride.length, 0.07, "rail"), cable(crates.at, crates.length, 0.045, "ink"), carriers.group);
  world.add(noses.group, bodies.group, birds.mesh, await people.arrive());

  const places = await drawPlaces();
  for (const place of places) {
    if (place.world) world.add(place.world);
    if (place.air) air.add(place.air);
  }

  const position = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const matrix = new THREE.Matrix4();
  const ahead = new THREE.Vector3();
  const sway = new THREE.Matrix4();
  const headlights = Array.from({ length: TRAINS }, (): Lamp => ({ at: new THREE.Vector3(), reach: 24, color: new THREE.Vector3(1, 0.85, 0.62) }));
  const interiors = Array.from({ length: TRAINS * CARS }, (): Lamp => ({ at: new THREE.Vector3(), reach: 11, color: new THREE.Vector3(1, 0.66, 0.34).multiplyScalar(0.45) }));
  const all = [...city.lamps, ...headlights, ...interiors];

  return {
    world,
    air,
    update(time: number, eye: THREE.Vector3, speed: number) {
      people.update(time, eye, speed);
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
      for (let i = 0; i < count; i++) {
        const along = (((i / count) * crates.length + time * 6) % (crates.length - 2)) + 1;
        crates.at(along - 1, position);
        crates.at(along + 1, ahead);
        const turned = Math.atan2(position.x - ahead.x, position.z - ahead.z);
        crates.at(along, position);
        carriers.move(i, matrixAt({ x: position.x, y: position.y, z: position.z, turn: turned }).multiply(sway.makeRotationZ(Math.sin(time * 1.3 + i * 2) * 0.05)));
      }
      birds.update(time);
      houses.update(eye);
      for (const place of places) place.update?.(time, eye);
      plumes.update(time, eye);
      chooseLamps(all, eye);
    },
  };
}

/** A line of hills around the estuary. */
function ridge(radius: number, height: number, seed: number) {
  const steps = 260;
  const rise = (a: number) => {
    let h = 0;
    for (let k = 1; k < 7; k++) h += Math.sin(a * (2 ** k + seed) + seed * k * 1.7) / 1.7 ** k;
    return height * Math.max(0.06, 0.45 + 0.55 * h);
  };
  const vertices: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    for (const [out, up] of [[0, 0], [0.12, 0.55], [0.3, 1]]) vertices.push(Math.sin(a) * radius * (1 + out), WATER - 4 + rise(a) * up, -200 - Math.cos(a) * radius * (1 + out));
    if (i < steps) for (const k of [0, 1]) index.push(i * 3 + k, i * 3 + 3 + k, i * 3 + 1 + k, i * 3 + 3 + k, i * 3 + 4 + k, i * 3 + 1 + k);
  }
  const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3)).setIndex(index);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, paint("rock"));
}

/** The nearest lamps light the scene. Each fades in with distance, so none of them pops. */
function chooseLamps(lamps: Lamp[], eye: THREE.Vector3) {
  const near = lamps
    .map((lamp) => ({ lamp, d: lamp.at.distanceTo(eye) - lamp.reach }))
    .sort((a, b) => a.d - b.d)
    .slice(0, LAMPS + 1);
  const edge = near[LAMPS].d;
  for (let i = 0; i < LAMPS; i++) {
    const { lamp, d } = near[i];
    shared.uLamp.value[i].set(lamp.at.x, lamp.at.y, lamp.at.z, lamp.reach);
    shared.uLampColor.value[i].copy(lamp.color).multiplyScalar(THREE.MathUtils.smoothstep(edge - d, 0, 14));
  }
}

/** Puffs that swell as they rise, and always face Pim. */
function steam(vents: Vent[]) {
  const each = 4;
  const { mesh } = drifting("puff", vents.length * each);
  const matrix = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  return {
    mesh,
    update(time: number, eye: THREE.Vector3) {
      vents.forEach((vent, v) => {
        for (let i = 0; i < each; i++) {
          const life = (time * 0.11 + v * 0.37 + i / each) % 1;
          at.copy(vent.at);
          at.y += life * vent.rise;
          at.x += life * (1.2 + Math.sin(life * 4 + v) * 1.6);
          const size = vent.size * Math.sin(Math.min(1, life * 1.1) * Math.PI) ** 0.6 * (0.4 + life * 1.1);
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
  const mesh = new THREE.InstancedMesh(geometry!, paint("ink", { own: true }), count);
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
    gather(x: number, y: number, z: number, room: number) {
      const count = 3 + Math.floor(roll() * 2);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + roll() * 0.6;
        const r = room + roll() * 0.5;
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
          const model = await scatter(`person-${kind}`, people.map((p) => matrixAt(p)), runs ? "runs" : "moves");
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
