import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { paint } from "../look/paint";

const loader = new GLTFLoader();
export const load = async (name: string) => (await loader.loadAsync(`./models/${name}.glb`)).scene;

export type Spot = { x: number; y: number; z: number; turn?: number; scale?: number };
const UP = new THREE.Vector3(0, 1, 0);
export const matrixAt = ({ x, y, z, turn = 0, scale = 1 }: Spot) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, turn), new THREE.Vector3(scale, scale, scale));

const CLOTH = new Set(["awning", "awning_gold", "indigo", "coral", "teal_cloth", "purple", "cream"]);

/** Copies further apart than this are drawn separately, so that those out of view cost nothing. */
const CELL = 130;

/** Many copies of one model, drawn as instances. Those that move or run can be placed again later with `move`. */
export async function scatter(name: string, places: THREE.Matrix4[], life?: "moves" | "runs") {
  const group = new THREE.Group();
  const model = await load(name);
  model.updateMatrixWorld(true);
  const cells = new Map<string, THREE.Matrix4[]>();
  // Shadows on the hillsides are too far away to see.
  const nearRoute = (key: string) => key === "" || key.startsWith("0,");
  for (const place of places) {
    const key = life ? "" : `${Math.round(place.elements[12] / CELL)},${Math.round(place.elements[14] / CELL)}`;
    cells.set(key, [...(cells.get(key) ?? []), place]);
  }
  const parts: { mesh: THREE.InstancedMesh; local: THREE.Matrix4 }[] = [];
  model.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const { name: surface } = node.material as THREE.Material;
    const material = paint(surface, { flaps: name === "washing" && CLOTH.has(surface), catch: surface === "rail", rides: name.startsWith("train"), runs: life === "runs", own: !!life || surface === "pane" || surface === "window" });
    for (const [cell, spots] of cells) {
      const mesh = new THREE.InstancedMesh(node.geometry, material, spots.length);
      spots.forEach((place, i) => mesh.setMatrixAt(i, place.clone().multiply(node.matrixWorld)));
      mesh.computeBoundingSphere();
      mesh.castShadow = nearRoute(cell);
      mesh.receiveShadow = true;
      parts.push({ mesh, local: node.matrixWorld.clone() });
      group.add(mesh);
    }
  });
  const scratch = new THREE.Matrix4();
  const move = (i: number, place: THREE.Matrix4) => {
    for (const { mesh, local } of parts) {
      mesh.frustumCulled = false;
      mesh.setMatrixAt(i, scratch.multiplyMatrices(place, local));
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  return { group, move };
}
