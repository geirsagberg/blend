// Things in the air that you see through: puffs of steam and streaks of wind. They are drawn over the finished world.
import * as THREE from "three";
import { AIR, LAMPS } from "./air";
import { ROOFS } from "./roofs";
import { shared } from "./paint";
import type { Vent } from "../world/city";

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

const STREAK_VERTEX = /* glsl */ `
out vec2 vUv; out float vDeep, vOne; out vec3 vAt;
void main() {
  vec4 w = instanceMatrix * vec4(position, 1.); vAt = w.xyz; vUv = uv; vOne = fract(float(gl_InstanceID) * .618);
  vec4 v = viewMatrix * w; vDeep = -v.z; gl_Position = projectionMatrix * v;
}`;
/** What the lamps around `center` give a puff or a plume. */
const LAMPLIGHT = /* glsl */ `vec3 lampSum = vec3(0.), lampDir = vec3(0., .001, 0.);
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 to = uLamp[i].xyz - center; float d2 = dot(to, to), reach = uLamp[i].w * 1.45;
    if (d2 >= reach * reach) continue;
    float f = 1. - d2 / (reach * reach);
    vec3 add_ = uLampColor[i] * f * f * 20. / (d2 * .3 + 2.0);
    lampSum += add_;
    lampDir += normalize(to) * dot(add_, vec3(.33));
  }
  vLamp = lampSum; vLampDir = normalize(lampDir);`;
const PUFF_VERTEX = /* glsl */ `
in vec2 aInfo;
uniform vec4 uLamp[${LAMPS}]; uniform vec3 uLampColor[${LAMPS}]; uniform vec3 uEye;
out vec2 vUv, vInfo; out float vDeep, vOne, vRadius; out vec3 vAt, vRight, vUp, vFwd, vLamp, vLampDir;
void main() {
  float radius = length(instanceMatrix[0].xyz) * .5;
  if (radius < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 center = instanceMatrix[3].xyz;
  vec4 w = instanceMatrix * vec4(position, 1.);
  vAt = w.xyz; vUv = uv; vInfo = aInfo; vOne = fract(float(gl_InstanceID) * .618); vRadius = radius;
  vRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vFwd = normalize(uEye - center);
  ${LAMPLIGHT}
  vec4 v = viewMatrix * w; vDeep = -v.z; gl_Position = projectionMatrix * v;
}`;
/** The start of a shader for something you see through: its uniforms, and how far behind it the world stands. */
export const SEE_THROUGH = /* glsl */ `
precision highp float; out vec4 c;
uniform highp sampler2D uDepth; uniform sampler2D uData; uniform vec2 uPixel; uniform vec3 uAirLight, uSunColor, uSun, uEye; uniform float uShow, uLampPower;
${AIR}
/** Distance to the world behind, less the distance to this. */
float gap(float deep) { vec2 uv = gl_FragCoord.xy * uPixel; if (texture(uData, uv).w > 3.5) return -1.; float z = texture(uDepth, uv).r * 2. - 1.; return 2. * .12 * 3000. / (3000.12 - z * 2999.88) - deep; }
`;
const PUFF = /* glsl */ `${SEE_THROUGH}
in vec2 vUv, vInfo; in float vDeep, vOne, vRadius; in vec3 vAt, vRight, vUp, vFwd, vLamp, vLampDir;
void main() {
  vec2 e = (vUv - .5) * 2.; float r2 = dot(e, e);
  if (r2 >= 1.) discard;
  float sphere = sqrt(1. - r2);
  float thick = max(.35, vRadius * sphere);
  float depthFade = smoothstep(-thick * .35, thick * 1.3, gap(vDeep));
  if (depthFade < .004) discard;

  float life = vInfo.x;
  float ang = vInfo.y + (vOne > .5 ? 1. : -1.) * (life * 1.6 + uTime * .14);
  float ca = cos(ang), sa = sin(ang);
  vec2 re = mat2(ca, -sa, sa, ca) * e;
  vec3 p0 = vec3(re * 1.35 + vOne * 17., uTime * .13 + vOne * 9. - life * .9);
  float n1 = noise(p0);
  float n2 = noise(p0 * 2.2 + vec3(n1 * .9, -life * .75 - uTime * .18, 7.3));
  float billow = n1 * .58 + n2 * .42;

  float radial = smoothstep(1., .12, sqrt(r2));
  float thresh = mix(.24, .62, life);
  float body_ = smoothstep(thresh, thresh + .52, billow * .88 + radial * .7) * radial;
  float env = smoothstep(0., .06, life) * (1. - smoothstep(.38, 1., life));
  float a = body_ * env * depthFade * .48 * smoothstep(1.2, 4.4, vDeep) * smoothstep(185., 105., vDeep);
  if (a < .003) discard;

  // Soft 3D normal shaped by the inner billows so the sun and nearby lamps light one side and leave the other in shadow.
  vec2 grad = vec2(n2 - n1, billow - .5) * .95;
  vec3 n = normalize(vRight * (e.x * .8 + grad.x) + vUp * (e.y * .8 + grad.y) + vFwd * max(.15, sphere));
  vec3 lit = uAirLight * mix(.36, 1., skyOpen(vAt.y)) * (.55 + .45 * n.y + .2 * (1. - body_));
  float sunSide = clamp(dot(n, uSun) * .6 + .4, 0., 1.);
  float silver = pow(max(0., dot(normalize(vAt - uEye), uSun)), 3.) * (1. - body_ * .55);
  lit += uSunColor * sunThrough(vAt, uSun) * (.06 + .56 * sunSide * sunSide + .36 * silver);
  float lampSide = clamp(dot(n, vLampDir) * .55 + .45, 0., 1.);
  lit += vLamp * uLampPower * (.35 + .85 * lampSide);
  c = vec4(lit * a, a);
}`;
/** A plume widens evenly from the mouth of its chimney, and leans over with the wind. */
const PLUME_VERTEX = /* glsl */ `${AIR}
const float MOUTH = .13, WIDENS = .56;
in vec4 aVent; in float aRise;
uniform vec4 uLamp[${LAMPS}]; uniform vec3 uLampColor[${LAMPS}]; uniform vec3 uEye;
out float vAcross, vUp, vDeep, vRadius, vRolls; flat out float vOne; out vec3 vAt, vSide, vAxis, vFwd, vLamp, vLampDir;
void main() {
  float up = position.y, radius = aVent.w * (MOUTH + WIDENS * up), rise = aRise * 1.5, lean = rise * .62;
  vec3 center = aVent.xyz + vec3(BREEZE.x * lean * up * up, rise * up, BREEZE.y * lean * up * up);
  vAxis = normalize(vec3(BREEZE.x * lean * 2. * up, rise, BREEZE.y * lean * 2. * up));
  vFwd = normalize(uEye - center); vSide = normalize(cross(vAxis, vFwd)); vFwd = cross(vSide, vAxis);
  vAcross = position.x * 1.35; vUp = up; vRadius = radius; vOne = fract(float(gl_InstanceID) * .618);
  // Counted in its own widths, so the billows grow as it widens.
  vRolls = rise / (aVent.w * WIDENS) * log(1. + WIDENS / MOUTH * up);
  vAt = center + vSide * vAcross * radius;
  ${LAMPLIGHT}
  vec4 v = viewMatrix * vec4(vAt, 1.); vDeep = -v.z; gl_Position = projectionMatrix * v;
}`;
const PLUME = /* glsl */ `${SEE_THROUGH}
in float vAcross, vUp, vDeep, vRadius, vRolls; flat in float vOne; in vec3 vAt, vSide, vAxis, vFwd, vLamp, vLampDir;
/** Round billows with creases between them. */
float billows(vec3 p) { return abs(noise(p) * 2. - 1.) * 1.1 + abs(noise(p * 2.3 + 11.) * 2. - 1.) * .5; }
void main() {
  // Billows overtake each other, so they never stack in rings.
  float rolls = vRolls * 1.05 - uTime * (.7 + .5 * vOne), warp = noise(vec3(vAcross * .9 + vOne * 20., rolls * .6, uTime * .1)) - .5;
  vec3 p = vec3(vAcross * 1.7 + warp * 1.2 + vOne * 40., rolls + warp * 1.9 + vAcross * (vOne - .5) * 1.6, vOne * 90. + uTime * .16);
  // The whole column sways, more the higher it gets.
  float across = vAcross + (noise(vec3(vOne * 60., vRolls * .5 - uTime * .45, 4.)) - .5) * 1.1 * min(1., vUp * 2.5);
  float sphere = sqrt(max(0., 1. - across * across)), roll = billows(p);
  float body_ = 1. - across * across * 1.25 + (roll - .55) * mix(.7, 1.15, vUp) - .75 * smoothstep(.15, 1., vUp);
  float a = smoothstep(0., mix(.5, 2.1, vUp), body_) * smoothstep(0., .02, vUp) * mix(.74, .46, vUp) * smoothstep(1., .7, vUp) * (.72 + .5 * roll);
  a *= smoothstep(1.2, 4.4, vDeep) * smoothstep(260., 170., vDeep);
  if (a < .004) discard;
  float thick = max(.3, vRadius * sphere);
  a *= smoothstep(-thick * .35, thick * 1.3, gap(vDeep));
  if (a < .004) discard;
  // Billows are bright towards the sun, and the creases behind them dark.
  vec3 toSun = vec3(dot(uSun, vSide), dot(uSun, vAxis), 0.);
  float slope = roll - billows(p + toSun * .32);
  vec3 n = normalize(vSide * across + vFwd * max(.2, sphere) + vAxis * .25);
  vec3 lit = uAirLight * mix(.36, 1., skyOpen(vAt.y)) * (.62 + .3 * n.y + .3 * (roll - .5));
  float sunSide = clamp(dot(n, uSun) * .55 + .45 + slope * .75, 0., 1.4);
  float silver = pow(max(0., dot(normalize(vAt - uEye), uSun)), 3.) * (1. - .6 * smoothstep(0., .8, body_));
  lit += uSunColor * sunThrough(vAt, uSun) * (.05 + .52 * sunSide * sunSide + .36 * silver);
  lit += vLamp * uLampPower * (.35 + .85 * clamp(dot(n, vLampDir) * .55 + .45 + .4 * (roll - .5), 0., 1.));
  c = vec4(lit * a, a);
}`;
const STREAK = /* glsl */ `${SEE_THROUGH}
in vec2 vUv; in float vDeep, vOne; in vec3 vAt;
void main() {
  if (gap(vDeep) < 0.) discard;
  float a = (1. - pow(abs(vUv.x * 2. - 1.), 2.)) * (1. - pow(abs(vUv.y * 2. - 1.), 2.)) * .13 * (.4 + .6 * vOne) * uShow;
  c = vec4(uAirLight * 1.3 * a, a * .5);
}`;

/** Drawn over the finished world, in front of what stands further away. */
export const seeThrough = { depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;

/** Columns of steam that rise from the mouths of chimneys. */
export function drawPlumes(vents: Vent[]) {
  const strip = new THREE.PlaneGeometry(2, 1, 1, 10).translate(0, 0.5, 0);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = strip.index;
  geometry.setAttribute("position", strip.getAttribute("position"));
  geometry.setAttribute("aVent", new THREE.InstancedBufferAttribute(Float32Array.from(vents.flatMap(({ at, size }) => [at.x, at.y, at.z, size])), 4));
  geometry.setAttribute("aRise", new THREE.InstancedBufferAttribute(Float32Array.from(vents.map(({ rise }) => rise)), 1));
  geometry.instanceCount = vents.length;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PLUME_VERTEX, fragmentShader: PLUME, uniforms: { ...shared, ...view }, ...seeThrough }));
  mesh.frustumCulled = false;
  return mesh;
}

export function drifting(kind: "puff" | "streak", count: number) {
  const show = { value: 1 };
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: kind === "puff" ? PUFF_VERTEX : STREAK_VERTEX, fragmentShader: kind === "puff" ? PUFF : STREAK, uniforms: { ...shared, ...view, uShow: show },
    ...seeThrough,
  });
  const geometry = new THREE.PlaneGeometry(1, 1);
  const info = kind === "puff" ? new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 2 }, (_, i) => (i % 2 ? (i >> 1) * 2.39996 : 0.38)), 2) : null;
  if (info) geometry.setAttribute("aInfo", info);
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  return {
    mesh,
    show,
    setInfo(slot: number, life: number, spin: number) {
      if (!info) return;
      info.setXY(slot, life, spin);
      info.needsUpdate = true;
    },
  };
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
    ...seeThrough,
  });
