// Linen on the running line and the rain that spills from the roof.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { AIR } from "../../look/air";
import { glass, view } from "../../look/drift";
import { paint, shared } from "../../look/paint";
import type { Drawing } from "../place";
import { HALL_TUBS, OPENING, ROOM_TUBS, WINDOWS } from "./wash-steps";

type Line = { from: THREE.Vector3; to: THREE.Vector3; sag: number; first: number; apart: number; sheets: [wide: number, long: number][] };
/** The ropes that hoist() in wash_steps.py draws: down from the hoist to the gallery, from the rail of the garden
 * to the pier of the main, and over the lane.
 * `first` and `apart` are where the sheets hang, from 0 to 1 along the rope. */
const LINES: Line[] = [
  { from: new THREE.Vector3(30.86, 14.96, -124.84), to: new THREE.Vector3(23.78, 29.77, -111), sag: 0.8, first: 0.05, apart: 0.099, sheets: [[1.05, 1.9], [0.8, 1.35], [1.15, 1.95], [0.7, 1.2], [1.1, 1.7], [0.95, 1.95], [0.7, 1.3], [1.05, 1.8]] },
  { from: new THREE.Vector3(34.4, 26.1, -123.55), to: new THREE.Vector3(24.4, 24.3, -126.75), sag: 0.4, first: 0.06, apart: 0.152, sheets: [[1.25, 2.1], [1.3, 2.2], [1.2, 1.9], [1.3, 2.2], [1.25, 2.05], [1.2, 2.1]] },
  { from: new THREE.Vector3(38.9, -10, -131.9), to: new THREE.Vector3(45.6, -10.3, -138.95), sag: 0.45, first: 0.08, apart: 0.145, sheets: [[1.1, 1.8], [0.8, 1.3], [1.15, 1.9], [1.05, 1.7], [0.7, 1.2], [1.1, 1.85]] },
];
const COLUMNS = 16;
/** How far down the cloth each row of corners lies. */
const ROWS = [0, 0.1, 0.24, 0.38, 0.52, 0.65, 0.75, 0.81, 0.873, 0.9, 0.918, 1];

/** What hangs on the lines, over and over: tea towels in one color, and sheets with one broad stripe, two thin ones or none. */
const STRIPES = [[], [7, 8, 9], [7, 9], [7, 8, 9], [], [7, 8, 9], [7, 9]];
const TEAL = 0;

function sheets() {
  const count = LINES.reduce((sum, line) => sum + line.sheets.length, 0);
  const cloth = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(3 * count * (COLUMNS + 1) * ROWS.length), 3);
  cloth.setAttribute("position", position);
  // Pinned all over for the shader, since the wind below moves every corner.
  cloth.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(2 * position.count).fill(1), 2));
  const white: number[] = [], red: number[] = [], teal: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const row = Math.floor(i / (COLUMNS + 1)) % ROWS.length, kind = Math.floor(i / (COLUMNS + 1) / ROWS.length) % STRIPES.length;
    if (row === ROWS.length - 1 || i % (COLUMNS + 1) === COLUMNS) continue;
    const j = i + COLUMNS + 1;
    (kind === TEAL ? teal : STRIPES[kind].includes(row) ? red : white).push(i, j, i + 1, j, j + 1, i + 1);
  }
  cloth.setIndex([...white, ...red, ...teal]);
  cloth.addGroup(0, white.length, 0);
  cloth.addGroup(white.length, red.length, 1);
  cloth.addGroup(white.length + red.length, teal.length, 2);
  cloth.boundingSphere = new THREE.Sphere(new THREE.Vector3(34, 10, -125), 29);
  const mesh = new THREE.Mesh(cloth, [paint("wash_linen", { flaps: true }), paint("wash_stripe", { flaps: true }), paint("wash_teal", { flaps: true })]);
  mesh.castShadow = true;
  const pegs = new THREE.InstancedMesh(new THREE.BoxGeometry(.018, .1, .03), paint("wood"), 2 * count);
  pegs.boundingSphere = cloth.boundingSphere;
  const peg = new THREE.Matrix4();
  const { sin, PI } = Math;
  function wind(time: number) {
    // The attendants reel the sheets in to the building when it rains.
    const out = 1 - 0.62 * THREE.MathUtils.smoothstep(shared.uRain.value, 0.12, 0.8);
    let index = 0, n = 0;
    for (const { from, to, sag, first, apart, sheets } of LINES) {
      const way = to.clone().sub(from), flat = Math.hypot(way.x, way.z);
      const [ox, oz] = way.x * way.z < 0 ? [-way.z / flat, way.x / flat] : [way.z / flat, -way.x / flat];
      for (const [i, [wide, long]] of sheets.entries()) {
        const beat = time * 2.1 - n * 1.3, gust = 0.5 + 0.5 * sin(time * 0.7 - n * 0.45);
        for (const v of ROWS) for (let j = 0; j <= COLUMNS; j++) {
          const u = j / COLUMNS, down = v * long;
          const t = (first + i * apart) * out + (u * wide) / way.length();
          const lean = down * (0.16 + 0.26 * gust + 0.08 * sin(beat - v * 2.4));
          const fold = (0.03 + 0.05 * v) * sin(u * 9 + n * 2 + 0.6 * sin(beat - v * 3)) + 0.1 * v * sin(beat * 1.7 - v * 3.5 + u * 2.6);
          // Pleats fall from the pegs, and the loose corners curl.
          const pleat = 0.06 * Math.sqrt(v) * (1.15 - 0.6 * v) * sin(u * (13 + (n % 4) * 3) + n * 1.7 + v * 1.4);
          const curl = 0.55 * v * v * (2 * u - 1) ** 4 * sin(beat * 0.6 + (u < 0.5 ? 0 : 2.2)) * wide * 0.4;
          const push = lean + fold + pleat + curl;
          position.setXYZ(index++, from.x + way.x * t + ox * push,
            from.y + way.y * t - sag * sin(t * PI) - (0.05 + 0.035 * (n % 3)) * sin(u * PI) * (1 - 0.7 * v) - down * (0.97 - 0.12 * gust),
            from.z + way.z * t + oz * push);
        }
        // A peg holds each upper corner to the rope.
        const top = index - ROWS.length * (COLUMNS + 1);
        for (const [k, j] of [1, COLUMNS - 1].entries()) pegs.setMatrixAt(2 * n + k, peg.makeRotationY(Math.atan2(-way.z, way.x)).setPosition(position.getX(top + j), position.getY(top + j) + .01, position.getZ(top + j)));
        n++;
      }
    }
    pegs.instanceMatrix.needsUpdate = true;
    position.needsUpdate = true;
    cloth.computeVertexNormals();
  }
  wind(0);
  return { mesh, pegs, wind };
}

/** Clear panes in the windows of the washing area, one draw for each way the walls run. The glass shader wants its panes upright along z. */
function panes() {
  return (["x", "z"] as const).map((along) => {
    const shapes = WINDOWS.filter((window) => window.along === along).map(({ at, middle, wide, sill, spring, rise }) => {
      const shape = new THREE.Shape().moveTo(-wide / 2, sill).lineTo(wide / 2, sill).lineTo(wide / 2, spring);
      shape.absellipse(0, spring, wide / 2, rise, 0, Math.PI, false);
      // Turned so that the width of the shape runs along z.
      const pane = new THREE.ShapeGeometry(shape, 14).rotateY(-Math.PI / 2);
      return along === "x" ? pane.translate(-at, 0, middle) : pane.translate(at, 0, middle);
    });
    const mesh = new THREE.InstancedMesh(mergeGeometries(shapes), glass(), 1);
    mesh.setMatrixAt(0, along === "x" ? new THREE.Matrix4().makeRotationY(Math.PI / 2) : new THREE.Matrix4());
    mesh.computeBoundingSphere();
    return mesh;
  });
}

const VERTEX = /* glsl */ `
out vec3 at; out vec2 tex; out float deep;
void main() {
  at = (modelMatrix * vec4(position,1.)).xyz; tex = uv;
  vec4 p = viewMatrix * vec4(at,1.); deep = -p.z; gl_Position = projectionMatrix * p;
}`;
const HEAD = /* glsl */ `
in vec3 at; in vec2 tex; in float deep; out vec4 c;
uniform highp sampler2D uDepth; uniform sampler2D uData; uniform vec2 uPixel;
uniform vec3 uSun, uSunColor, uAirLight; uniform float uRain, uWet;
${AIR}
float depth() {
  vec2 uv = gl_FragCoord.xy * uPixel;
  if (texture(uData, uv).w > 3.5) discard;
  return 720. / (3000.12 - (texture(uDepth, uv).r * 2. - 1.) * 2999.88);
}`;

/** Clip the eye ray to the shaft of light. In coordinates sheared along the sun it is a box. */
const SUN = /* glsl */ `${HEAD}
uniform vec4 opening;
void main() {
  vec3 ray = normalize(at - cameraPosition);
  vec3 slope = vec3(uSun.x, 0., uSun.z) / max(.1, uSun.y);
  vec3 origin = cameraPosition + slope * (25. - cameraPosition.y);
  vec3 dir = ray - slope * ray.y;
  vec3 near = (vec3(opening.x,13.,opening.z) + max(vec3(0.),2.6*slope) - origin) / dir;
  vec3 far = (vec3(opening.y,22.4,opening.w) + min(vec3(0.),2.6*slope) - origin) / dir;
  vec3 lo = min(near,far), hi = max(near,far);
  float a = max(0.,max(lo.x,max(lo.y,lo.z))), b = min(min(hi.x,min(hi.y,hi.z)),depth()*length(at-cameraPosition)/deep);
  if (b <= a) discard;
  vec3 p = cameraPosition + ray * (.5*(a+b));
  vec3 leaf = p + slope * (25.-p.y);
  // Leaves along the edge break the light into a few soft rays that run the whole way down.
  float rays = .62 + .38 * smoothstep(.25,.75,noise(vec3(leaf.xz*.55+.12*sin(uTime*.4),3.)));
  float mist = .7 + .3 * noise(p*.4-vec3(.16,.27,.1)*uTime);
  // The edges fade where the ray only just cuts the corner of the shaft.
  float thick = b - a;
  c = vec4(uSunColor * rays * mist * .0021 * thick * smoothstep(0.,2.5,thick) * smoothstep(13.,16.5,p.y+1.), 1.);
}`;
/** Vapor off the hot water: a card per tub that turns to the eye around its foot. */
const VAPOR_VERTEX = /* glsl */ `
out vec3 at; out vec2 tex; out float deep;
void main() {
  tex = uv; at = (modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xyz;
  vec2 to = normalize(cameraPosition.xz - at.xz);
  at += vec3(to.y * position.x, position.y, -to.x * position.x) + vec3(to.x, 0., to.y) * .1;
  vec4 p = viewMatrix * vec4(at,1.); deep = -p.z; gl_Position = projectionMatrix * p;
}`;
const VAPOR = /* glsl */ `${HEAD}
void main() {
  float room = depth() - deep;
  if (room <= 0.) discard;
  float up = tex.y, w = (tex.x - .5) * 2.;
  vec3 p = vec3(at.x*1.5, at.y*1.15 - uTime*.62, at.z*1.5 + uTime*.07);
  float curl = noise(p*.9) - .5;
  float n = .6*noise(p + vec3(curl*1.6,0.,curl)) + .4*noise(p*2.3 + vec3(0.,-uTime*.5,curl*2.));
  float wide = mix(.42, .9, up);
  float a = smoothstep(wide, 0., abs(w + curl*up*.9)) * smoothstep(.22 + .3*up, .8, n);
  a *= smoothstep(0., .1, up) * smoothstep(1., .25, up) * smoothstep(0., .5, room) * smoothstep(.3, 1.6, deep);
  c = vec4(vec3(dot(uAirLight, vec3(.37))) * vec3(1.03,1.,.95) + vec3(.2,.15,.1), a * .6);
}`;
const RUNOFF = /* glsl */ `${HEAD}
void main() {
  if (depth() < deep) discard;
  // Everything that left the spout at one moment stays together, and stretches as it falls faster.
  float down = 1. - tex.y, left = uTime - 1.5 * sqrt(down);
  float load = max(uRain, .42*uWet);
  float w = tex.x - .5 + .05 * sin(left * 3.1) * down;
  float strands = noise(vec3(w*17., left*9., at.x)), clumps = noise(vec3(w*5., left*3.5, at.z));
  float wide = .1 + .32 * sqrt(down) * load;
  float flow = smoothstep(.34, .85, .55*strands + .45*clumps + .2*(1.-down)*load);
  float a = smoothstep(wide, wide*.35, abs(w)) * flow * load * mix(.62, .26, sqrt(down)) * smoothstep(0.,.12,tex.y);
  c = vec4(uAirLight*1.15 + uSunColor*.12, a);
}`;

export async function drawWashSteps(): Promise<Drawing> {
  const { mesh, pegs, wind } = sheets();
  const world = new THREE.Group().add(mesh, pegs);
  const clothCenter = mesh.geometry.boundingSphere!.center;
  const { x0, x1, z0, z1 } = OPENING;
  const uniforms = { ...shared, ...view, opening: { value: new THREE.Vector4(x0, x1, z0, z1) } };
  const air = new THREE.Group();
  const material = { glslVersion: THREE.GLSL3, uniforms, vertexShader: VERTEX, transparent: true, depthTest: false, depthWrite: false };
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(24, 9.5, 16).translate(37, 17.72, -134),
    new THREE.ShaderMaterial({ ...material, fragmentShader: SUN, side: THREE.BackSide, blending: THREE.AdditiveBlending }));
  air.add(shaft);
  const water = new THREE.Group();
  const runoff = new THREE.ShaderMaterial({ ...material, fragmentShader: RUNOFF, side: THREE.DoubleSide });
  // One spout drains the garden, and one the roof of the covered walk.
  for (const place of [
    new THREE.Matrix4().makeRotationY(-Math.atan2(9, 14.6)).setPosition(31.6, 24.64, -126.5).multiply(new THREE.Matrix4().makeTranslation(1.25, 0, 1.55)),
    new THREE.Matrix4().makeTranslation(38, 22.4, -115.65),
  ]) {
    const plane = new THREE.PlaneGeometry(.63, 11.64, 1, 16);
    const points = plane.attributes.position;
    for (let i = 0; i < points.count; i++) points.setZ(i, .29 * Math.sqrt(Math.max(0, 5.82 - points.getY(i))));
    water.add(new THREE.Mesh(plane.translate(0, -5.82, 0).applyMatrix4(place), runoff));
  }
  air.add(water);
  const card = new THREE.PlaneGeometry(1.9, 2.5).translate(0, 1.25, 0);
  const vapor = new THREE.InstancedMesh(card, new THREE.ShaderMaterial({ ...material, vertexShader: VAPOR_VERTEX, fragmentShader: VAPOR, side: THREE.DoubleSide }), HALL_TUBS.length + ROOM_TUBS.length);
  [...HALL_TUBS, ...ROOM_TUBS].forEach((at, i) => vapor.setMatrixAt(i, new THREE.Matrix4().setPosition(at)));
  air.add(vapor, ...panes());
  return { world, air, update(time, eye) {
    air.visible = eye.distanceToSquared(clothCenter) < 100 ** 2;
    if (eye.distanceToSquared(clothCenter) < 180 ** 2) wind(time);
    shaft.visible = shared.uSun.value.y > .55 && shared.uSunColor.value.x > 5;
    water.visible = Math.max(shared.uRain.value, .42 * shared.uWet.value) > .07;
  } };
}
