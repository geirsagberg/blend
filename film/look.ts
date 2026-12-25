// The painted look: flat light and shadow planes, blue mist, ink lines and washi paper.
import * as THREE from "three";

export const SUN = new THREE.Vector3(-0.079, 0.172, -1).normalize();
const KEY_LIGHT = new THREE.Vector3(0.62, 0.78, -0.12).normalize();

const NOISE = /* glsl */ `
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }
`;

const SKY = /* glsl */ `
const vec3 SUN = vec3(${SUN.toArray().map((v) => v.toFixed(5))});
vec3 mistColor(vec3 d) {
  float warm = smoothstep(-.03, .40, d.y + .16 * smoothstep(.6, 1., dot(d, SUN)));
  return mix(vec3(.55, .65, .87), vec3(.95, .77, .70), warm);
}
vec3 sky(vec3 d) {
  vec3 c = mix(vec3(.64, .66, .88), vec3(.96, .74, .64), smoothstep(-.01, .17, d.y));
  c = mix(c, vec3(.97, .82, .69), smoothstep(.14, .5, d.y));
  c = mix(c, vec3(.75, .66, .82), smoothstep(.5, 1., d.y));
  float az = atan(d.x, -d.z);
  // Flat brushed clouds.
  float band = fbm(vec3(az * 3.2, d.y * 17., 2.));
  float cloud = smoothstep(.55, .575, band) * smoothstep(.10, .2, d.y) * smoothstep(.75, .35, d.y);
  c = mix(c, vec3(1., .88, .79), cloud * .5);
  // The sun: one flat disc.
  float ang = acos(clamp(dot(d, SUN), -1., 1.));
  c = mix(c, vec3(1., .78, .62), .55 * exp(-ang * 4.5));
  float disc = smoothstep(.1475, .1465, ang + .0018 * (noise(d * 60.) - .5));
  c = mix(c, mix(vec3(1., .55, .42), vec3(1., .43, .30), smoothstep(.08, .34, d.y)), disc);
  c = mix(c, vec3(1., .80, .70), disc * smoothstep(.60, .62, fbm(vec3(az * 5., d.y * 34., 9.))) * .5);
  // Layered headlands across the estuary.
  float far = .030 + .05 * fbm(vec3(az * 3.5, 1., 1.));
  float near = .004 + .05 * fbm(vec3(az * 5.5, 5., 1.));
  c = mix(c, vec3(.68, .67, .87), .8 * smoothstep(far + .0012, far, d.y));
  c = mix(c, vec3(.55, .61, .85), .8 * smoothstep(near + .0012, near, d.y));
  return c;
}
`;

const VERTEX = /* glsl */ `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
out vec3 vWorld; out vec3 vLocal; out vec3 vNormalW; out vec2 vUv; out float vDepth; flat out float vInstance;
void main() {
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  mat4 m = modelMatrix;
  vInstance = 0.;
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix;
    vInstance = fract(dot(instanceMatrix[3].xyz, vec3(.317, .731, .173)));
  #endif
  vec4 w = m * vec4(transformed, 1.);
  vWorld = w.xyz; vLocal = position; vUv = uv;
  vNormalW = mat3(m) * objectNormal;
  vec4 v = viewMatrix * w;
  vDepth = -v.z;
  gl_Position = projectionMatrix * v;
}`;

/** `KIND` picks the surface recipe; every recipe ends in the same light, mist and data output. */
const FRAGMENT = /* glsl */ `
precision highp float;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outData; // octahedral world normal, line id, view depth
in vec3 vWorld; in vec3 vLocal; in vec3 vNormalW; in vec2 vUv; in float vDepth; flat in float vInstance;
uniform vec3 uColor; uniform float uId; uniform float uGrain; uniform float uTime; uniform vec3 uEye;
uniform sampler2D uMap; uniform sampler2D uShadow; uniform mat4 uShadowMatrix;
uniform mat3 uToWorld; uniform vec3 uPom; uniform vec4 uPalm;
${NOISE}${SKY}
const vec3 KEY = vec3(${KEY_LIGHT.toArray().map((v) => v.toFixed(5))});

float shadow(vec3 p, vec3 n, float wobble) {
  vec4 s = uShadowMatrix * vec4(p + n * .10 + KEY * .08, 1.);
  vec3 c = s.xyz * .5 + .5;
  if (any(greaterThan(abs(c - .5), vec3(.495)))) return 1.;
  c.xy += (wobble - .5) * .0012;
  float lit = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++)
    lit += step(c.z - .0008, texture(uShadow, c.xy + vec2(x, y) / 4096.).r);
  return lit / 9.;
}
vec2 oct(vec3 n) {
  n /= abs(n.x) + abs(n.y) + abs(n.z);
  return n.z >= 0. ? n.xy : (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
}

void main() {
  vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1. : -1.);
  vec3 toEye = uEye - vWorld;
  float dist = length(toEye);
  vec3 view = toEye / dist;
  vec3 base = uColor;
  float id = uId + vInstance;
  vec3 q = vLocal * uGrain + vInstance * 40.;
  float brush = fbm(q * vec3(1., .45, 1.));
  float dabs = fbm(q * vec3(3.1, 1.3, 3.1) + 11.);
  float emit = 0.;

  #if KIND == 1 // printed cloth
    base = texture(uMap, vUv).rgb;
    // Folds painted into the sleeve, tighter towards the cuff.
    float fold = fbm(vec3(vUv.x * 1.1, vUv.y * 2.6 + vUv.x * .9, 4.));
    base = mix(base, base * vec3(.80, .72, .80), smoothstep(.50, .53, fold) * smoothstep(.70, .62, fold));
  #elif KIND == 2 // lit windows
    vec3 cell = floor(vLocal * .45 + .01);
    float h = hash(cell + vInstance * 91.);
    base = mix(uColor, h > .86 ? vec3(1., .52, .60) : vec3(1., .66, .36), h * .75);
    base *= .82 + .3 * brush + .12 * step(.5, dabs);
    emit = 1.;
  #elif KIND == 3 // solar petals
    vec2 g = abs(fract(vec2(vUv.x * 45., vUv.y * 9.)) - .5);
    float line = max(smoothstep(.45, .47, g.x) * smoothstep(.05, .3, vUv.y), smoothstep(.46, .48, g.y));
    base = mix(vec3(.47, .49, .82), vec3(.72, .70, .93), smoothstep(.15, 1., vUv.y + (brush - .5) * .35));
    float through = smoothstep(.55, 1., dot(-view, SUN));
    base = mix(base, vec3(.98, .76, .72), through * .55 * vUv.y);
    base = mix(base, vec3(1., .91, .86), line * .55);
    emit = .82;
  #elif KIND == 4 // cliff
    float seam = fbm(vec3(vWorld.x * .35 + vWorld.z * .35, vWorld.y * .05, vWorld.z * .3));
    base = mix(vec3(.40, .35, .47), vec3(.56, .47, .55), smoothstep(.42, .46, seam));
    base = mix(base, vec3(.72, .59, .58), smoothstep(.60, .63, seam));
    base *= mix(.78, 1., smoothstep(.36, .39, fbm(vWorld * vec3(.9, .12, .9))));
    float turf = smoothstep(.55, .7, n.y + (brush - .5) * .4);
    base = mix(base, mix(vec3(.40, .45, .30), vec3(.62, .62, .36), step(.5, dabs)), turf);
  #elif KIND == 5 // sea
    float sun = pow(max(0., dot(normalize(vec2(-view.x, -view.z)), normalize(SUN.xz))), 24.);
    float wave = fbm(vec3(vWorld.x * .05, vWorld.z * .30 + uTime * .5, uTime * .15));
    base = mix(vec3(.36, .48, .78), vec3(.48, .60, .86), smoothstep(.45, .5, wave));
    base = mix(base, vec3(1., .72, .60), sun * smoothstep(.50, .54, wave));
    emit = 1.; n = vec3(0., 1., 0.);
  #elif KIND == 6 // steam ribbons: a torn paper edge
    float edge = abs(vUv.y - .5) * 2.;
    float tear = fbm(vec3(vUv.x * 9. - uTime * .22, vUv.y * 2.2, uId * 3.));
    float ends = smoothstep(0., .12, vUv.x) * smoothstep(1., .75, vUv.x);
    if (edge > ends * (.25 + tear * 1.05)) discard;
    base = mix(vec3(.80, .80, .93), vec3(1., .95, .90), smoothstep(.44, .48, tear + (.5 - vUv.y) * .35));
    emit = 1.;
  #elif KIND == 7 // waterfalls
    float fall = fbm(vec3(vUv.x * 14., vUv.y * 2.4 + uTime * 1.5, 3.));
    float side = smoothstep(0., .16, vUv.x) * smoothstep(1., .84, vUv.x);
    if (fall * side < .26) discard;
    base = mix(vec3(.66, .74, .95), vec3(1., .98, .96), smoothstep(.46, .5, fall));
    emit = 1.;
  #elif KIND == 8 // dry-brush streaks of wind
    float bristle = noise(vec3(vUv.x * 7. + uId * 9., vUv.y * 9., vInstance * 70.));
    if (bristle < .42 + .8 * abs(vUv.x - .5) || dist < 1.2 || dist > 60.) discard;
    base = vInstance > .5 ? vec3(1., .52, .42) : vec3(1., .93, .85);
    emit = 1.;
  #elif KIND == 9 // sky pool
    float caustic = abs(noise(vLocal * 1.6 + vec3(uTime * .7, 0., uTime * .4)) - .5);
    base = mix(vec3(.62, .95, .86), vec3(.12, .60, .62), smoothstep(.02, .07, caustic));
    base = mix(base, vec3(.10, .48, .58), .4 * smoothstep(.45, .5, brush));
    emit = .85;
  #elif KIND == 10 // the cable is always a clean ink line
    emit = 1.;
  #endif

  // Two brushed planes of light, one of shadow.
  #ifdef HELD
    float sh = shadow(vWorld, n, .5) * .55 + .45;
    vec3 key = normalize(uToWorld * vec3(.35, .82, .45));
  #else
    float sh = shadow(vWorld, n, dabs);
    vec3 key = KEY;
  #endif
  float light = dot(n, key) * .5 + .5;
  float jitter = (brush - .5) * .24 + (dabs - .5) * .08;
  #ifndef HELD
    sh *= 1. - uPalm.w * smoothstep(.17, .07, length((vWorld - uPalm.xyz) * vec3(1.15, 1., .8)) + (brush - .5) * .03);
  #endif
  vec3 shade = base * mix(vec3(.46, .42, .54), vec3(.62, .57, .68), n.y * .5 + .5) + vec3(.022, .018, .050);
  shade = mix(shade, shade * 1.09 + vec3(.012, .0, .012), smoothstep(.52, .56, dabs));
  vec3 lite = base * vec3(1.04, .93, .86);
  lite = mix(lite, lite * vec3(.90, .84, .93), smoothstep(.53, .57, brush));
  float lit = smoothstep(.555, .585, light + jitter * .6) * sh;
  float high = smoothstep(.83, .86, light + jitter) * sh;
  vec3 c = mix(shade, lite, lit);
  c = mix(c, base * vec3(1.16, 1.03, .90) + vec3(.05, .025, 0.), high);
  float rim = smoothstep(.55, .75, 1. - max(0., dot(n, view))) * smoothstep(.0, .5, dot(n, SUN));
  c += vec3(.55, .24, .12) * rim * (.35 + .65 * sh) * .55;
  #ifdef HELD
    // Dawn grazes the edges ahead, and Pom's head rests in its own shadow.
    float graze = smoothstep(.02, .34, dot(n, normalize(vec3(-.45, .35, -1.)))) * smoothstep(.45, .62, 1. - abs(dot(n, normalize(-vWorld))) + (dabs - .5) * .25);
    c = mix(c, c * vec3(1.25, 1.02, .85) + vec3(.24, .10, .04), graze * .8);
    vec3 toPom = uPom - vWorld;
    float contact = smoothstep(.092, .05, length(toPom) + (brush - .5) * .03) * smoothstep(.1, .5, dot(n, normalize(toPom)));
    c *= mix(vec3(1.), vec3(.42, .36, .50), contact);
  #endif
  c = mix(c, base, emit);

  #ifdef HELD
    float mist = 0.;
  #else
    vec3 dir = -view;
    float mist = 1. - exp(-pow(dist / 215., 1.3));
    float low = smoothstep(-14., -66., vWorld.y + 10. * fbm(vec3(vWorld.xz * .03, uTime * .1)));
    mist = max(mist, low * smoothstep(8., 90., dist) * .93);
    #if KIND == 2
      mist *= .72;
    #elif KIND == 10
      mist = 0.;
    #elif KIND == 5
      mist = max(1. - exp(-dist / 900.), .15);
    #endif
    c = mix(c, mistColor(dir), mist);
  #endif

  outColor = vec4(c, mist);
  #if KIND == 5 || KIND == 6 || KIND == 7 || KIND == 8
    id = -1.;
  #endif
  #ifdef HELD
    id += 5000.;
  #elif KIND == 10
    id += 9000.;
  #endif
  outData = vec4(oct(n), id, vDepth);
}`;

export const shared = {
  uTime: { value: 0 },
  uEye: { value: new THREE.Vector3() },
  uShadow: { value: null as THREE.Texture | null },
  uShadowMatrix: { value: new THREE.Matrix4() },
  uToWorld: { value: new THREE.Matrix3() },
  uPom: { value: new THREE.Vector3() },
  /** Where the left palm touches the world, and how firmly. */
  uPalm: { value: new THREE.Vector4() },
};

const KINDS: Record<string, number> = { harlequin: 1, window: 2, lamp: 2, solar: 3, cliff: 4, sea: 5, steam: 6, waterfall: 7, wind: 8, teal: 9, cable: 10 };
let nextId = 1;

export function paint(name: string, options: { color?: THREE.Color; map?: THREE.Texture | null; held?: boolean; grain?: number } = {}) {
  const color = (options.color ?? new THREE.Color(1, 1, 1)).clone().convertLinearToSRGB();
  if (options.map) options.map.colorSpace = THREE.NoColorSpace;
  return new THREE.ShaderMaterial({
    name,
    glslVersion: THREE.GLSL3,
    side: THREE.DoubleSide,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    defines: { KIND: KINDS[name] ?? 0, ...(options.held && { HELD: "" }) },
    uniforms: {
      ...shared,
      uColor: { value: new THREE.Vector3(color.r, color.g, color.b) },
      uMap: { value: options.map ?? null },
      uId: { value: nextId++ * 2 },
      uGrain: { value: options.grain ?? 0.9 },
    },
  });
}

/** Repaints every mesh in a loaded model. */
export function repaint(root: THREE.Object3D, options: { held?: boolean; grain?: number } = {}) {
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const { name, color, map } = node.material as THREE.MeshStandardMaterial;
    node.material = paint(name, { color, map, ...options });
    node.frustumCulled = false;
  });
  return root;
}

const FULLSCREEN = /* glsl */ `out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;

const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FULLSCREEN, fragmentShader, uniforms, depthTest: false, depthWrite: false });

/** Fills the sky, then flattens colour into brush-sized patches (a Kuwahara filter). */
const PAINT_PASS = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 c;
uniform sampler2D uColor, uData; uniform vec2 uPixel; uniform mat4 uRay; uniform vec3 uEye;
${NOISE}${SKY}
vec3 at(vec2 uv) {
  vec4 s = texture(uColor, uv);
  if (texture(uData, uv).w > 0.) return s.rgb;
  vec4 p = uRay * vec4(uv * 2. - 1., 1., 1.);
  return sky(normalize(p.xyz / p.w - uEye));
}
void main() {
  vec4 o = texture(uData, vUv);
  if (o.w <= 0. || o.z >= 9000.) { c = vec4(at(vUv), 0.); return; } // the filter would swallow the cable
  float best = 1e9; vec3 pick = vec3(0.);
  for (int k = 0; k < 4; k++) {
    vec2 dir = vec2(k % 2 == 0 ? -1. : 1., k < 2 ? -1. : 1.);
    vec3 sum = vec3(0.), sq = vec3(0.);
    for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) {
      vec3 s = texture(uColor, vUv + dir * vec2(x, y) * uPixel).rgb;
      if (texture(uData, vUv + dir * vec2(x, y) * uPixel).w <= 0.) s = texture(uColor, vUv).rgb;
      sum += s; sq += s * s;
    }
    sum /= 16.; sq = sq / 16. - sum * sum;
    float v = sq.r + sq.g + sq.b;
    if (v < best) { best = v; pick = sum; }
  }
  c = vec4(pick, 1.);
}`;

/** Draws ink where depth, facing or object changes. Lines thin out into the mist. */
const INK_PASS = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 c;
uniform sampler2D uColor, uData, uRaw; uniform vec2 uPixel;
${NOISE}
vec3 unoct(vec2 e) { vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); }
void main() {
  vec4 o = texture(uData, vUv);
  vec3 col = texture(uColor, vUv).rgb;
  bool held = o.z >= 5000.;
  float press = .65 + .7 * noise(vec3(vUv * vec2(70., 40.), 1.));
  float width = held ? 2.6 * press : mix(1.9, 1., smoothstep(10., 90., o.w)) * press;
  float ink = 0.;
  float d0 = o.w <= 0. ? 1e5 : o.w;
  vec3 n0 = unoct(o.xy);
  float sumD = 0.; bool soft = o.z < 0. && o.w > 0.;
  for (int i = 0; i < 4; i++) {
    vec2 dir = i == 0 ? vec2(1, 0) : i == 1 ? vec2(-1, 0) : i == 2 ? vec2(0, 1) : vec2(0, -1);
    vec4 s = texture(uData, vUv + dir * uPixel * width);
    float d = s.w <= 0. ? 1e5 : s.w;
    if (s.z < 0. && s.w > 0.) soft = true;
    float nearest = min(d, d0);
    float jump = abs(d - d0) / nearest;
    float grazing = held ? .03 : .06;
    ink = max(ink, smoothstep(grazing, grazing * 2., jump) * (held ? .9 : smoothstep(420., 60., nearest)));
    if (o.w > 0. && s.w > 0.) {
      float crease = smoothstep(.45, .8, 1. - dot(n0, unoct(s.xy)));
      ink = max(ink, crease * (held ? .35 : .75 * smoothstep(70., 12., nearest)));
      ink = max(ink, step(.01, abs(s.z - o.z)) * (held ? .8 : .7 * smoothstep(85., 15., nearest)));
    }
  }
  if (soft) ink *= .0;
  float mist = held ? 0. : texture(uRaw, vUv).a;
  vec3 line = mix(vec3(.105, .07, .17), col * vec3(.55, .5, .68), .25);
  c = vec4(mix(col, line, clamp(ink, 0., 1.) * (1. - mist * .8)), 1.);
}`;

/** Camera motion blur. Pim's arms stay sharp and never smear into the world. */
const MOTION_PASS = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 c;
uniform sampler2D uColor, uData; uniform mat4 uRay, uPrevious; uniform vec3 uEye, uForward; uniform float uShutter;
${NOISE}
void main() {
  vec4 o = texture(uData, vUv);
  vec3 here = texture(uColor, vUv).rgb;
  if (o.z >= 5000.) { c = vec4(here, 1.); return; }
  vec4 p = uRay * vec4(vUv * 2. - 1., 1., 1.);
  vec3 dir = normalize(p.xyz / p.w - uEye);
  float d = (o.w <= 0. ? 3000. : o.w) / max(.05, dot(dir, uForward));
  vec4 q = uPrevious * vec4(uEye + dir * d, 1.);
  vec2 v = (vUv - (q.xy / q.w * .5 + .5)) * uShutter;
  v *= min(1., .055 / max(1e-6, length(v)));
  float start = hash(vec3(gl_FragCoord.xy, 1.));
  vec3 sum = vec3(0.); float total = 0.;
  for (int i = 0; i < 18; i++) {
    vec2 uv = vUv + v * ((float(i) + start) / 18. - .5);
    if (texture(uData, uv).z >= 5000.) continue;
    sum += texture(uColor, uv).rgb; total += 1.;
  }
  c = vec4(total > 0. ? sum / total : here, 1.);
}`;

/** Downsamples to the output size and lays the picture on paper. */
const PAPER_PASS = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 c;
uniform sampler2D uColor; uniform vec2 uPixel; uniform vec2 uSize;
${NOISE}
void main() {
  vec2 uv = vec2(vUv.x, 1. - vUv.y);
  vec3 col = vec3(0.);
  for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) col += texture(uColor, uv + (vec2(x, y) - .5) * uPixel).rgb;
  col /= 4.;
  vec2 p = uv * uSize;
  float weave = noise(vec3(p.x * .55, p.y * .16, 1.)) * .5 + noise(vec3(p.x * .13, p.y * .6, 2.)) * .5;
  float fibre = smoothstep(.030, .0, abs(noise(vec3(p * .021, 5.)) - .5)) * smoothstep(.62, .8, noise(vec3(p * .012, 8.)));
  float tooth = noise(vec3(p * .9, 3.));
  col *= 1. + (weave - .5) * .075 + (tooth - .5) * .05 - fibre * .035;
  float l = dot(col, vec3(.3, .59, .11));
  col = mix(vec3(l), col, 1.03);
  col = mix(col, smoothstep(vec3(-.03), vec3(1.03), col), .45);
  vec2 e = uv - .5;
  col *= 1. - dot(e, e) * .28 * vec3(1., 1.05, .85);
  c = vec4(clamp(col, 0., 1.), 1.);
}`;

const SHADOW_SPAN = 95;

/** Renders one frame of the scene at twice the output size and returns the finished RGBA pixels. */
export class Painter {
  readonly renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private quadScene = new THREE.Scene().add(this.quad);
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private geometry: THREE.WebGLRenderTarget;
  private swap: THREE.WebGLRenderTarget[];
  private output: THREE.WebGLRenderTarget;
  private shadowTarget: THREE.WebGLRenderTarget;
  private light = new THREE.OrthographicCamera(-SHADOW_SPAN, SHADOW_SPAN, SHADOW_SPAN, -SHADOW_SPAN, 1, 500);
  private depthOnly = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: VERTEX, fragmentShader: "void main() {}" });
  private passes: Record<"paint" | "ink" | "motion" | "paper", THREE.ShaderMaterial>;
  private previous: THREE.Matrix4 | null = null;

  constructor(private width: number, private height: number) {
    const [w, h] = [width * 2, height * 2];
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.geometry = new THREE.WebGLRenderTarget(w, h, { count: 2, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.geometry.textures[1].type = THREE.FloatType;
    const colour = { type: THREE.HalfFloatType, depthBuffer: false };
    this.swap = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, colour));
    this.output = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false });
    this.shadowTarget = new THREE.WebGLRenderTarget(4096, 4096, { depthTexture: new THREE.DepthTexture(4096, 4096, THREE.FloatType) });
    shared.uShadow.value = this.shadowTarget.depthTexture;
    const uPixel = { value: new THREE.Vector2(1 / w, 1 / h) };
    const uData = { value: this.geometry.textures[1] };
    const uRay = { value: new THREE.Matrix4() };
    const uEye = shared.uEye;
    this.passes = {
      paint: pass(PAINT_PASS, { uColor: { value: this.geometry.textures[0] }, uData, uPixel, uRay, uEye }),
      ink: pass(INK_PASS, { uColor: { value: this.swap[0].texture }, uRaw: { value: this.geometry.textures[0] }, uData, uPixel }),
      motion: pass(MOTION_PASS, { uColor: { value: this.swap[1].texture }, uData, uRay, uEye, uPrevious: { value: new THREE.Matrix4() }, uForward: { value: new THREE.Vector3() }, uShutter: { value: 0.65 } }),
      paper: pass(PAPER_PASS, { uColor: { value: this.swap[0].texture }, uPixel, uSize: { value: new THREE.Vector2(width, height) } }),
    };
  }

  /** Call between cuts or when frames are not consecutive. */
  forget() {
    this.previous = null;
  }

  render(world: THREE.Scene, eye: THREE.PerspectiveCamera, arms: THREE.Scene, armsEye: THREE.PerspectiveCamera, time: number) {
    const { renderer, passes } = this;
    eye.updateMatrixWorld();
    shared.uTime.value = time;
    shared.uEye.value.setFromMatrixPosition(eye.matrixWorld);
    shared.uToWorld.value.setFromMatrix4(eye.matrixWorld);
    const forward = eye.getWorldDirection(new THREE.Vector3());
    this.renderShadow(world, shared.uEye.value, forward);

    renderer.setRenderTarget(this.geometry);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.render(world, eye);
    renderer.clearDepth();
    renderer.render(arms, armsEye);

    const viewProjection = eye.projectionMatrix.clone().multiply(eye.matrixWorldInverse);
    passes.paint.uniforms.uRay.value.copy(viewProjection).invert();
    passes.motion.uniforms.uPrevious.value.copy(this.previous ?? viewProjection);
    passes.motion.uniforms.uForward.value.copy(forward);
    this.previous = viewProjection;
    this.draw(passes.paint, this.swap[0]);
    this.draw(passes.ink, this.swap[1]);
    this.draw(passes.motion, this.swap[0]);
    this.draw(passes.paper, this.output);
    const pixels = new Uint8Array(this.width * this.height * 4);
    renderer.readRenderTargetPixels(this.output, 0, 0, this.width, this.height, pixels);
    return pixels;
  }

  private draw(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.flat);
  }

  private renderShadow(world: THREE.Scene, eye: THREE.Vector3, forward: THREE.Vector3) {
    const { light, renderer } = this;
    const center = eye.clone().addScaledVector(new THREE.Vector3(forward.x, 0, forward.z).normalize(), 60);
    light.position.copy(KEY_LIGHT).multiplyScalar(250);
    light.lookAt(0, 0, 0);
    light.updateMatrixWorld();
    // Snap to whole texels so shadow edges hold still while the camera moves.
    const texel = (SHADOW_SPAN * 2) / 4096;
    const local = center.applyMatrix4(light.matrixWorldInverse);
    local.set(Math.round(local.x / texel) * texel, Math.round(local.y / texel) * texel, 0);
    light.position.copy(local.applyMatrix4(light.matrixWorld));
    light.updateMatrixWorld();
    shared.uShadowMatrix.value.copy(light.projectionMatrix).multiply(light.matrixWorldInverse);
    shared.uShadow.value = null;
    world.overrideMaterial = this.depthOnly;
    renderer.setRenderTarget(this.shadowTarget);
    renderer.clear();
    light.layers.set(0);
    renderer.render(world, light);
    world.overrideMaterial = null;
    shared.uShadow.value = this.shadowTarget.depthTexture;
  }
}
