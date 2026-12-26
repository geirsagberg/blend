// Things in the air that you see through: puffs of steam and streaks of wind. They are drawn over the finished world.
import * as THREE from "three";
import { AIR } from "./air";
import { ROOFS } from "./roofs";
import { shared } from "./paint";

/** What the painter knows about the current view. */
export const view = {
  uDepth: { value: null as THREE.Texture | null },
  uData: { value: null as THREE.Texture | null },
  uPixel: { value: new THREE.Vector2() },
  uEye: { value: new THREE.Vector3() },
  uAirLight: { value: new THREE.Vector3() },
  /** How fast the eye moves. */
  uFlow: { value: new THREE.Vector3() },
};
/** The layer for falling rain. It is drawn after the motion blur, because drops do not move with what stands behind them. */
export const RAIN_LAYER = 2;
/** Thick air, which costs too much to work out for every pixel. It is drawn into the half-size picture of the steam. */
export const THICK_LAYER = 4;

const VERTEX = /* glsl */ `
out vec2 vUv; out float vDeep, vOne; out vec3 vAt;
void main() {
  vec4 w = instanceMatrix * vec4(position, 1.); vAt = w.xyz; vUv = uv; vOne = fract(float(gl_InstanceID) * .618);
  vec4 v = viewMatrix * w; vDeep = -v.z; gl_Position = projectionMatrix * v;
}`;
const HEAD = /* glsl */ `
precision highp float; in vec2 vUv; in float vDeep, vOne; in vec3 vAt; out vec4 c;
uniform highp sampler2D uDepth; uniform sampler2D uData; uniform vec2 uPixel; uniform vec3 uAirLight, uSunColor, uSun, uEye; uniform float uShow;
${AIR}
/** Distance to the world behind, less the distance to this. */
float gap() { vec2 uv = gl_FragCoord.xy * uPixel; if (texture(uData, uv).w > 3.5) return -1.; float z = texture(uDepth, uv).r * 2. - 1.; return 2. * .12 * 3000. / (3000.12 - z * 2999.88) - vDeep; }
`;
const PUFF = /* glsl */ `${HEAD}
void main() {
  float room = gap(); if (room < 0.) discard;
  vec2 e = (vUv - .5) * 2.;
  float curl = fbm(vec3(vUv * 3.4 + vOne * 17. - vec2(0., uTime * .12), uTime * .25 + vOne * 5.));
  float body_ = smoothstep(.42, .95, curl * 1.25 + (1. - length(e)) * .75 - .3) * (1. - smoothstep(.45, 1., length(e)));
  float a = body_ * .34 * smoothstep(0., 1.6, room) * smoothstep(1.5, 5., vDeep) * smoothstep(170., 90., vDeep);
  vec3 lit = uAirLight * mix(.45, 1., skyOpen(vAt.y)) * (.75 + .4 * e.y) + uSunColor * .16 * sunThrough(vAt, uSun);
  c = vec4(lit * a, a);
}`;
const STREAK = /* glsl */ `${HEAD}
void main() {
  if (gap() < 0.) discard;
  float a = (1. - pow(abs(vUv.x * 2. - 1.), 2.)) * (1. - pow(abs(vUv.y * 2. - 1.), 2.)) * .13 * (.4 + .6 * vOne) * uShow;
  c = vec4(uAirLight * 1.3 * a, a * .5);
}`;

export function drifting(kind: "puff" | "streak", count: number) {
  const show = { value: 1 };
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: kind === "puff" ? PUFF : STREAK, uniforms: { ...shared, ...view, uShow: show },
    depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, count);
  mesh.frustumCulled = false;
  return { mesh, show };
}

const PANE_VERTEX = /* glsl */ `
out vec3 vAt, vOut, vSpot; out float vDeep;
void main() {
  vec4 w = instanceMatrix * vec4(position, 1.); vAt = w.xyz; vSpot = position; vOut = mat3(instanceMatrix) * normal;
  vec4 v = viewMatrix * w; vDeep = -v.z; gl_Position = projectionMatrix * v;
}`;
/** Glass: the sky it mirrors, a film of dirt that is thickest along the edges, and drops when it rains. */
const PANE = /* glsl */ `
precision highp float; in vec3 vAt, vOut, vSpot; in float vDeep; out vec4 c;
uniform highp sampler2D uDepth; uniform sampler2D uData; uniform vec2 uPixel; uniform vec3 uAirLight, uSunColor, uSun, uEye; uniform float uRain, uBlend; uniform samplerCube uLight, uNextLight;
${AIR}${ROOFS}
void main() {
  vec2 uv = gl_FragCoord.xy * uPixel; float z = texture(uDepth, uv).r * 2. - 1.;
  if (2. * .12 * 3000. / (3000.12 - z * 2999.88) < vDeep - .01 || texture(uData, uv).w > 3.5) discard;
  vec3 look = normalize(vAt - uEye), n = normalize(vOut); if (dot(n, look) > 0.) n = -n;
  float open_ = 1. - roofed(vAt + n * .5), wet = uRain * open_ * smoothstep(40., 8., vDeep);
  if (wet > 0.) {
    // Drops hang on the glass, and some have run together into trails.
    vec2 at = vec2(vSpot.z, vSpot.y) * 38.; vec2 id = floor(at); float h = hash(vec3(id, 2.));
    vec2 off = fract(at) - .5 - (vec2(fract(h * 17.), fract(h * 41.)) - .5) * .5; float size = .1 + .3 * fract(h * 7.);
    float bead = step(.62, h) * smoothstep(size, size * .6, length(off)), trail = smoothstep(.60, .68, noise(vec3(vSpot.z * 11., vSpot.y * .9 + uTime * .12, 4.)));
    n = normalize(n + vec3(0., 1., 0.) * (off.y * bead * 4. + (trail - .5) * .1) * wet + cross(n, vec3(0., 1., 0.)) * off.x * bead * 4. * wet);
  }
  vec3 r = reflect(look, n);
  vec3 sky = mix(textureLod(uLight, r, 1.).rgb, textureLod(uNextLight, r, 1.).rgb, uBlend) * pow(skyOpen(vAt.y), 2.) * (1. - .9 * sheltered(vAt + n));
  float bare = .04 + .7 * pow(1. - max(0., -dot(look, n)), 5.);
  float film = .02 + .07 * smoothstep(.45, .8, noise(vSpot * vec3(2., 3., 2.)) * .6 + noise(vSpot * 9.) * .4);
  c = vec4(sky * bare + uAirLight * film * .2 * mix(.2, 1., open_), film + bare * .8);
}`;
/** The material for instanced glass. It belongs in the air, over the finished world. */
export const glass = () =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: PANE_VERTEX, fragmentShader: PANE, uniforms: { ...shared, ...view },
    depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
