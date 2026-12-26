// Draws the trains, those that run and those that stand on a siding. Near the eye a car has all its rivets, further away a plainer model stands in.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { glass } from "../look/drift";
import { paint } from "../look/paint";
import type { Lamp } from "./city";
import { thinned } from "./detail";
import { CARS, TRAINS, placeCar } from "./level";
import { instances, moved, partsOf, shadowOf } from "./models";

/** The first car of a train is a nose and the last a tail. */
const KINDS = ["train-nose", "train-car", "train-tail"];
const kindOf = (car: number) => KINDS[car === 0 ? 0 : car === CARS - 1 ? 2 : 1];
/** From how many meters away the plain model does, and from where on nobody sees its shadow or its glass. */
const [PLAIN, DIM] = [42, 160];
const still = new THREE.Matrix4();

/** Copies of one car. Every frame lists the ones that are there. */
async function fleet(kind: string, most: number, runs: boolean) {
  const [near, far, panes] = await Promise.all([partsOf(kind), partsOf(`${kind}-far`), partsOf(`${kind.replace("tail", "nose")}-glass`)]);
  const places = Array.from({ length: most }, () => still);
  const drawn = (parts: typeof near.parts, thin: boolean) =>
    parts.map(({ geometry, local, surface }) => {
      const mesh = instances(thin ? thinned(geometry, 1 / 16) : geometry, paint(surface, { rides: runs, own: true }), places, local);
      mesh.name = kind;
      mesh.receiveShadow = true;
      return mesh;
    });
  const shadow = shadowOf(instances(thinned(mergeGeometries(far.parts.map(({ geometry, local }) => moved(geometry, local, ["position"]))), 1 / 16), new THREE.Material(), places, still)) as THREE.InstancedMesh;
  const lots = { near: drawn(near.parts, false), far: drawn(far.parts, true), shadow: [shadow], glass: panes.parts.map(({ geometry, local }) => instances(geometry, glass(), places, local)) };
  const all = Object.values(lots).flat();
  for (const mesh of all) mesh.frustumCulled = false;
  const add = (meshes: THREE.InstancedMesh[], place: THREE.Matrix4) => {
    for (const mesh of meshes) mesh.setMatrixAt(mesh.count++, place);
  };
  return {
    world: [...lots.near, ...lots.far, shadow],
    air: lots.glass,
    begin() {
      for (const mesh of all) mesh.count = 0;
    },
    add(place: THREE.Matrix4, away: number, inView: boolean) {
      if (away < DIM) add(lots.shadow, place);
      if (!inView) return;
      add(away < PLAIN ? lots.near : lots.far, place);
      if (away < DIM) add(lots.glass, place);
    },
    end() {
      for (const mesh of all) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = mesh.visible;
      }
    },
  };
}

/** `parked` holds the places of cars that stand still, by the name of their model. */
export async function drawTrains(parked: Map<string, THREE.Matrix4[]>) {
  const [running, standing] = await Promise.all([
    Promise.all(KINDS.map((kind) => fleet(kind, kind === "train-car" ? TRAINS * (CARS - 2) : TRAINS, true))),
    Promise.all([...parked].map(async ([kind, places]) => ({ places, cars: await fleet(kind, places.length, false) }))),
  ]);
  const fleets = [...running, ...standing.map(({ cars }) => cars)];
  const lamps = {
    head: Array.from({ length: TRAINS }, (): Lamp => ({ at: new THREE.Vector3(), reach: 24, color: new THREE.Vector3(1, 0.85, 0.62) })),
    tail: Array.from({ length: TRAINS }, (): Lamp => ({ at: new THREE.Vector3(), reach: 9, color: new THREE.Vector3(1, 0.07, 0.03).multiplyScalar(0.8) })),
    inside: Array.from({ length: TRAINS * CARS }, (): Lamp => ({ at: new THREE.Vector3(), reach: 11, color: new THREE.Vector3(1, 0.66, 0.34).multiplyScalar(0.45) })),
  };
  const [position, turn, one, matrix] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1), new THREE.Matrix4()];
  const around = new THREE.Matrix4().makeRotationY(Math.PI);
  const [lens, frustum, room] = [new THREE.Matrix4(), new THREE.Frustum(), new THREE.Sphere(undefined, 11)];
  return {
    world: fleets.flatMap(({ world }) => world),
    air: fleets.flatMap(({ air }) => air),
    lamps: Object.values(lamps).flat(),
    update(time: number, eye: THREE.Camera) {
      frustum.setFromProjectionMatrix(lens.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
      for (const cars of fleets) cars.begin();
      const add = (cars: (typeof fleets)[number]) => {
        room.center.setFromMatrixPosition(matrix);
        cars.add(matrix, Math.max(0, room.center.distanceTo(eye.position) - 9), frustum.intersectsSphere(room));
      };
      for (let train = 0; train < TRAINS; train++)
        for (let car = 0; car < CARS; car++) {
          placeCar(train, car, time, position, turn);
          matrix.compose(position, turn, one);
          lamps.inside[train * CARS + car].at.set(0, 2.2, 0).applyMatrix4(matrix);
          if (!car) lamps.head[train].at.set(0, 1.6, -12).applyMatrix4(matrix);
          // A tail looks back.
          if (car === CARS - 1) {
            lamps.tail[train].at.set(0, 1.4, 10).applyMatrix4(matrix);
            matrix.multiply(around);
          }
          add(running[KINDS.indexOf(kindOf(car))]);
        }
      for (const { places, cars } of standing) for (const place of places) {
        matrix.copy(place);
        add(cars);
      }
      for (const cars of fleets) cars.end();
    },
  };
}
