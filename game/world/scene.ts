// Draws the city that `city.ts` lays out, and what moves in it: trains, birds, people and steam.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Loading } from "../loading";
import { LAMPS } from "../look/air";
import { buildCityLight } from "../look/city-light";
import { buildWear } from "../look/wear";
import { drawPlumes } from "../look/drift";
import { paint, shared } from "../look/paint";
import type { Player } from "../movement/player";
import { type Lamp, type Mark, city } from "./city";
import { drawFloats } from "./floats.draw";
import { drawFarShores, drawHills } from "./hills.draw";
import { drawHouses } from "./houses.draw";
import { fronts } from "./houses";
import { orchardLine } from "./level";
import { REACHES } from "./detail";
import { drawImpostors } from "./impostors.draw";
import { drawBirds } from "./birds.draw";
import { castsGeometry } from "./arches.draw";
import { boxesGeometry, boxesShadowGeometry, scatter, shadowOf, stand, stillSpots } from "./models";
import { drawPeople } from "./people.draw";
import { drawPlants } from "./plants.draw";
import { RUNOFF, matrixAt } from "./place";
import { drawPlaces } from "../places/draw";
import { drawSea } from "./sea";
import { drawTrains } from "./trains.draw";
import { drawTurnouts } from "./turnout.draw";
import { fixed, visibility } from "./visibility";

const MARK_POS = [-0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 0];
const MARK_UV = [0, 1, 1, 1, 0, 0, 1, 0];
const MARK_IDX = [0, 2, 1, 2, 3, 1];
/** All 4 by 4 sheet marks in one geometry, built directly into typed arrays. */
function marksGeometry(marks: Mark[]) {
  const n = marks.length;
  const pos = new Float32Array(n * 12);
  const norm = new Float32Array(n * 12);
  const uv = new Float32Array(n * 8);
  const idx = new Uint32Array(n * 6);
  const normalMat = new THREE.Matrix3();
  for (let m = 0; m < n; m++) {
    const { cell, place } = marks[m];
    const e = place.elements;
    const e0 = e[0], e1 = e[1], e2 = e[2], e4 = e[4], e5 = e[5], e6 = e[6], e12 = e[12], e13 = e[13], e14 = e[14];
    normalMat.getNormalMatrix(place);
    const ne = normalMat.elements;
    let nx = ne[6], ny = ne[7], nz = ne[8];
    const len = Math.hypot(nx, ny, nz);
    if (len > 0) { nx /= len; ny /= len; nz /= len; }
    const height = cell === RUNOFF ? 0.84 : 1;
    const col = cell % 4, row = Math.floor(cell / 4);
    const vOff = m * 4;
    for (let k = 0; k < 4; k++) {
      const px = MARK_POS[k * 3], py = MARK_POS[k * 3 + 1];
      const dst = (vOff + k) * 3;
      pos[dst] = e0 * px + e4 * py + e12;
      pos[dst + 1] = e1 * px + e5 * py + e13;
      pos[dst + 2] = e2 * px + e6 * py + e14;
      norm[dst] = nx; norm[dst + 1] = ny; norm[dst + 2] = nz;
      uv[(vOff + k) * 2] = (col + MARK_UV[k * 2]) / 4;
      uv[(vOff + k) * 2 + 1] = 1 - (row + 1 - MARK_UV[k * 2 + 1] * height) / 4;
    }
    const iOff = m * 6;
    for (let k = 0; k < 6; k++) idx[iOff + k] = MARK_IDX[k] + vOff;
  }
  return new THREE.BufferGeometry()
    .setAttribute("position", new THREE.BufferAttribute(pos, 3))
    .setAttribute("normal", new THREE.BufferAttribute(norm, 3))
    .setAttribute("uv", new THREE.BufferAttribute(uv, 2))
    .setIndex(new THREE.BufferAttribute(idx, 1));
}
/** Wide ground and thin nets cast no shadow worth drawing. */
const SHADOWLESS = new Set(["ground", "net"]);

export async function buildWorld(load: Loading) {
  await load.step("wear");
  shared.uWear.value = buildWear(city);
  shared.uCityLight.value = buildCityLight(city.lamps, city.pools, fronts);
  const world = new THREE.Scene();
  const air = new THREE.Scene();
  // Start fetching and posing people in parallel while sea, hills and boxes run on the CPU.
  const peoplePromise = drawPeople();

  const sea = await drawSea(load);
  await load.step("hills");
  const hills = drawHills();
  world.add(sea.mesh, hills, drawFarShores());

  await load.step("boxes");
  const built = [...city.built].map(([surface, boxes]) => {
    const mesh = new THREE.Mesh(boxesGeometry(boxes), paint(surface));
    mesh.receiveShadow = true;
    return mesh;
  });
  const arches = new THREE.Mesh(castsGeometry(city.casts), paint("shuttered"));
  arches.receiveShadow = true;
  built.push(arches);
  world.add(...built);
  const casting = [...city.built].flatMap(([surface, boxes]) => (SHADOWLESS.has(surface) ? [] : boxes)).concat(city.casts.flatMap(({ boxes }) => boxes));
  world.add(shadowOf(new THREE.Mesh(boxesShadowGeometry(casting))));
  const marks = new THREE.Mesh(marksGeometry(city.marks), paint("mark"));
  marks.receiveShadow = true;
  world.add(marks);
  const isTrain = ([name]: [string, unknown]) => name.startsWith("train-");
  const still = await stand(stillSpots(city.spots, city.plantings), load);
  const farTrees = await drawImpostors();
  world.add(still.group, farTrees.group);

  await load.step("houses");
  const houses = await drawHouses();
  world.add(...houses.world);
  // The sea follows the eye. Freeze the other roots before adding the moving scenery.
  for (const root of world.children) {
    if (root === sea.mesh) continue;
    root.updateMatrixWorld(true);
    root.traverse((node) => {
      node.matrixAutoUpdate = node.matrixWorldAutoUpdate = false;
    });
  }
  const scenery = fixed([hills, ...built, still.group, ...houses.world]);
  const hiding = await visibility(scenery);

  air.add(drawPlumes(city.vents), sea.spray);

  // ---------------------------------------------------------------- things that move
  await load.step("trains");
  const trains = await drawTrains(new Map([...city.spots].filter(isTrain)));
  world.add(...trains.world);
  const turnouts = await drawTurnouts();
  world.add(...turnouts.world);
  air.add(...trains.air);
  await load.step("birds");
  const birds = await drawBirds();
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
  await load.step("people");
  const people = await peoplePromise;
  world.add(birds.group, people.group);

  await load.step("floats");
  const floating = await drawFloats();
  world.add(...floating.world);
  air.add(...floating.air);

  await load.step("places");
  const places = await drawPlaces();
  for (const place of places) {
    if (place.world) world.add(place.world);
    if (place.air) air.add(place.air);
  }

  // Close-up hill plants (< 41 m), hillside ground cover (< 17 m), and far people (> 260 m) are invisible from the start and stream in after the first frame.
  let updatePlants: ((camera: THREE.Camera) => void) | null = null;
  let deferredStarted: Promise<void> | null = null;
  const loadDeferred = (onPlantsReady?: (group: THREE.Group) => void) => {
    return (deferredStarted ??= Promise.all([
      drawPlants(world).then(({ group, update }) => {
        updatePlants = update;
        onPlantsReady?.(group);
      }),
      people.loadMore(places.find(({ swimmers }) => swimmers)?.swimmers),
    ]).then(() => {}));
  };
  const roofs = [hills, ...built, still.group, ...houses.world, ...places.flatMap((place) => place.world ?? [])];

  /** Suits the fixed scenery to where the eye is. */
  const suit = (eye: THREE.Vector3) => {
    houses.update(eye);
    still.update(eye);
    farTrees.update(eye);
  };
  const position = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const sway = new THREE.Matrix4();
  const all = [...city.lamps, ...trains.lamps, ...places.flatMap((place) => place.lamps ?? [])];

  return {
    world,
    air,
    /** What never moves, and keeps out the rain. */
    still: roofs,
    scenery,
    suit,
    loadDeferred,
    people: people.group,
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
      updatePlants?.(camera);
      people.update(time, eye, player.velocity.length());
      floating.update(time, eye, player);
      trains.update(time, camera);
      turnouts.update(time);
      for (let i = 0; i < count; i++) {
        const along = (((i / count) * crates.length + time * 6) % (crates.length - 2)) + 1;
        crates.at(along - 1, position);
        crates.at(along + 1, ahead);
        const turned = Math.atan2(position.x - ahead.x, position.z - ahead.z);
        crates.at(along, position);
        carriers.move(i, matrixAt({ x: position.x, y: position.y, z: position.z, turn: turned }).multiply(sway.makeRotationZ(Math.sin(time * 1.3 + i * 2) * 0.05)));
      }
      birds.update(time);
      hiding.show();
      suit(eye);
      hiding.hide(eye);
      // The picture is drawn a little before the last step.
      const aim = { ...player.sky.aim, since: player.sky.aim.since + time - player.time };
      for (const place of places) place.update?.(time, eye, camera, floating.poses, aim);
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

