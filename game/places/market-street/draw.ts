// The air of market street: a shaft of daylight, rain between the houses, steam from the soup, what the wet slates mirror, and near-only wares and lamp cables.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { AIR, LAMPS } from "../../look/air";
import { view } from "../../look/drift";
import { ROOFS } from "../../look/roofs";
import { paint, shared } from "../../look/paint";
import { STREET } from "../../world/level";
import { moved, partsOf } from "../../world/models";
import { random } from "../../world/place";
import type { Drawing } from "../place";
import { CABLES, EDGES, FLAMES, HEMS, LANE, LANTERNS, MIRROR, POTS, SHAFT, SHAFT_END as END, SHEETS, SLATE, WARES, aimShaft } from "./market-street";

/** How far away small stall wares and cables stay visible. Beyond this they cost zero triangles. */
const WARE_RANGE = 48;
/** Spatial chunk length along the street for distance-culled wares. */
const WARE_CHUNK = 56;

/** How many lanterns the slates mirror at once. */
const NEAR = 30;
/** How far off the shaft is seen, in meters. It fades in over the last part of the way. */
const FAR = 480;
/** How wide the shaft is where it meets the paving, up between the decks, and where it leaves the mirror. */
const [FOOT, HEAD, GLASS] = [8, 5, 4.2];
/** The sheet leans, so one side of its lower edge hangs over the paving. It goes on this far past the foot, as a share of its length, until its light has faded out. */
const TAIL = 0.02;

const own = {
  uTop: { value: SHAFT.top.clone() },
  uFoot: { value: SHAFT.foot.clone() },
  uFlame: { value: Array.from({ length: NEAR }, () => new THREE.Vector4(0, 1e4, 0, 0)) },
  /** How far down in the street the eye is, from 0 above the roofs to 1. */
  uDeep: { value: 0 },
  uFade: { value: 0 },
};
const HEADER = /* glsl */ `
precision highp float; out vec4 c;
uniform highp sampler2D uDepth; uniform sampler2D uData; uniform vec2 uPixel;
uniform vec3 uAirLight, uEye, uTop, uFoot; uniform float uRain, uWet, uLampPower, uDeep, uFade;
${AIR}
/** Distance to the world behind, less the distance to this. */
float gap(float deep) { vec2 uv = gl_FragCoord.xy * uPixel; if (texture(uData, uv).w > 3.5) return -1.; float z = texture(uDepth, uv).r * 2. - 1.; return 2. * .12 * 3000. / (3000.12 - z * 2999.88) - deep; }
`;
const see = (vertexShader: string, fragmentShader: string, add = false) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader, fragmentShader: HEADER + fragmentShader, uniforms: { ...shared, ...view, ...own },
    depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
  });

/** The shaft is one sheet that turns about its own axis to face the eye. */
const SHAFT_VERTEX = /* glsl */ `
uniform vec3 uTop, uFoot, uEye; out vec2 vAt; out float vDeep; out vec3 vSpot;
void main() {
  float up = mix(${(-TAIL).toFixed(3)}, ${END.toFixed(3)}, position.y);
  vec3 axis = normalize(uTop - uFoot), middle = mix(uFoot, uTop, up), side = normalize(cross(axis, uEye - middle));
  // It draws in to the width of the glass.
  float wide = min(mix(${FOOT.toFixed(1)}, ${HEAD.toFixed(1)}, up), ${GLASS.toFixed(1)} + (${END.toFixed(3)} - up) * 9.);
  vAt = vec2(position.x * 2., up); vSpot = middle + side * position.x * 2. * wide;
  vec4 v = viewMatrix * vec4(vSpot, 1.); vDeep = -v.z; gl_Position = projectionMatrix * v;
}`;
const SHAFT_FRAGMENT = /* glsl */ `
in vec2 vAt; in float vDeep; in vec3 vSpot;
void main() {
  float room = gap(vDeep); if (room < -2.) discard;
  float across = exp(-vAt.x * vAt.x * 5.) * smoothstep(1., .6, abs(vAt.x)), core = exp(-vAt.x * vAt.x * 30.);
  float bands = .75 + .5 * noise(vec3(vAt.x * 3.5, vAt.y * .8 + uTime * .03, 2.));
  float falling = .92 + .16 * noise(vec3(vAt.x * 70., vAt.y * 12. + uTime * 1.6, 5.)) * uRain;
  float high = mix(1., .42, smoothstep(.05, .45, vAt.y)) * smoothstep(1., .55, vAt.y) * smoothstep(${(-TAIL).toFixed(3)}, .06, vAt.y);
  // Brightest again where it leaves the glass.
  high *= (1. + .9 * smoothstep(${(END - 0.22).toFixed(3)}, ${END.toFixed(3)}, vAt.y)) * smoothstep(${END.toFixed(3)}, ${(END - 0.025).toFixed(3)}, vAt.y);
  float a = (across * .75 + core * .45) * bands * falling * high * smoothstep(-2., 2.5, room) * (.35 + .65 * uDeep) * uFade;
  c = vec4(vec3(.78, .96, .88) * uAirLight * 4.4 * a, 0.);
}`;

/** A sheet just over the paving that holds only what the wet slates throw back. */
const MIRROR_VERTEX = /* glsl */ `
out vec3 vAt; out float vDeep;
void main() { vAt = position; vec4 v = viewMatrix * vec4(position, 1.); vDeep = -v.z; gl_Position = projectionMatrix * v; }`;
const MIRROR_FRAGMENT = /* glsl */ `
in vec3 vAt; in float vDeep; uniform vec4 uFlame[${NEAR}];
/** Light from one point, off a surface of small ripples that lean every way. */
float glint(vec3 to, vec3 eye, vec2 lean, float spread) {
  vec3 h = normalize(to) + eye; vec2 s = h.xz / h.y - lean;
  return exp(-dot(s, s) / spread);
}
void main() {
  if (uEye.y < vAt.y || gap(vDeep) < -.06) discard;
  vec3 eye = normalize(uEye - vAt); float away = distance(uEye, vAt);
  // Every slate leans its own way, and water shivers on top of it.
  bool lane = abs(vAt.x - ${LANE.x.toFixed(1)}) < ${(LANE.wide / 2).toFixed(1)};
  float course = floor((${LANE.from.toFixed(1)} - vAt.z) / ${SLATE.deep}), along = fract((${LANE.from.toFixed(1)} - vAt.z) / ${SLATE.deep});
  float across_ = (vAt.x - ${LANE.x.toFixed(1)}) / ${SLATE.wide} + mod(course, 2.) * .5;
  float stone = hash(vec3(floor(across_), course, 3.)), other = hash(vec3(floor(across_), course, 8.));
  float fade = smoothstep(70., 25., away);
  float seam = lane ? mix(1., smoothstep(.0, .07, along) * smoothstep(1., .93, along) * smoothstep(0., .04, fract(across_)) * smoothstep(1., .96, fract(across_)), fade) : .8;
  vec2 lean = (vec2(stone, other) - .5) * (lane ? .05 : .02);
  vec2 q = vAt.xz * vec2(2.3, 3.4);
  lean += (vec2(noise(vec3(q, uTime * .6)), noise(vec3(q + 31., uTime * .6))) - .5) * .11 + (vec2(noise(vec3(q * 4.3, uTime * 1.4)), noise(vec3(q * 4.3 + 17., uTime * 1.4))) - .5) * .10;
  lean *= vec2(.42, 1.);
  float film = seam * (.35 + .65 * other) * (.45 + .75 * noise(vec3(vAt.xz * .9, 7.)));
  vec3 sum = vec3(0.);
  for (int i = 0; i < ${NEAR}; i++) {
    vec3 to = uFlame[i].xyz - vAt; float d = length(to);
    if (d > 40. || uFlame[i].w <= 0.) continue;
    float facing = .05 + .95 * pow(1. - max(0., dot(eye, normalize(normalize(to) + eye))), 4.);
    sum += vec3(1., .52, .16) * glint(to, eye, lean, .0036) * facing * (1. - d / 40.) * 15. * uFlame[i].w;
  }
  sum *= uLampPower;
  // The shaft is a long light, taken a piece at a time.
  float pale = 0.;
  for (int i = 0; i < 7; i++) {
    vec3 to = mix(uFoot, uTop, .03 + .11 * float(i)) - vAt;
    float facing = .04 + .96 * pow(1. - max(0., dot(eye, normalize(normalize(to) + eye))), 4.);
    pale += glint(to, eye, lean, .012) * facing * (1. - .1 * float(i));
  }
  sum += vec3(.62, .9, .86) * uAirLight * pale * 11.;
  // The paving under the well is lit itself.
  float under = exp(-dot(vAt.xz - uFoot.xz, vAt.xz - uFoot.xz) / 26.);
  sum += vec3(.62, .9, .86) * uAirLight * under * 2.6;
  // Rain stands up in sparks where it hits.
  float spark = smoothstep(.80, .92, noise(vec3(vAt.xz * vec2(30., 44.), uTime * 3.))) * smoothstep(16., 5., away) * uRain;
  sum += uAirLight * spark * .4;
  c = vec4(sum * film * uWet * uDeep * exp(-away * .008), 0.);
}`;

/** Rain that breaks on an edge, and drops that fall from a hem. `aFall` is how far a drop has to fall. */
const SPLASH_VERTEX = /* glsl */ `
in vec3 aSpot; in vec2 aFall; uniform float uTime, uRain, uDeep; uniform vec3 uEye; out vec2 vAt; out float vDeep, vShow;
${ROOFS}
void main() {
  bool drip = aFall.x > 0.; float near = distance(aSpot, uEye), beat = fract(uTime * (drip ? .9 : 2.2 + aFall.y) + aFall.y * 61.);
  vec3 at = aSpot, side = normalize(cross(vec3(0., 1., 0.), uEye - at));
  float fall = 4.9 * beat * beat / .81, tall = drip ? .03 + .08 * beat : .015 + .035 * aFall.y;
  if (drip) at.y -= fall; else at.y += .02 + .05 * beat;
  tall *= smoothstep(-1., 7., near);
  vShow = uRain * uDeep * smoothstep(60., 20., near) * (drip ? 1. : 1. - roofed(aSpot + vec3(0., .2, 0.))) * (drip ? step(fall, aFall.x) * .4 : (1. - beat) * step(.35, fract(sin(aFall.y * 97. + floor(uTime * (2.2 + aFall.y) + aFall.y * 61.) * 7.3) * 437.5)));
  if (vShow < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }
  at += side * position.x * (.001 + .0016 * near) + vec3(0., position.y * (tall + .0008 * near), 0.);
  vec4 v = viewMatrix * vec4(at, 1.); vDeep = -v.z; vAt = position.xy * 2.; gl_Position = projectionMatrix * v;
}`;
const SPLASH_FRAGMENT = /* glsl */ `
in vec2 vAt; in float vDeep, vShow;
void main() {
  if (vShow < .01 || gap(vDeep) < -.15) discard;
  float a = (1. - vAt.x * vAt.x) * (1. - vAt.y * vAt.y) * vShow;
  c = vec4(vec3(.95, .95, .92) * uAirLight * 4.6 * a, a * .25);
}`;

/** Glints where water runs over canvas and glaze. `aRun` is the way it runs. */
const GLINT_VERTEX = /* glsl */ `
in vec3 aSpot, aRun; in float aOne; uniform float uTime, uWet, uDeep; uniform vec3 uEye; out vec2 vAt; out float vDeep, vShow;
void main() {
  float near = distance(aSpot, uEye), move = fract(aOne * 31. + uTime * .25);
  vec3 to = normalize(uEye - aSpot), at = aSpot + aRun * (move * .25 - .12) + to * .03, side = normalize(cross(aRun, to));
  float twinkle = .35 + .65 * fract(sin(aOne * 911. + floor(uTime * 5. + aOne * 40.)) * 437.5);
  vShow = uWet * uDeep * smoothstep(45., 12., near) * smoothstep(0., .2, move) * smoothstep(1., .7, move) * smoothstep(1.5, 4., near) * twinkle * (.12 + .88 * pow(aOne, 4.));
  if (vShow < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }
  at += side * position.x * (.001 + .0015 * near) + aRun * position.y * (.012 + .0016 * near + .05 * aOne * aOne);
  vec4 v = viewMatrix * vec4(at, 1.); vDeep = -v.z; vAt = position.xy * 2.; gl_Position = projectionMatrix * v;
}`;
const GLINT_FRAGMENT = /* glsl */ `
in vec2 vAt; in float vDeep, vShow;
void main() {
  if (vShow < .01 || gap(vDeep) < -.12) discard;
  c = vec4(vec3(.92, .95, .95) * uAirLight * 4. * (1. - vAt.x * vAt.x) * (1. - vAt.y * vAt.y) * vShow, 0.);
}`;

/** The glow of a flame behind frosted glass. */
const FLAME_VERTEX = /* glsl */ `
in vec3 aSpot; uniform vec3 uEye; out vec2 vAt; out float vDeep, vShow;
void main() {
  vec3 to = normalize(uEye - aSpot), side = normalize(cross(vec3(0., 1., 0.), to));
  float near = distance(uEye, aSpot); vShow = smoothstep(90., 40., near);
  vec4 v = viewMatrix * vec4(aSpot + (side * position.x + cross(to, side) * position.y) * .9, 1.); vDeep = -v.z; vAt = position.xy * .9; gl_Position = projectionMatrix * v;
}`;
const FLAME_FRAGMENT = /* glsl */ `
in vec2 vAt; in float vDeep, vShow;
void main() {
  if (gap(vDeep) < -.22) discard;
  vec2 q = vAt / vec2(1., 1.25); q.y += .01;
  float d = length(q), edge = smoothstep(.45, .2, d), waver = .95 + .05 * sin(uTime * 9. + vDeep);
  vec3 glow = vec3(1., .74, .38) * 2.2 * exp(-d * d / .0012) + vec3(1., .46, .10) * (.8 * exp(-d * d / .007) + .12 * exp(-d * 9.));
  c = vec4(glow * edge * waver * uLampPower * vShow, 0.);
}`;

/** Wet edges are never quite sharp, so some of each one always faces the nearest lamp. This finds them in what is already drawn. */
const RIM_VERTEX = /* glsl */ `
out vec3 vRay;
void main() {
  vec4 p = inverse(projectionMatrix) * vec4(position.xy * 2., 1., 1.); vec3 v = p.xyz / p.w;
  vRay = transpose(mat3(viewMatrix)) * (v / -v.z); gl_Position = vec4(position.xy * 2., 0., 1.);
}`;
const RIM_FRAGMENT = /* glsl */ `
in vec3 vRay; uniform vec4 uLamp[${LAMPS}]; uniform vec3 uLampColor[${LAMPS}];
float deep(vec2 uv) { return 2. * .12 * 3000. / (3000.12 - (texture(uDepth, uv).r * 2. - 1.) * 2999.88); }
vec3 way(vec2 o) { vec3 n = vec3(o, 1. - abs(o.x) - abs(o.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); }
void main() {
  vec2 uv = gl_FragCoord.xy * uPixel; vec4 here = texture(uData, uv);
  if (here.w < .5 || here.w > 2.5) discard;
  float z = deep(uv); if (z > 60. || z < .6) discard;
  vec3 dx = dFdx(vRay), dy = dFdy(vRay); float rim = 0., wide = clamp(.0055 / (z * 1.4 * uPixel.y), 1., 3.);
  for (int i = 0; i < 2; i++) {
    vec2 step_ = (i == 0 ? vec2(1., 0.) : vec2(0., 1.)) * wide; vec3 turn = (i == 0 ? dx : dy) * wide;
    vec2 ua = uv - step_ * uPixel, ub = uv + step_ * uPixel; float za = deep(ua), zb = deep(ub);
    vec3 a = (vRay - turn) * za, b = (vRay + turn) * zb; float jump = .03 * z + .05;
    // A corner that turns towards the eye, or the end of something with nothing close behind it.
    if (abs(za + zb - 2. * z) < jump) rim = max(rim, smoothstep(.45, 1.1, dot(way(texture(uData, ub).xy) - way(texture(uData, ua).xy), normalize(b - a))));
    else if (zb - z > jump) rim = max(rim, i == 0 ? .5 : 1.);
    else if (za - z > jump) rim = max(rim, i == 0 ? .5 : .1);
  }
  if (rim < .02) discard;
  vec3 at = uEye + vRay * z, sum = uAirLight * .35;
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 to = uLamp[i].xyz - at; float d2 = dot(to, to), reach = uLamp[i].w; if (d2 > reach * reach) continue;
    float fall = 1. - d2 / (reach * reach); sum += uLampColor[i] * uLampPower * fall * fall * 26. / (d2 + 1.6);
  }
  float broken = smoothstep(.42, .74, noise(at * 2.3) * .6 + noise(at * 19.) * .4);
  float thin = min(1., .018 / (z * 1.4 * uPixel.y)) * smoothstep(60., 25., z);
  c = vec4(min(sum, vec3(4.)) * rim * (.05 + .95 * broken) * thin * uDeep * mix(.4, 1., uWet) * (way(here.xy).y > .8 ? .13 : .29) / (.6 + .4 * wide), 0.);
}`;

const STEAM_VERTEX = /* glsl */ `
out vec2 vAt; out float vDeep, vLife, vOne; uniform float uTime; uniform vec3 uEye, uPot;
void main() {
  float i = float(gl_InstanceID); vOne = fract(i * .618); vLife = fract(uTime * .22 + i / 9.);
  vec3 at = uPot + vec3(sin(vLife * 5. + i) * .12 + vLife * .16, vLife * 1.35, cos(vLife * 4. + i * 2.) * .1);
  vec3 to = normalize(uEye - at), side = normalize(cross(vec3(0., 1., 0.), to));
  at += (side * position.x + cross(to, side) * position.y) * (.34 + .75 * vLife);
  vAt = position.xy * 2.; vec4 v = viewMatrix * vec4(at, 1.); vDeep = -v.z; gl_Position = projectionMatrix * v;
}`;
const STEAM_FRAGMENT = /* glsl */ `
in vec2 vAt; in float vDeep, vLife, vOne;
void main() {
  float room = gap(vDeep); if (room < 0.) discard;
  float curl = fbm(vec3(vAt * 1.5 + vOne * 19. - vec2(0., uTime * .3), uTime * .3));
  float a = smoothstep(.4, .85, curl + .35 - .4 * length(vAt)) * smoothstep(1., .4, length(vAt)) * smoothstep(0., .15, vLife) * smoothstep(1., .4, vLife) * .30 * smoothstep(0., .3, room);
  c = vec4(mix(vec3(.55, .43, .3) * uLampPower * .35, uAirLight * 1.8, smoothstep(.1, .9, vLife)) * a, a);
}`;

export async function drawMarketStreet(): Promise<Drawing> {
  const world = new THREE.Group();
  const air = new THREE.Group();
  // Distance-culled chunks of small wares, merchant tools, trade signs, upper props and drain peelings.
  const warePaints = new Map<string, THREE.Material>();
  const shadeWare = (surface: string, warm: boolean) => {
    const key = warm ? `${surface} w` : surface;
    return warePaints.get(key) ?? warePaints.set(key, paint(surface, { merged: true, warm })).get(key)!;
  };
  const loadedWares = await Promise.all([...WARES].map(async ([name, places]) => ({ places, ...(await partsOf(name)) })));
  const byChunk = new Map<number, Map<string, { surface: string; warm: boolean; pieces: THREE.BufferGeometry[] }>>();
  for (const { parts, places } of loadedWares) {
    for (const place of places) {
      const cell = Math.floor(place.elements[14] / WARE_CHUNK);
      const surfaces = byChunk.get(cell) ?? byChunk.set(cell, new Map()).get(cell)!;
      for (const { geometry, local, surface, options } of parts) {
        const matrix = place.clone().multiply(local);
        const piece = moved(geometry, matrix, ["position", "normal", "uv", "aWarm"]);
        const [x, y, z] = matrix.elements.slice(12);
        const one = x * 0.317 + y * 0.731 + z * 0.173;
        piece.setAttribute("aOne", new THREE.Float32BufferAttribute(new Float32Array(piece.getAttribute("position").count).fill(one - Math.floor(one)), 1));
        const bucket = surfaces.get(surface);
        if (bucket) {
          if (options.warm) bucket.warm = true;
          bucket.pieces.push(piece);
        } else {
          surfaces.set(surface, { surface, warm: options.warm, pieces: [piece] });
        }
      }
    }
  }
  const chunks: { group: THREE.Group; box: THREE.Box3 }[] = [];
  for (const surfaces of byChunk.values()) {
    const group = new THREE.Group();
    const box = new THREE.Box3();
    for (const { surface, warm, pieces } of surfaces.values()) {
      if (!warm) for (const p of pieces) p.deleteAttribute("aWarm");
      const geometry = mergeGeometries(pieces);
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      box.union(geometry.boundingBox!);
      const mesh = new THREE.Mesh(geometry, shadeWare(surface, warm));
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    group.visible = false;
    world.add(group);
    chunks.push({ group, box });
  }

  // Overhead cables feeding the stall lanterns, merged into one light mesh.
  const cableMeshes: THREE.BufferGeometry[] = [];
  for (const [a, b] of CABLES) {
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= Math.min(0.45, a.distanceTo(b) * 0.08 + 0.08);
    cableMeshes.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 6, 0.011, 4, false));
  }
  let cables: THREE.Mesh | undefined;
  if (cableMeshes.length) {
    cables = new THREE.Mesh(mergeGeometries(cableMeshes), paint("cable"));
    cables.visible = false;
    world.add(cables);
  }

  // The baths once paid for the blank end of the station hall, which everyone who walks up from the quay sees. The painters hung from
  // the coping and stopped well above the reach of the street.
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 8.87).rotateY(Math.PI).translate(11.5, -13.35, -348.502), paint("brick_sign"));
  sign.receiveShadow = true;
  world.add(sign);

  const add = (geometry: THREE.BufferGeometry, material: THREE.ShaderMaterial, order: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    air.add(mesh);
    return mesh;
  };
  const sheet = () => new THREE.PlaneGeometry(1, 1);
  const many = (count: number) => {
    const geometry = new THREE.InstancedBufferGeometry().copy(sheet() as unknown as THREE.InstancedBufferGeometry);
    geometry.instanceCount = count;
    return geometry;
  };
  // Down the street, and up past the bridge where it narrows.
  const wetFloor = see(MIRROR_VERTEX, MIRROR_FRAGMENT, true);
  for (const [wide, deep, x, z] of [[57, 254, 6.5, -267], [23, 60, -2.5, -110]]) add(new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2).translate(x, STREET + 0.045, z), wetFloor, -3);
  const shaft = add(sheet().translate(0, 0.5, 0), see(SHAFT_VERTEX, SHAFT_FRAGMENT, true), -2);
  const steams: { mesh: THREE.Mesh; pot: THREE.Vector3 }[] = [];
  for (const pot of POTS) {
    const steam = see(STEAM_VERTEX, STEAM_FRAGMENT);
    steam.uniforms.uPot = { value: pot };
    steams.push({ mesh: add(many(9), steam, -1), pot });
  }
  const roll = random(8);
  const flames = many(FLAMES.length);
  flames.setAttribute("aSpot", new THREE.InstancedBufferAttribute(new Float32Array(FLAMES.flatMap((at) => at.toArray())), 3));
  const flamesMesh = add(flames, see(FLAME_VERTEX, FLAME_FRAGMENT, true), 0);
  const flamesBox = new THREE.Box3().setFromPoints(FLAMES);
  add(sheet(), see(RIM_VERTEX, RIM_FRAGMENT, true), -4);

  // Splashes and glints fade out within 60 m and 45 m of the eye, so splitting them along the street skips the distant ones.
  const BAND = 40;
  const splashBands = new Map<number, { spots: number[]; falls: number[]; box: THREE.Box3 }>();
  const point = new THREE.Vector3();
  const spread = (from: THREE.Vector3, to: THREE.Vector3, each: number, wide: number, drip: boolean) => {
    for (let n = Math.round(from.distanceTo(to) * each); n > 0; n--) {
      const at = from.clone().lerp(to, roll());
      const [x, y, z] = [at.x + (roll() - 0.5) * wide, at.y, at.z + (roll() - 0.5) * wide];
      const key = Math.floor(z / BAND);
      const band = splashBands.get(key) ?? splashBands.set(key, { spots: [], falls: [], box: new THREE.Box3() }).get(key)!;
      band.spots.push(x, y, z);
      band.falls.push(drip ? y - STREET : 0, roll());
      band.box.expandByPoint(point.set(x, y, z));
    }
  };
  for (const [from, to, wide] of EDGES) spread(from, to, 14 + wide * 40, wide, false);
  for (const [from, to] of HEMS) spread(from, to, 4, 0.03, true);
  const splashMaterial = see(SPLASH_VERTEX, SPLASH_FRAGMENT);
  const splashes = [...splashBands.values()].map(({ spots, falls, box }) => {
    const geometry = many(spots.length / 3);
    geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(new Float32Array(spots), 3));
    geometry.setAttribute("aFall", new THREE.InstancedBufferAttribute(new Float32Array(falls), 2));
    return { mesh: add(geometry, splashMaterial, 1), box };
  });

  const glintBands = new Map<number, { spots: number[]; runs: number[]; ones: number[]; box: THREE.Box3 }>();
  for (const [corner, along, down] of SHEETS)
    for (let n = Math.round(along.length() * down.length() * 70); n > 0; n--) {
      // Water gathers in the same few folds.
      const [u, v] = [roll(), roll()];
      const at = corner.clone().addScaledVector(along, u + 0.03 * Math.sin(u * along.length() * 9 + v * 2)).addScaledVector(down, v);
      const key = Math.floor(at.z / BAND);
      const band = glintBands.get(key) ?? glintBands.set(key, { spots: [], runs: [], ones: [], box: new THREE.Box3() }).get(key)!;
      band.spots.push(at.x, at.y, at.z);
      const run = down.clone().normalize();
      band.runs.push(run.x, run.y, run.z);
      band.ones.push(roll());
      band.box.expandByPoint(at);
    }
  const glintMaterial = see(GLINT_VERTEX, GLINT_FRAGMENT, true);
  const glints = [...glintBands.values()].map(({ spots, runs, ones, box }) => {
    const geometry = many(ones.length);
    geometry.setAttribute("aSpot", new THREE.InstancedBufferAttribute(new Float32Array(spots), 3));
    geometry.setAttribute("aRun", new THREE.InstancedBufferAttribute(new Float32Array(runs), 3));
    geometry.setAttribute("aOne", new THREE.InstancedBufferAttribute(new Float32Array(ones), 1));
    return { mesh: add(geometry, glintMaterial, 0), box };
  });

  return {
    world,
    air,
    update(_, eye, _camera, poses) {
      const inStreet = eye.x > -60 && eye.x < 80 && eye.z > -430 && eye.z < -40;
      const showWares = inStreet && eye.y < 2;
      for (const { group, box } of chunks) group.visible = showWares && box.distanceToPoint(eye) < WARE_RANGE;
      if (cables) cables.visible = showWares && eye.z < -130 && eye.z > -355;
      own.uDeep.value = 1 - THREE.MathUtils.smoothstep(eye.y, -8, 14);
      const away = SHAFT.foot.distanceTo(eye);
      air.visible = away < FAR;
      if (!air.visible) return;
      own.uFade.value = 1 - THREE.MathUtils.smoothstep(away, FAR * 0.6, FAR);
      if (poses) aimShaft(poses[MIRROR], { top: own.uTop.value, foot: own.uFoot.value });
      const deep = inStreet && own.uDeep.value > 0.04;
      const raining = deep && shared.uRain.value > 0;
      const wet = deep && shared.uWet.value > 0;
      // From above the roofs only the shaft shows.
      for (const mesh of air.children) mesh.visible = mesh === shaft || deep;
      for (const { mesh, pot } of steams) mesh.visible = deep && pot.distanceTo(eye) < 52;
      flamesMesh.visible = deep && flamesBox.distanceToPoint(eye) < 90;
      for (const { mesh, box } of splashes) mesh.visible = raining && box.distanceToPoint(eye) < 60;
      for (const { mesh, box } of glints) mesh.visible = wet && box.distanceToPoint(eye) < 45;
      if (!deep) return;
      // The one after the last is where they fade out, so none comes or goes at once.
      const near = LANTERNS.map((at) => ({ at, away: at.distanceTo(eye) })).sort((a, b) => a.away - b.away).slice(0, NEAR + 1);
      const edge = near[NEAR]?.away ?? 99;
      own.uFlame.value.forEach((flame, i) => near[i] && flame.set(near[i].at.x, near[i].at.y, near[i].at.z, THREE.MathUtils.smoothstep(edge - near[i].away, 0, 7)));
    },
  };
}
