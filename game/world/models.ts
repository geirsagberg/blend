import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { paint } from "../look/paint";
import type { Box } from "./level";
import { PLACES } from "./places";

const loader = new GLTFLoader();
export const load = async (name: string) => (await loader.loadAsync(`./models/${name}.glb`)).scene;

export const boxGeometry = ({ center, half, turn }: Box) => new THREE.BoxGeometry(half.x * 2, half.y * 2, half.z * 2).applyQuaternion(turn).translate(center.x, center.y, center.z);

const CLOTH = new Set(["linen", "sheet_red", "awning", "awning_gold", "indigo", "coral", "teal_cloth", "purple", "cream"]);

/** Copies further apart than this are drawn separately, so that those out of view cost nothing. */
const CELL = 130;

/** Many copies of one model, drawn as instances. A name such as `street-bay/plaster` swaps the brick for something else. Those that move or run can be placed again later with `move`. */
export async function scatter(variant: string, places: THREE.Matrix4[], life?: "moves" | "runs") {
  const group = new THREE.Group();
  const [name, wall] = variant.split("/");
  const model = await load(name);
  model.updateMatrixWorld(true);
  const cells = new Map<string, THREE.Matrix4[]>();
  // Shadows on the hillsides are too far away to see. The models of a place cast them everywhere, unless it says otherwise.
  const nearRoute = (key: string) => (!name.startsWith("hill-") && (key === "" || key.startsWith("0,"))) || PLACES.some((place) => name.startsWith(`${place.name}-`));
  const shadowless = PLACES.some((place) => place.shadowless?.includes(name));
  for (const place of places) {
    const key = life ? "" : `${Math.round(place.elements[12] / CELL)},${Math.round(place.elements[14] / CELL)}`;
    cells.set(key, [...(cells.get(key) ?? []), place]);
  }
  const parts: { mesh: THREE.InstancedMesh; local: THREE.Matrix4 }[] = [];
  model.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const made = (node.material as THREE.Material).name;
    const surface = wall && made === "brick" ? wall : made;
    const material = paint(surface, { flaps: name.includes("washing") && CLOTH.has(surface), catch: surface === "rail", rides: name.startsWith("train"), runs: life === "runs", own: !!life || surface === "pane" || surface === "window" });
    for (const [cell, spots] of cells) {
      const mesh = new THREE.InstancedMesh(node.geometry, material, spots.length);
      spots.forEach((place, i) => mesh.setMatrixAt(i, place.clone().multiply(node.matrixWorld)));
      mesh.computeBoundingSphere();
      mesh.castShadow = !shadowless && nearRoute(cell);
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
