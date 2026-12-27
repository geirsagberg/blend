// Draws the city that `city.ts` lays out, and what moves in it: trains, birds, people and steam.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LAMPS } from "../look/air";
import { buildCityLight } from "../look/city-light";
import { drifting } from "../look/drift";
import { paint, shared } from "../look/paint";
import type { Player } from "../movement/player";
import { type Lamp, type Mark, type Vent, city } from "./city";
import { drawFloats } from "./floats.draw";
import { drawFarShores, drawHills } from "./hills.draw";
import { drawHouses } from "./houses.draw";
import { fronts } from "./houses";
import { orchardLine } from "./level";
import { REACHES } from "./detail";
import { boxGeometry, load, scatter, shadowOf, stand } from "./models";
import { drawPeople } from "./people.draw";
import { plantings } from "./plantings";
import { drawPlants } from "./plants.draw";
import { matrixAt, random } from "./place";
import { drawPlaces } from "../places/draw";
import { drawSea } from "./sea";
import { drawTrains } from "./trains.draw";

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
  shared.uCityLight.value = buildCityLight(city.lamps, city.pools, fronts);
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
  const isTrain = ([name]: [string, unknown]) => name.startsWith("train-");
  const still = await stand(new Map([...city.spots, ...plantings].filter((entry) => !isTrain(entry))));
  world.add(still.group);

  const houses = await drawHouses();
  world.add(...houses.world);

  const plumes = steam(city.vents);
  air.add(plumes.mesh);

  // ---------------------------------------------------------------- things that move
  const trains = await drawTrains(new Map([...city.spots].filter(isTrain)));
  world.add(...trains.world);
  air.add(...trains.air);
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
  world.add(birds.mesh, people.group);

  const floating = await drawFloats();
  world.add(...floating.world);
  air.add(...floating.air);

  const places = await drawPlaces();
  for (const place of places) {
    if (place.world) world.add(place.world);
    if (place.air) air.add(place.air);
  }

  const plants = await drawPlants(world);
  const roofs = [hills, ...built, still.group, ...houses.world, ...places.flatMap((place) => place.world ?? [])];

  const position = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const sway = new THREE.Matrix4();
  const all = [...city.lamps, ...trains.lamps];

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
    update(time: number, camera: THREE.Camera, player: Player) {
      const eye = camera.position;
      sea.update(eye);
      plants(camera);
      people.update(time, eye, player.velocity.length());
      floating.update(time, eye, player);
      trains.update(time, camera);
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

const topLamps: (Lamp | undefined)[] = Array(LAMPS + 1);
const topDists = new Float64Array(LAMPS + 1);

/** The nearest lamps light the scene. Each fades in with distance, so none of them pops. */
function chooseLamps(lamps: Lamp[], eye: THREE.Vector3) {
  const k = LAMPS + 1;
  topDists.fill(Infinity);
  for (let n = 0; n < lamps.length; n++) {
    const lamp = lamps[n];
    const d = lamp.at.distanceTo(eye) - lamp.reach;
    if (d >= topDists[k - 1]) continue;
    let i = k - 1;
    while (i > 0 && d < topDists[i - 1]) {
      topDists[i] = topDists[i - 1];
      topLamps[i] = topLamps[i - 1];
      i--;
    }
    topDists[i] = d;
    topLamps[i] = lamp;
  }
  const edge = topDists[LAMPS];
  let reach = 0;
  for (let i = 0; i < LAMPS; i++) {
    const lamp = topLamps[i]!;
    shared.uLamp.value[i].set(lamp.at.x, lamp.at.y, lamp.at.z, lamp.reach);
    shared.uLampColor.value[i].copy(lamp.color).multiplyScalar(THREE.MathUtils.smoothstep(edge - topDists[i], 0, 14));
    reach = Math.max(reach, lamp.at.distanceTo(eye) + lamp.reach);
  }
  shared.uLampBounds.value.set(eye.x, eye.y, eye.z, reach * reach);
}

/** Puffs that curl, swell and thin as they rise from each vent, and always face Pim. */
function steam(vents: Vent[]) {
  const each = 7;
  const { mesh, setInfo } = drifting("puff", vents.length * each);
  const matrix = new THREE.Matrix4();
  const none = new THREE.Matrix4().makeScale(0, 0, 0);
  const at = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  return {
    mesh,
    update(time: number, eye: THREE.Vector3) {
      vents.forEach((vent, v) => {
        const near = vent.at.distanceTo(eye) < 190;
        for (let i = 0; i < each; i++) {
          const slot = v * each + i;
          if (!near) {
            mesh.setMatrixAt(slot, none);
            continue;
          }
          const life = (time * 0.13 + v * 0.37 + i / each) % 1;
          const swirl = life * 5.2 + v * 2.1 + i * 0.9;
          const drift = life * life * (1.5 + vent.size * 0.35);
          at.copy(vent.at);
          at.y += Math.pow(life, 0.82) * vent.rise;
          at.x += drift + Math.sin(swirl) * life * (0.35 + vent.size * 0.18);
          at.z += drift * 0.45 + Math.cos(swirl * 0.85) * life * (0.3 + vent.size * 0.14);
          const wide = vent.size * (0.28 + Math.pow(life, 0.85) * 1.15);
          matrix.lookAt(eye, at, up).scale(scale.setScalar(wide)).setPosition(at);
          mesh.setMatrixAt(slot, matrix);
          setInfo(slot, life, v * 1.7 + i * 2.4);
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

