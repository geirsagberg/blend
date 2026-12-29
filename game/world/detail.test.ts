import { expect, test } from "bun:test";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { compress } from "../../models/compress";
import { readModel } from "./models";
import { REACHES, detailOf, detailsAt, merge } from "./detail";
import { modelDetail, readModelDetail, writeDetail, writeModelDetail, type ModelDetail } from "./model-detail";
import { bakeIndices, bakeList } from "./simplify";

const detailed = (meshes: THREE.Mesh[]) => detailsAt(meshes.map((mesh) => detailOf(mesh, bakeIndices)));

const ball = () => new THREE.SphereGeometry(1, 48, 24);
const seen = (geometry: THREE.BufferGeometry, away: number) => {
  const mesh = new THREE.Mesh(geometry);
  detailed([mesh])(new THREE.Vector3(0, 0, away));
  return mesh.geometry.index!.count / 3;
};

test("a model is drawn in full up close and with fewer triangles further away", () => {
  const whole = seen(ball(), 5);
  expect(whole).toBe(ball().index!.count / 3);
  expect(seen(ball(), 80)).toBeLessThan(whole / 2);
  expect(seen(ball(), 500)).toBeLessThan(seen(ball(), 80));
});

test("loose leaves do not vanish from afar", () => {
  const leaves = merge(Array.from({ length: 40 }, (_, i) => {
    const source = new THREE.PlaneGeometry(0.1, 0.1);
    return { source, matrix: new THREE.Matrix4(), moved: source.clone().translate(i * 0.2, 0, 0) };
  }));
  expect(seen(leaves, 500)).toBe(80);
});

test("a merged mesh is as simple from afar as its pieces are", () => {
  const source = ball();
  const pair = merge([0, 5].map((x) => ({ source, matrix: new THREE.Matrix4(), moved: source.clone().translate(x, 0, 0) })));
  expect(seen(pair, 300)).toBe(seen(source, 300) * 2);
});

test("a thing is left out once it is less than three pixels long, unless it glows", () => {
  const pair = (surface: string) => {
    const source = new THREE.BoxGeometry(1, 0.1, 0.1);
    const mesh = new THREE.Mesh(merge([0, 80].map((x) => ({ source, matrix: new THREE.Matrix4(), moved: source.clone().translate(x, 0, 0) }))), Object.assign(new THREE.MeshBasicMaterial(), { name: surface }));
    const update = detailed([mesh]);
    return [190, 220].map((away) => {
      update(new THREE.Vector3(0, 0, away));
      return mesh.visible;
    });
  };
  expect(pair("iron")).toEqual([true, false]);
  expect(pair("lamp")).toEqual([true, true]);
});

test("a packed model reads the same triangles as the detail build", async () => {
  const source = await Bun.file(new URL("../../models/hill-oak-0.glb", import.meta.url)).arrayBuffer();
  const trunkOf = async (bytes: ArrayBuffer) => {
    const { scene } = await readModel(bytes);
    let trunk: THREE.BufferGeometry | undefined;
    scene.traverse((part) => {
      if (part instanceof THREE.Mesh && part.material.name === "trunk") trunk = part.geometry;
    });
    return trunk!;
  };
  const detail: ModelDetail = new Map();
  const tree = new THREE.Mesh(modelDetail(await trunkOf(source), detail, "trunk"));
  const expected = detailOf(tree, bakeList);
  const packed = writeModelDetail(await compress(source), Bun.gzipSync(writeDetail(detail)));
  const restored = new THREE.Mesh(modelDetail(await trunkOf(packed), await readModelDetail(packed), "trunk"));
  for (const [key, attribute] of Object.entries(tree.geometry.attributes)) {
    expect(restored.geometry.getAttribute(key).array).toEqual(attribute.array);
  }
  const actual = detailOf(restored);
  expect(actual.levels.map(({ geometry }) => geometry.index?.array)).toEqual(expected.levels.map(({ geometry }) => geometry.index?.array));
});

test("a tree on the hills keeps its trunk from every side, however far away it is", async () => {
  /** How much of a shape faces one way. */
  const shown = (geometry: THREE.BufferGeometry, turn: number) => {
    const way = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn));
    const [at, index] = [geometry.getAttribute("position"), geometry.index!];
    let sum = 0;
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(at, index.getX(i + k)));
      sum += Math.max(0, b.sub(a).cross(c.sub(a)).dot(way) / 2);
    }
    return sum;
  };
  const thin: string[] = [];
  for (const name of ["hill-pine", "hill-oak-0", "hill-oak-1", "hill-cypress", "hill-blossom"]) {
    const { scene } = await new GLTFLoader().parseAsync(await Bun.file(new URL(`../../models/${name}.glb`, import.meta.url)).arrayBuffer(), "");
    scene.traverse((part) => {
      if (!(part instanceof THREE.Mesh) || part.material.name !== "trunk") return;
      const mesh = new THREE.Mesh<THREE.BufferGeometry>(part.geometry);
      const update = detailed([mesh]);
      for (const away of REACHES) {
        update(away);
        for (let turn = 0; turn < 6; turn++) if (shown(mesh.geometry, turn) < shown(part.geometry, turn) * 0.4) thin.push(`${name} from ${away} m`);
      }
    });
  }
  expect(thin).toEqual([]);
});
