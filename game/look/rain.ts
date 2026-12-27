// Rain everywhere in the city: fine streaks at different depths, varied splashes on the topmost surface, and heavy drops off roof and pipe edges.
import * as THREE from "three";
import { AIR, LAMPS } from "./air";
import { RAIN_LAYER } from "./drift";
import { ROOFS } from "./roofs";

const STREAKS = 8500;
const SPLASHES = 3200;
const DRIPS = 1400;

const COMMON = /* glsl */ `
precision highp float; out vec4 c;
uniform highp sampler2D uDepth; uniform sampler2D uData; uniform vec2 uPixel;
uniform vec3 uAirLight, uEye; uniform float uRain, uLampPower;
${AIR}
float depthAt(vec2 uv) { float z = texture(uDepth, uv).r * 2. - 1.; return 2. * .12 * 3000. / (3000.12 - z * 2999.88); }
float gap(float deep) { vec2 uv = gl_FragCoord.xy * uPixel; if (texture(uData, uv).w > 3.5) return -1.; return depthAt(uv) - deep; }
`;

const LAMP_GLOW = /* glsl */ `
uniform vec4 uLamp[${LAMPS}]; uniform vec3 uLampColor[${LAMPS}];
vec3 lampGlow(vec3 at, float scale) {
  vec3 sum = vec3(0.);
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 to = uLamp[i].xyz - at; float d2 = dot(to, to), reach = uLamp[i].w;
    if (d2 >= reach * reach) continue;
    float f = 1. - d2 / (reach * reach);
    sum += uLampColor[i] * f * f * scale / (d2 + 2.4);
  }
  return sum;
}
`;

/** Fine falling streaks split across three depth shells so rain has parallax and never reads as scratches on the lens. */
const STREAK_VERTEX = /* glsl */ `
in vec4 seed;
uniform float uRain, uLampPower; uniform vec3 uEye, uFlow, uAirLight;
${AIR}${ROOFS}${LAMP_GLOW}
out vec2 vAt; out float vDeep, vShow; out vec3 vColor;
void main() {
  float layer = seed.w;
  float nearShell = step(layer, .16), farShell = step(.62, layer);
  vec3 box = nearShell > .5 ? vec3(10., 10., 10.) : farShell > .5 ? vec3(54., 28., 54.) : vec3(26., 18., 26.);
  float minD = nearShell > .5 ? 1.5 : farShell > .5 ? 11. : 4.0;
  float maxD = nearShell > .5 ? 5.6 : farShell > .5 ? 31. : 15.5;
  float speed = .82 + .36 * fract(layer * 13.7);
  float open_ = skyOpen(uEye.y);
  vec3 fall = mix(vec3(.55, -16.5, .45), vec3(2.1, -17.5, 2.5), open_);
  fall.xz += (seed.xy - .5) * .45;
  vec3 at = mod(seed.xyz * box + fall * uTime * speed - uEye, box) - box * .5 + uEye;

  float near = distance(at, uEye);
  float clear_ = smoothstep(-.1, .45, at.y - topAt(at.xz));
  float alphaBase = nearShell > .5 ? .22 : farShell > .5 ? .25 : .36;
  vShow = uRain * clear_ * alphaBase * smoothstep(minD, minD + 1.5, near) * smoothstep(maxD, maxD - 3.5, near);
  vec4 vc = viewMatrix * vec4(at, 1.);
  if (vShow < .006 || vc.z > -.5) { gl_Position = vec4(2., 2., 2., 1.); return; }

  vec3 rel = fall - uFlow * .85;
  vec3 along = normalize(rel), side = normalize(cross(along, normalize(uEye - at)));
  float lenScale = nearShell > .5 ? .72 : farShell > .5 ? 1.35 : 1.05;
  float long_ = (.14 + .011 * length(rel)) * lenScale * (.75 + .5 * fract(layer * 29.3));
  float halfW = (nearShell > .5 ? .0014 : farShell > .5 ? .0028 : .0018) + .0005 * near;
  at += along * position.y * long_ + side * position.x * halfW;

  vec3 col = uAirLight * mix(2.2, 3.1, open_) * (.65 + .7 * fract(layer * 7.3));
  col += lampGlow(at, 26.) * uLampPower;
  vColor = min(col, vec3(3.8));

  vec4 v = viewMatrix * vec4(at, 1.); vDeep = -v.z; vAt = position.xy * 2.; gl_Position = projectionMatrix * v;
}`;
const STREAK_FRAGMENT = /* glsl */ `
in vec2 vAt; in float vDeep, vShow; in vec3 vColor;
void main() {
  if (vShow < .006 || gap(vDeep) < 0.) discard;
  float across = exp(-vAt.x * vAt.x * 4.5);
  float along = smoothstep(-1., -.5, vAt.y) * smoothstep(1., -.35, vAt.y);
  float a = across * along * vShow;
  c = vec4(vColor * a, a * .32);
}`;

/** Varied splashes on the topmost solid surface around Pim: asymmetric crowns and leaping beads on stone, delicate rebounds on standing water. */
const SPLASH_VERTEX = /* glsl */ `
in vec4 seed;
uniform highp sampler2D uDepth; uniform sampler2D uData;
uniform float uRain, uLampPower; uniform vec3 uEye, uAirLight;
${AIR}${ROOFS}${LAMP_GLOW}
out vec2 vAt; out float vDeep, vShow, vAge, vWet, vLean, vVar, vDown; out vec3 vColor;
vec3 unoct(vec2 o) { vec3 n = vec3(o, 1. - abs(o.x) - abs(o.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); }
void main() {
  float rate = 1.8 + seed.z * 2.2;
  float beat = uTime * rate + seed.w * 89.3, age = fract(beat), turn = floor(beat);
  vec2 box = vec2(20.);
  vec2 at2 = mod(fract(seed.xy + vec2(.37, .71) * turn) * box - uEye.xz, box) - box * .5 + uEye.xz;
  float top = topAt(at2);
  if (top < -48. || abs(top - uEye.y) > 22.) { gl_Position = vec4(2., 2., 2., 1.); return; }

  vec3 at = vec3(at2.x, top + .018, at2.y);
  vec4 v0 = viewMatrix * vec4(at, 1.), p0 = projectionMatrix * v0;
  if (p0.w <= .4 || max(abs(p0.x), abs(p0.y)) > p0.w * 1.05) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec2 uv = p0.xy / p0.w * .5 + .5;
  vec4 data = texture(uData, uv);
  if (data.w < .5 || data.w > 3.5) { gl_Position = vec4(2., 2., 2., 1.); return; }
  if (unoct(data.xy).y < .65) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float near = distance(at, uEye);
  float z = texture(uDepth, uv).r * 2. - 1.;
  float surf = 2. * .12 * 3000. / (3000.12 - z * 2999.88);
  if (abs(surf + v0.z) > .12 + .14 * near / max(.35, abs(uEye.y - at.y))) { gl_Position = vec4(2., 2., 2., 1.); return; }

  float h1 = hash(vec3(seed.xy * 97., turn + 1.));
  float h2 = hash(vec3(seed.xy * 53., turn + 7.));
  float h3 = hash(vec3(seed.xy * 71., turn + 13.));
  float show = uRain * (1. - smoothstep(.62, 1., age)) * smoothstep(.8, 1.9, near) * smoothstep(12.5, 5.5, near);
  if (show < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }

  float wet = data.w > 1.1 && data.w < 1.4 ? 1. : smoothstep(.45, .85, data.z);
  float down = clamp((uEye.y - at.y) / max(.5, near), 0., 1.);
  float scale = .65 + 1.05 * h1;
  vec3 toEye = normalize(uEye - at);
  vec3 side = normalize(cross(vec3(0., 1., 0.), toEye));
  // Tilt the splash partly onto the ground when viewed steeply from above so beads scatter across the stone.
  vec3 flatBack = normalize(vec3(toEye.x, 0., toEye.z) + 1e-4);
  vec3 upAxis = normalize(mix(vec3(0., 1., 0.), flatBack, down * .72));
  float wide = (.036 + .064 * age) * scale + .0014 * near;
  float tall = (.028 + .058 * sin(3.14159 * min(1., age * 1.05))) * scale + .0011 * near;
  at += side * position.x * wide + upAxis * (position.y + .5) * tall;

  vShow = show; vAge = age; vWet = wet; vLean = (h2 - .5) * .72; vVar = h3; vDown = down;
  vec3 col = uAirLight * 2.7 + lampGlow(at, 22.) * uLampPower;
  vColor = min(col, vec3(4.0));
  vec4 v = viewMatrix * vec4(at, 1.); vDeep = -v.z; vAt = position.xy * 2.; gl_Position = projectionMatrix * v;
}`;
const SPLASH_FRAGMENT = /* glsl */ `
in vec2 vAt; in float vDeep, vShow, vAge, vWet, vLean, vVar, vDown; in vec3 vColor;
float bead(vec2 p, vec2 at, float r) { return smoothstep(r, r * .22, length(p - at)); }
void main() {
  if (vShow < .01 || gap(vDeep) < -.12) discard;
  float up = vAt.y * .5 + .5;
  vec2 p = vec2(vAt.x, up);
  float a = 0.;

  // On stone: a small irregular crown early, breaking into 4 flying beads of different heights and leans.
  float stone = 0.;
  float spread = .22 + .65 * vAge;
  float burst = (1. - smoothstep(.05, .42, vAge));
  // Asymmetric micro-crown near the impact point early in life.
  float lx = vAt.x - vLean * up;
  float rimL = -.22 - .38 * up - .12 * vVar, rimR = .22 + .38 * up + .12 * (1. - vVar);
  float crown = (smoothstep(.16, .03, abs(lx - rimL)) + smoothstep(.16, .03, abs(lx - rimR))) * smoothstep(.55, .1, up) * burst * .75;
  stone = max(stone, crown);
  // Base impact flash.
  stone = max(stone, smoothstep(.42, .0, length(vec2(vAt.x * 1.3, up * 3.8))) * (1. - smoothstep(.08, .35, vAge)) * .7);
  // Four distinct leaping beads along varied ballistic arcs; from above they scatter radially on the stone.
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    float s = fract(vVar * (7.3 + fk * 4.1) + fk * .37);
    float ang = (fk + .25 + .5 * s) * 1.5708 + vLean * 2.;
    float side_ = (k < 2 ? -1. : 1.) * (.22 + .7 * s);
    float peak = .4 + .6 * fract(vVar * (13.1 + fk * 5.7));
    float arcY = max(.04, peak * 4. * vAge * (1. - .86 * vAge));
    vec2 arcPos = vec2(side_ * spread + vLean * arcY, arcY);
    vec2 topPos = vec2(cos(ang), sin(ang) * .45 + .45) * (.22 + .65 * vAge);
    float r = (.12 + .055 * fract(s * 9.3)) * (1. - .3 * vAge);
    stone = max(stone, bead(p, mix(arcPos, topPos, smoothstep(.45, .9, vDown)), r));
  }

  // On standing water: paint.ts draws the expanding rings, so add only a delicate early crown and central rebound droplet.
  float water = 0.;
  float jetY = clamp((vAge - .12) * 1.6, 0., 1.);
  float jet = bead(p, vec2(vLean * .16, .12 + .78 * sin(3.14159 * jetY)), .13 * (1. - .35 * jetY)) * smoothstep(.08, .22, vAge) * (1. - .55 * vDown);
  water = max(jet, crown * .55 * (1. - .5 * vDown));

  a = mix(stone, water, vWet) * vShow;
  if (a < .01) discard;
  c = vec4(vColor * a, a * .32);
}`;

/** Heavy drops that gather and fall from edges of roofs, balconies, viaducts and pipes using the city roof map. */
const DRIP_VERTEX = /* glsl */ `
in vec4 seed;
uniform float uRain, uLampPower; uniform vec3 uEye, uAirLight;
${AIR}${ROOFS}${LAMP_GLOW}
out vec2 vAt; out float vDeep, vShow; out vec3 vColor;
void main() {
  vec2 box = vec2(24.);
  vec2 at2 = mod(seed.xy * box - uEye.xz, box) - box * .5 + uEye.xz;
  float h0 = topAt(at2);
  if (h0 < uEye.y - 5. || h0 > uEye.y + 18.) { gl_Position = vec4(2., 2., 2., 1.); return; }

  float hxp = topAt(at2 + vec2(.45, 0.)), hxm = topAt(at2 - vec2(.45, 0.));
  float hzp = topAt(at2 + vec2(0., .45)), hzm = topAt(at2 - vec2(0., .45));
  float minX = min(hxp, hxm), minZ = min(hzp, hzm), hMin = min(minX, minZ);
  float drop = h0 - hMin;
  if (drop < 1.1) { gl_Position = vec4(2., 2., 2., 1.); return; }

  vec2 stepDir = minX < minZ ? vec2(hxp < hxm ? 1. : -1., 0.) : vec2(0., hzp < hzm ? 1. : -1.);
  vec2 edge = at2 + stepDir * .24;
  float rate = .45 + .55 * seed.z;
  float beat = fract(uTime * rate + seed.w * 43.7);
  float hang = smoothstep(0., .22, beat);
  float t = max(0., beat - .22) / rate;
  float fall = .04 * hang + 4.9 * t * t;
  if (fall > drop) { gl_Position = vec4(2., 2., 2., 1.); return; }

  vec3 at = vec3(edge.x, h0 - .05 - fall, edge.y);
  float near = distance(at, uEye);
  float show = uRain * smoothstep(1., 2.2, near) * smoothstep(22., 12., near) * smoothstep(0., .08, beat) * smoothstep(drop, max(.2, drop - .6), fall);
  vec4 vc = viewMatrix * vec4(at, 1.);
  if (show < .01 || vc.z > -.4) { gl_Position = vec4(2., 2., 2., 1.); return; }

  vec3 side = normalize(cross(vec3(0., 1., 0.), uEye - at));
  float stretch = min(1., t * 2.4);
  float halfW = .0046 + .001 * near;
  float halfH = .015 + .06 * stretch + .0009 * near;
  at += side * position.x * halfW + vec3(0., position.y * halfH, 0.);

  vShow = show;
  vec3 col = uAirLight * 3.1 + lampGlow(at, 24.) * uLampPower;
  vColor = min(col, vec3(4.2));
  vec4 v = viewMatrix * vec4(at, 1.); vDeep = -v.z; vAt = position.xy * 2.; gl_Position = projectionMatrix * v;
}`;
const DRIP_FRAGMENT = /* glsl */ `
in vec2 vAt; in float vDeep, vShow; in vec3 vColor;
void main() {
  if (vShow < .01 || gap(vDeep) < -.12) discard;
  // Teardrop: fuller bright bead at the bottom, tapering upward.
  float width = mix(1., .4, smoothstep(-.6, .9, vAt.y));
  float x = vAt.x / width;
  float a = exp(-x * x * 4.2) * smoothstep(-1., -.45, vAt.y) * smoothstep(1., -.2, vAt.y) * vShow * .78;
  c = vec4(vColor * a, a * .38);
}`;

function instanced(count: number, seedOffset: number) {
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1) as unknown as THREE.InstancedBufferGeometry);
  geometry.instanceCount = count;
  const seeds = Float32Array.from({ length: count * 4 }, (_, i) => Math.abs((Math.sin((i + seedOffset) * 127.1 + 3.7) * 43758.5453) % 1));
  geometry.setAttribute("seed", new THREE.InstancedBufferAttribute(seeds, 4));
  return geometry;
}

export function createRain(uniforms: Record<string, THREE.IUniform>) {
  const make = (vertexShader: string, fragmentShader: string) =>
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader, fragmentShader: COMMON + fragmentShader, uniforms,
      depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
  const streaks = new THREE.Mesh(instanced(STREAKS, 0), make(STREAK_VERTEX, STREAK_FRAGMENT));
  streaks.frustumCulled = false;
  streaks.layers.set(RAIN_LAYER);

  const splashes = new THREE.Mesh(instanced(SPLASHES, 41000), make(SPLASH_VERTEX, SPLASH_FRAGMENT));
  splashes.frustumCulled = false;
  splashes.renderOrder = 1;

  const drips = new THREE.Mesh(instanced(DRIPS, 73000), make(DRIP_VERTEX, DRIP_FRAGMENT));
  drips.frustumCulled = false;
  drips.renderOrder = 1;

  const meshes = [streaks, splashes, drips];
  return {
    meshes,
    setVisible(visible: boolean) {
      for (const mesh of meshes) mesh.visible = visible;
    },
  };
}
