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

/** Many copies of one model, drawn as instances. `move` places a copy again later. */
export async function scatter(name: string, places: THREE.Matrix4[], runs = false) {
  const group = new THREE.Group();
  const model = await load(name);
  model.updateMatrixWorld(true);
  const parts: { mesh: THREE.InstancedMesh; local: THREE.Matrix4 }[] = [];
  model.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const source = node.material as THREE.MeshStandardMaterial;
    const material = paint(source.name, { color: source.color, flaps: name === "washing" && CLOTH.has(source.name), catch: source.name === "rail", rides: name.startsWith("train"), runs });
    const mesh = new THREE.InstancedMesh(node.geometry, material, places.length);
    places.forEach((place, i) => mesh.setMatrixAt(i, place.clone().multiply(node.matrixWorld)));
    mesh.computeBoundingSphere();
    parts.push({ mesh, local: node.matrixWorld.clone() });
    group.add(mesh);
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
