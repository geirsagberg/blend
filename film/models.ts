import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { paint, repaint } from "./look";

const loader = new GLTFLoader();
export const load = async (name: string) => (await loader.loadAsync(`/models/${name}.glb`)).scene;

export type Spot = { x: number; y: number; d: number; turn?: number; scale?: number };

export const matrixAt = ({ x, y, d, turn = 0, scale = 1 }: Spot) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, -d), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(scale, scale, scale));

/** Many copies of one model, drawn as instances. */
export async function scatter(name: string, spots: Spot[]) {
  const group = new THREE.Group();
  const model = await load(name);
  model.updateMatrixWorld(true);
  model.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const { name, color, map } = node.material as THREE.MeshStandardMaterial;
    const mesh = new THREE.InstancedMesh(node.geometry, paint(name, { color, map }), spots.length);
    spots.forEach((spot, i) => mesh.setMatrixAt(i, matrixAt(spot).multiply(node.matrixWorld)));
    mesh.frustumCulled = false;
    group.add(mesh);
  });
  return group;
}

export async function single(name: string, spot: Spot) {
  const model = repaint(await load(name));
  model.applyMatrix4(matrixAt(spot));
  return model;
}
