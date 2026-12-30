// Takes the pictures of the close trees that stand in for them far away: color, coverage, normals, depth, and how much of the sky each leaf sees.
import * as T from "three";
import { AIR } from "../../game/look/air";
import { LEAF_COLOR, LEAVES } from "../../game/look/foliage";
import { shared } from "../../game/look/paint";
import { SURFACES } from "../../game/look/surfaces";
import { AROUND, IMPOSTORS, type Impostor, RINGS, TEXEL, writeImpostors } from "../../game/world/impostors";
import { partsOf } from "../../game/world/models";
import { packBC3 } from "./bc3";

/** Every picture is drawn this many times larger each way, and then averaged. */
const FINE = 4;
/** From how many directions the sky is looked at, and pixels in each look. */
const SKY = 96, LOOK = 512;
/** The trees of a wood on a slope show their trunks below its middle, down to here. The trunk of a single tree is drawn at any distance, so its pictures only hold the crown. */
const ROOTS = -4;

const VERTEX = /* glsl */ `
uniform vec3 uMiddle, uSide, uUp, uOut; uniform vec4 uFrame; // half the width, the middle and half the height of the picture, and how deep it is
out vec3 vAt, vFacing; out vec2 vCloth;
void main() {
  vAt = (modelMatrix * vec4(position, 1.)).xyz - uMiddle;
  vFacing = mat3(modelMatrix) * normal; vCloth = uv;
  gl_Position = vec4(dot(vAt, uSide) / uFrame.x, (dot(vAt, uUp) - uFrame.y) / uFrame.z, -dot(vAt, uOut) / uFrame.w, 1.);
}`;
const FRAGMENT = /* glsl */ `
precision highp float; precision highp sampler2DArray;
in vec3 vAt, vFacing; in vec2 vCloth;
uniform vec3 uMiddle, uSide, uUp, uOut, uColor; uniform float uAmong;
uniform sampler2DArray uLooks; uniform vec3 uLookSide[${SKY}], uLookUp[${SKY}], uLookOut[${SKY}]; uniform float uReach;
#ifdef LOOKING
layout(location = 0) out vec4 far;
#else
layout(location = 0) out vec4 one;
layout(location = 1) out vec4 two;
#endif
const float vOne = .37;
${AIR}
void main() {
  vec4 diffuseColor = vec4(uColor, 1.);
  #ifdef LEAFY
  ${LEAVES}
  if (!stem7 && (row7 < 0. || row7 >= 4. || abs(v7) > width7)) discard;
  ${LEAF_COLOR}
  #endif
  #ifdef LOOKING
    far = vec4(dot(vAt, uOut));
  #else
    vec3 facing = normalize(vFacing);
    facing *= dot(facing, uOut) < 0. ? -1. : 1.;
    float open = 0.;
    for (int k = 0; k < ${SKY}; k++) {
      vec3 at = vec3(vec2(dot(vAt, uLookSide[k]), dot(vAt, uLookUp[k])) / uReach * .5 + .5, float(k));
      float clear = step(textureLod(uLooks, at, 0.).r, dot(vAt, uLookOut[k]) + .3);
      // In a wood, the crowns around this one hide the low part of the sky.
      float rise = uLookOut[k].y / length(uLookOut[k].xz), over = (8. - vAt.y - uMiddle.y) / 9.;
      open += clear * mix(1., smoothstep(-.5, .5, rise - over), uAmong * .8);
    }
    one = vec4(diffuseColor.rgb, open / ${SKY}.);
    two = vec4(dot(facing, uSide), dot(facing, uUp), dot(facing, uOut), dot(vAt, uOut));
  #endif
}`;

type Way = { side: T.Vector3; up: T.Vector3; out: T.Vector3 };
/** The same axes as \`PICTURES\` in \`foliage.ts\` works out. */
function wayAt(around: number, up: number): Way {
  const out = new T.Vector3(Math.sin(around) * Math.cos(up), Math.sin(up), Math.cos(around) * Math.cos(up));
  const side = new T.Vector3(Math.cos(around), 0, -Math.sin(around));
  return { side, up: out.clone().cross(side), out };
}

const renderer = new T.WebGLRenderer({ antialias: false });
renderer.autoClear = false;
const camera = new T.Camera();

async function take(name: string): Promise<Impostor> {
  const { parts } = await partsOf(`${name}-near`);
  const scene = new T.Scene();
  const points: T.Vector3[] = [];
  const uniforms: Record<string, T.IUniform> = {
    uMiddle: { value: new T.Vector3() }, uSide: { value: null }, uUp: { value: null }, uOut: { value: null }, uFrame: { value: new T.Vector4() },
    uAmong: { value: Number(name.includes("wood")) }, uLooks: { value: null }, uReach: { value: 1 }, uNoise: shared.uNoise,
    uLookSide: { value: [] }, uLookUp: { value: [] }, uLookOut: { value: [] },
  };
  let bottom = name.includes("wood") ? ROOTS : Infinity;
  const meshes = parts.map(({ geometry, local, surface }) => {
    const { color } = SURFACES[surface];
    const paint = (looking: boolean) => new T.ShaderMaterial({
      glslVersion: T.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: T.DoubleSide,
      uniforms: { ...uniforms, uColor: { value: new T.Color(color) } },
      defines: { ...(surface !== "trunk" && { LEAFY: "", SPROUT: "" }), ...(looking && { LOOKING: "" }) },
    });
    const mesh = new T.Mesh(geometry, paint(false));
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(local);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const at = geometry.getAttribute("position");
    for (let i = 0; i < at.count; i++) {
      const point = new T.Vector3().fromBufferAttribute(at, i).applyMatrix4(local);
      if (surface !== "trunk") bottom = Math.min(bottom, point.y);
      points.push(point);
    }
    return { mesh, taking: mesh.material as T.Material, looking: paint(true) };
  });
  scene.updateMatrixWorld(true);

  for (const point of points) point.y = Math.max(bottom, point.y);
  const box = new T.Box3().setFromPoints(points);
  const middle: T.Vector3 = box.getCenter(uniforms.uMiddle.value);
  for (const point of points) point.sub(middle);
  const wide = Math.max(...points.map(({ x, z }) => Math.hypot(x, z)));
  const deep = Math.max(...points.map((point) => point.length()));
  const rings = Array.from({ length: RINGS.count }, (_, ring) => T.MathUtils.degToRad(RINGS.from + ring * RINGS.step));
  const ways = rings.map((up) => Array.from({ length: AROUND }, (_, i) => wayAt((i / AROUND) * Math.PI * 2, up)));
  const rows = ways.map((ring): [number, number] => {
    const heights = ring.flatMap(({ up }) => points.map((point) => point.dot(up)));
    return [heights.reduce((a, b) => Math.min(a, b)), heights.reduce((a, b) => Math.max(a, b))];
  });
  const even = (length: number) => Math.ceil(length / TEXEL / 8) * 8;
  const size: [number, number] = [even(wide * 2), even(Math.max(...rows.map(([low, high]) => high - low)))];

  const draw = (way: Way, frame: [number, number, number, number], target: T.WebGLRenderTarget, layer = 0) => {
    Object.assign(uniforms.uSide, { value: way.side });
    Object.assign(uniforms.uUp, { value: way.up });
    Object.assign(uniforms.uOut, { value: way.out });
    uniforms.uFrame.value.set(...frame);
    renderer.setRenderTarget(target, layer);
    renderer.clear();
    renderer.render(scene, camera);
  };

  // First look at the tree from all over the sky.
  const looks = new T.WebGLArrayRenderTarget(LOOK, LOOK, SKY, { type: T.FloatType, format: T.RedFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  renderer.setClearColor(new T.Color(-1e3, -1e3, -1e3), 1);
  for (const { mesh, looking } of meshes) mesh.material = looking;
  const sky = Array.from({ length: SKY }, (_, k) => wayAt(k * 2.39996, Math.asin((k + 0.5) / SKY)));
  sky.forEach((way, k) => draw(way, [deep, 0, deep, deep], looks, k));
  for (const { mesh, taking } of meshes) mesh.material = taking;
  uniforms.uLooks.value = looks.texture;
  uniforms.uReach.value = deep;
  uniforms.uLookSide.value = sky.map(({ side }) => side);
  uniforms.uLookUp.value = sky.map(({ up }) => up);
  uniforms.uLookOut.value = sky.map(({ out }) => out);

  // Then take the pictures.
  renderer.setClearColor(0, 0);
  const [w, h] = size;
  const target = new T.WebGLRenderTarget(w * FINE, h * FINE, { count: 2, type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  const one = new Float32Array(w * h * FINE * FINE * 4), two = new Float32Array(one.length);
  const layers = AROUND * RINGS.count;
  const levels: Uint8Array[][] = [];
  const shapes = new Uint8Array((w / 2) * (h / 2) * 4 * layers);
  for (const [ring, all] of ways.entries()) for (const [i, way] of all.entries()) {
    const [low, high] = rows[ring];
    draw(way, [wide, (low + high) / 2, (high - low) / 2, deep], target);
    renderer.readRenderTargetPixels(target, 0, 0, w * FINE, h * FINE, one, undefined, 0);
    renderer.readRenderTargetPixels(target, 0, 0, w * FINE, h * FINE, two, undefined, 1);
    const layer = ring * AROUND + i;
    levels[layer] = colorLevels(average(one, two, w, h, FINE), w, h);
    shapes.set(shapeOf(average(one, two, w / 2, h / 2, FINE * 2), w / 2, h / 2, deep), layer * (w / 2) * (h / 2) * 4);
  }
  target.dispose();
  looks.dispose();
  const colors = levels[0].map((_, level) => {
    const all = levels.map((each) => each[level]);
    const out = new Uint8Array(all.reduce((sum, { length }) => sum + length, 0));
    all.reduce((at, part) => (out.set(part, at), at + part.length), 0);
    return out;
  });
  return { name, size, middle: middle.toArray(), wide, deep, rows, colors, shapes };
}

/** Averages squares of `fine` by `fine` pixels: color and openness, normal and depth, and coverage. What lies well behind the front of a square doesn't count towards its depth. */
function average(one: Float32Array, two: Float32Array, w: number, h: number, fine: number) {
  const out = new Float32Array(w * h * 9);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let front = -Infinity, count = 0, near = 0;
    const each = (add: (at: number) => void) => {
      for (let j = 0; j < fine; j++) for (let i = 0; i < fine; i++) {
        const at = ((y * fine + j) * w * fine + x * fine + i) * 4;
        // Where nothing was drawn, the normal has no length.
        if (two[at] || two[at + 1] || two[at + 2]) add(at);
      }
    };
    each((at) => { front = Math.max(front, two[at + 3]); });
    const to = (y * w + x) * 9;
    each((at) => {
      count++;
      for (let c = 0; c < 4; c++) out[to + c] += one[at + c];
      for (let c = 0; c < 3; c++) out[to + 4 + c] += two[at + c];
      if (two[at + 3] > front - 1.2) { near++; out[to + 7] += two[at + 3]; }
    });
    if (!count) continue;
    for (let c = 0; c < 7; c++) out[to + c] /= count;
    out[to + 7] /= near;
    out[to + 8] = count / (fine * fine);
  }
  return out;
}

/** Spreads the first `count` values of each pixel into the empty ones around it, so that nothing foreign bleeds in at the edges. `stride` values make a pixel, and the last says how much is there. */
function spread(pixels: Float32Array, w: number, h: number, stride: number) {
  const last = stride - 1;
  if (w <= 1 && h <= 1) return;
  const [hw, hh] = [Math.max(1, Math.ceil(w / 2)), Math.max(1, Math.ceil(h / 2))];
  const half = new Float32Array(hw * hh * stride);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const at = (y * w + x) * stride, to = ((y >> 1) * hw + (x >> 1)) * stride, there = pixels[at + last];
    if (!there) continue;
    for (let c = 0; c < last; c++) half[to + c] += pixels[at + c] * there;
    half[to + last] += there;
  }
  for (let i = 0; i < half.length; i += stride) if (half[i + last]) for (let c = 0; c < last; c++) half[i + c] /= half[i + last];
  spread(half, hw, hh, stride);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const at = (y * w + x) * stride, from = ((y >> 1) * hw + (x >> 1)) * stride;
    if (!pixels[at + last]) for (let c = 0; c < last; c++) pixels[at + c] = half[from + c];
  }
}

const byte = (value: number) => Math.max(0, Math.min(255, Math.round(value * 255)));

/** Color and coverage in every size, packed. A smaller picture keeps as much of the tree as the full one, or it would thin out with distance. */
function colorLevels(from: Float32Array, w: number, h: number) {
  let pixels = new Float32Array(w * h * 4);
  for (let i = 0; i < w * h; i++) pixels.set([from[i * 9], from[i * 9 + 1], from[i * 9 + 2], from[i * 9 + 8]], i * 4);
  let covered = 0;
  for (let i = 3; i < pixels.length; i += 4) covered += pixels[i] / (w * h);
  const out: Uint8Array[] = [];
  for (;;) {
    const cover = Float32Array.from({ length: w * h }, (_, i) => pixels[i * 4 + 3]).sort();
    // The game keeps what is covered by half or more.
    const edge = cover[Math.min(w * h - 1, Math.floor(w * h * (1 - covered)))];
    const more = edge > 0 ? Math.min(4, 0.5 / edge) : 1;
    const full = pixels.slice();
    spread(full, w, h, 4);
    const bytes = new Uint8Array(w * h * 4);
    for (let i = 0; i < bytes.length; i += 4) {
      for (let c = 0; c < 3; c++) bytes[i + c] = byte(Math.sqrt(full[i + c]));
      bytes[i + 3] = byte(pixels[i + 3] * more);
    }
    out.push(packBC3(bytes, w, h));
    if (w === 1 && h === 1) return out;
    const [nw, nh] = [Math.max(1, w >> 1), Math.max(1, h >> 1)];
    const next = new Float32Array(nw * nh * 4);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
      const to = (y * nw + x) * 4;
      let there = 0, count = 0;
      for (let j = 0; j < Math.min(2, h); j++) for (let i = 0; i < Math.min(2, w); i++) {
        const at = ((y * 2 + j) * w + x * 2 + i) * 4;
        for (let c = 0; c < 3; c++) next[to + c] += pixels[at + c] * pixels[at + 3];
        there += pixels[at + 3];
        count++;
      }
      if (there) for (let c = 0; c < 3; c++) next[to + c] /= there;
      next[to + 3] = there / count;
    }
    [pixels, w, h] = [next, nw, nh];
  }
}

/** Normal, depth and openness in four bytes. */
function shapeOf(from: Float32Array, w: number, h: number, deep: number) {
  spread(from, w, h, 9);
  const out = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const [x, y, z] = [4, 5, 6].map((c) => from[i * 9 + c]);
    const long = Math.hypot(x, y, z) || 1;
    out.set([byte((x / long) * 0.5 + 0.5), byte((y / long) * 0.5 + 0.5), byte((from[i * 9 + 7] / deep) * 0.5 + 0.5), byte(from[i * 9 + 3])], i * 4);
  }
  return out;
}

declare global {
  interface Window {
    bake: (made: string) => Promise<string[]>;
  }
}
window.bake = async (made) => {
  const trees: Impostor[] = [];
  const said: string[] = [];
  for (const name of IMPOSTORS) {
    const since = performance.now();
    const tree = await take(name);
    trees.push(tree);
    const memory = tree.colors.reduce((sum, { length }) => sum + length, 0) + tree.shapes.length * 4 / 3;
    said.push(`${name}  ${tree.size.join("x")}, ${AROUND * RINGS.count} pictures, ${(memory / 1e6).toFixed(1)} MB on the graphics card, ${((performance.now() - since) / 1000).toFixed(1)} s`);
  }
  await fetch("/save", { method: "POST", body: writeImpostors(made, trees) });
  return said;
};
