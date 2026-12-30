// Draws the far trees of the hills as cards with pictures of the close ones. `IMPOSTOR` in `foliage.ts` shades them, and `bun run impostors` takes the pictures.
import * as THREE from "three";
import { paint } from "../look/paint";
import { fetchAsset } from "../preload";
import { AROUND, RINGS, type Impostor, readImpostors } from "./impostors";
import { plantings } from "./plantings";

const LAYERS = AROUND * RINGS.count;
/** The cards are sorted again once the eye has moved this far. */
const STRIDE = 8;

function texturesOf({ size: [w, h], colors, shapes }: Impostor) {
  const levels = colors.map((data, level) => ({ data, width: Math.max(1, w >> level), height: Math.max(1, h >> level) }));
  const color = new THREE.CompressedArrayTexture(levels as unknown as ImageData[], w, h, LAYERS, THREE.RGBA_S3TC_DXT5_Format);
  const shape = new THREE.DataArrayTexture(new Uint8Array(shapes), w / 2, h / 2, LAYERS);
  shape.generateMipmaps = true;
  for (const texture of [color, shape]) {
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
  }
  return { color, shape };
}

function stand(tree: Impostor, places: THREE.Matrix4[]) {
  const { color, shape } = texturesOf(tree);
  const material = paint("canopy", { impostor: { name: tree.name, uniforms: {
    uColors: { value: color }, uShapes: { value: shape },
    uMiddle: { value: new THREE.Vector4(...tree.middle, tree.wide) },
    uRows: { value: tree.rows.map((row) => new THREE.Vector2(...row)) },
    uDeep: { value: tree.deep }, uAcross: { value: tree.size[0] / (2 * tree.wide) },
  } } });
  const card = new THREE.InstancedBufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3))
    .setIndex([0, 1, 2, 0, 2, 3]);
  const place = new THREE.InstancedBufferAttribute(new Float32Array(places.length * 4), 4);
  const turn = new THREE.InstancedBufferAttribute(new Float32Array(places.length * 2), 2);
  card.setAttribute("aPlace", place).setAttribute("aTurn", turn);
  card.boundingSphere = new THREE.Sphere().setFromPoints(places.map((matrix) => new THREE.Vector3().setFromMatrixPosition(matrix)));
  const mesh = new THREE.Mesh(card, material);
  mesh.name = tree.name;
  mesh.receiveShadow = true;
  // The list of what hidden scenery to skip leaves these out, since the cards turn.
  mesh.frustumCulled = false;
  const away = new Float32Array(places.length);
  const order = places.map((_, i) => i);
  return { mesh, sort(eye: THREE.Vector3) {
    places.forEach(({ elements: e }, i) => { away[i] = (e[12] - eye.x) ** 2 + (e[13] - eye.y) ** 2 + (e[14] - eye.z) ** 2; });
    // From near to far, so that the crowns in front hide those behind.
    order.sort((a, b) => away[a] - away[b]);
    order.forEach((from, to) => {
      const { elements: e } = places[from];
      const scale = Math.hypot(e[0], e[2]);
      place.setXYZW(to, e[12], e[13], e[14], scale);
      turn.setXY(to, e[0] / scale, e[8] / scale);
    });
    place.needsUpdate = turn.needsUpdate = true;
  } };
}

export async function drawImpostors() {
  const file = await fetchAsset("./models/impostors.bin");
  const { trees } = readImpostors(new Uint8Array(await new Response(file.body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()));
  const group = new THREE.Group();
  const stands = trees.map((tree) => stand(tree, plantings.get(tree.name) ?? []));
  group.add(...stands.map(({ mesh }) => mesh));
  const from = new THREE.Vector3(Infinity, 0, 0);
  return { group, update(eye: THREE.Vector3) {
    if (from.distanceToSquared(eye) < STRIDE ** 2) return;
    from.copy(eye);
    for (const { sort } of stands) sort(eye);
  } };
}
