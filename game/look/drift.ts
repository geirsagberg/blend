// Things in the air that you see through: puffs of steam and streaks of wind. They are drawn over the finished world.
import * as THREE from "three";
import { AIR } from "./air";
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
