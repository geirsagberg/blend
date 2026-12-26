// Draws the city that `city.ts` lays out, and what moves in it: trains, birds, people and steam.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LAMPS } from "../look/air";
import { drifting } from "../look/drift";
import { paint, shared } from "../look/paint";
import type { Player } from "../movement/player";
import { type Lamp, type Mark, type Vent, city } from "./city";
import { drawFloats } from "./floats.draw";
import { drawFarShores, drawHills } from "./hills.draw";
import { drawHouses } from "./houses.draw";
import { type Box, CARS, TRAINS, orchardLine, placeCar } from "./level";
import { REACHES } from "./detail";
import { boxGeometry, load, scatter, shadowOf, stand } from "./models";
import { drawPeople } from "./people.draw";
import { matrixAt, random } from "./place";
import { drawPlaces } from "../places/draw";
import { drawSea } from "./sea";

/** One of the 4 by 4 pictures on the sheet of marks, a finger's breadth off the surface. */
const markGeometry = ({ cell, place }: Mark) => {
  const flat = new THREE.PlaneGeometry(1, 1);
  const uv = flat.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ((cell % 4) + uv.getX(i)) / 4, 1 - (Math.floor(cell / 4) + 1 - uv.getY(i)) / 4);
  return flat.applyMatrix4(place);
};
/** Wide ground and thin nets cast no shadow worth drawing. */
const SHADOWLESS = new Set(["ground", "net"]);

export async function buildWorld() {
  const world = new THREE.Scene();
  const air = new THREE.Scene();
  const people = await drawPeople();

  const sea = drawSea();
  const hills = drawHills();
  world.add(sea.mesh, hills, drawFarShores());

  const built = [...city.built].map(([surface, boxes]) => {
    const mesh = new THREE.Mesh(mergeGeometries(boxes.map(boxGeometry)), paint(surface));
    mesh.receiveShadow = true;
    return mesh;
  });
  world.add(...built);
  const casting = [...city.built].flatMap(([surface, boxes]) => (SHADOWLESS.has(surface) ? [] : boxes));
  world.add(shadowOf(new THREE.Mesh(mergeGeometries(casting.map(boxGeometry)))));
  const marks = new THREE.Mesh(mergeGeometries(city.marks.map(markGeometry)), paint("mark"));
  marks.receiveShadow = true;
  world.add(marks);
  const still = await stand(city.spots);
  world.add(still.group);

  const houses = await drawHouses();
  world.add(...houses.world);

  const plumes = steam(city.vents);
  air.add(plumes.mesh);

  // ---------------------------------------------------------------- things that move
  const noses = await scatter("train-nose", Array.from({ length: TRAINS }, () => new THREE.Matrix4()));
  const bodies = await scatter("train-car", Array.from({ length: TRAINS * (CARS - 1) }, () => new THREE.Matrix4()));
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
  const carriers = await scatter("fruit-carrier", Array.from({ length: count }, () => new THREE.Matrix4()));
  world.add(cable(ride.at, ride.length, 0.07, "rail"), cable(crates.at, crates.length, 0.045, "ink"), carriers.group);
  world.add(noses.group, bodies.group, birds.mesh, people.group);

  const floating = await drawFloats();
  world.add(...floating.world);
  air.add(...floating.air);

  const places = await drawPlaces();
  for (const place of places) {
    if (place.world) world.add(place.world);
    if (place.air) air.add(place.air);
  }

  const roofs = [hills, ...built, still.group, ...houses.world, ...places.flatMap((place) => place.world ?? [])];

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
    /** What never moves, and keeps out the rain. */
    still: roofs,
    /** Shows every version of the city, one after the other. */
    *versions() {
      for (const away of REACHES) yield still.update(away);
    },
    ahead(renderer: THREE.WebGLRenderer) {
      for (const place of places) place.ahead?.(renderer);
    },
    update(time: number, eye: THREE.Vector3, player: Player) {
      sea.update(eye);
      people.update(time, eye, player.velocity.length());
      floating.update(time, eye, player);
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
      still.update(eye);
      for (const place of places) place.update?.(time, eye);
      plumes.update(time, eye);
      chooseLamps(all, eye);
    },
  };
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

