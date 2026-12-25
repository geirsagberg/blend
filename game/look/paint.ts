// How every surface is painted. A surface over the steam and one under it go through different light.
import * as THREE from "three";
import { LAMPS, LAMP_UNIFORMS, LIGHT, PULSES, SHAFTS, SHAFT_UNIFORMS } from "./light";

const VERTEX = /* glsl */ `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
out vec3 vWorld; out vec3 vLocal; out vec3 vNormalW; out vec2 vUv; out float vDepth; flat out float vInstance;
uniform float uTime;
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
  #ifdef RUNS // legs and arms swing from the hips and shoulders
    float beat = uTime * 10.5 + float(gl_InstanceID) * 1.9, stride = sin(beat) * sign(transformed.x);
    float back = max(0., -cos(beat) * sign(transformed.x)) * smoothstep(.55, .1, transformed.y); // the leg on its way forward bends
    float arm = step(.16, abs(transformed.x)) * smoothstep(1.45, 1., transformed.y) * step(.85, transformed.y);
    transformed.z += stride * (arm > 0. ? -.26 * arm : .46 * smoothstep(.95, .1, transformed.y));
    transformed.z += .3 * back;
    transformed.y += .035 * abs(cos(beat)) + .22 * back;
  #endif
  vec4 w = m * vec4(transformed, 1.);
  #ifdef FLAPS // washing on a line: free at the bottom, pinned at the top
    w.xz += vec2(.35, .75) * (1. - uv.y) * (sin(uTime * 4.2 + w.x * 1.3 + w.z * .9) + .6 * sin(uTime * 7.1 + w.x * 2.9)) * .28;
  #endif
  vWorld = w.xyz; vLocal = position; vUv = uv;
  vNormalW = mat3(m) * objectNormal;
  vec4 v = viewMatrix * w;
  vDepth = -v.z;
  gl_Position = projectionMatrix * v;
}`;

const FRAGMENT = /* glsl */ `
precision highp float; precision highp int;
layout(location = 0) out vec4 outColor; // colour, and 1 plus how wet the surface is; 0 is open sky
layout(location = 1) out vec4 outData;  // octahedral normal, line id, depth (negative for Pim's own body)
in vec3 vWorld; in vec3 vLocal; in vec3 vNormalW; in vec2 vUv; in float vDepth; flat in float vInstance;
uniform vec3 uColor; uniform float uId; uniform float uGrain; uniform float uTime; uniform vec3 uEye; uniform float uDeep;
uniform sampler2D uMap; uniform highp sampler2D uShadow; uniform mat4 uShadowMatrix; uniform float uShadowRange;
uniform mat3 uToWorld; uniform vec3 uPom; uniform vec4 uPalm; uniform float uLure; uniform vec2 uCatch;
${LIGHT}${LAMP_UNIFORMS}${SHAFT_UNIFORMS}

/** x is how lit the point is, y is metres to whatever blocks the sun. */
vec2 sunlight(vec3 p, vec3 n, float wobble) {
  vec4 s = uShadowMatrix * vec4(p + n * .12, 1.);
  vec3 c = s.xyz * .5 + .5;
  float edge = max(abs(c.x - .5), abs(c.y - .5));
  c.xy += (wobble - .5) * .0011;
  // Sixteen texels weighed by distance, which keeps the edges straight.
  vec2 t = c.xy * vec2(textureSize(uShadow, 0)) - .5, f = fract(t); t = floor(t);
  float lit = 0., far = 0.;
  for (int x = -1; x < 3; x++) for (int y = -1; y < 3; y++) {
    float gap = (c.z - texelFetch(uShadow, ivec2(t) + ivec2(x, y), 0).r) * uShadowRange;
    vec2 w = max(vec2(0.), 2. - abs(vec2(x, y) - f)) * .25;
    lit += step(gap, .16) * w.x * w.y; far = max(far, gap);
  }
  // Outside the map, facing decides and the distance is guessed from height.
  float guess = 5. + 40. * noise(p * .02) + 14. * fract(p.y * .021);
  float outside = smoothstep(.44, .5, edge);
  return vec2(mix(lit, 1., outside), mix(far, guess, outside));
}
vec2 oct(vec3 n) {
  n /= abs(n.x) + abs(n.y) + abs(n.z);
  return n.z >= 0. ? n.xy : (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
}
/** Light from the lamps nearby, in two flat steps. */
vec3 lamplight(vec3 p, vec3 n, float brush) {
  vec3 sum = vec3(0.);
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 to = uLamp[i].xyz - p;
    float d = length(to), reach = uLamp[i].w;
    float k = (dot(n, to / d) * .6 + .4) * smoothstep(reach, 0., d) + (brush - .5) * .05;
    sum += uGlow[i] * (smoothstep(.10, .14, k) * .22 + smoothstep(.34, .38, k) * .34 + max(0., k) * max(0., k) * .8);
  }
  return sum;
}

void main() {
  vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1. : -1.);
  vec3 toEye = uEye - vWorld;
  #ifdef HELD
    toEye = -vWorld;
  #endif
  float dist = length(toEye);
  vec3 view = toEye / dist;
  vec3 base = uColor;
  float id = uId * 8. + floor(vInstance * 4.);
  vec3 q = vLocal * uGrain + vInstance * 40.;
  float brush = fbm(q * vec3(1., .45, 1.));
  float glow = 0.;   // share of the base colour that ignores light
  float wet = 0.;
  vec3 through = vec3(0.);

  #if KIND == 1 // printed cloth: a harlequin of cream and ink
    vec2 g = fract(vUv) - .5;
    float diamond = smoothstep(.485, .515, abs(g.x) + abs(g.y));
    base = mix(vec3(.93, .89, .80), vec3(.10, .08, .16), diamond);
    id += diamond > .5 ? 1. : 0.;
  #elif KIND == 2 // windows and lamps
    float h = hash(floor(vLocal * .45 + .01) + vInstance * 91.);
    base = mix(uColor, h > .82 ? vec3(1., .34, .46) : h > .6 ? vec3(.42, .92, .86) : vec3(1., .66, .30), h * .8);
    glow = 1.;
  #elif KIND == 3 // solar petals: the sun comes through as colour
    vec2 g = abs(fract(vec2(vUv.x * 45., vUv.y * 9.)) - .5);
    float line = max(smoothstep(.45, .47, g.x) * smoothstep(.05, .3, vUv.y), smoothstep(.46, .48, g.y));
    base = spectrum(exp2(vUv.y * 5.6 + (brush - .5) * .8) - 1.);
    base = mix(base, vec3(1., .97, .9), .28 + line * .5);
    glow = .9; id += line > .5 ? 1. : 0.;
  #elif KIND == 6 // breath of steam, cut like paper and edged with light
    vec2 e = (vUv - .5) * 2.;
    float puff = noise(vec3(vUv * 3.2 + vInstance * 17., uTime * .45)) * .65 + noise(vec3(vUv * 7. - vInstance * 9., uTime * .7)) * .35;
    float body_ = puff + (1. - length(e)) * .75 - uColor.r;
    if (body_ < .5) discard;
    base = mix(vec3(.55, .66, .80), vec3(.98, .88, .82), smoothstep(.62, .64, body_));
    base = mix(vec3(1., .80, .62), base, smoothstep(.505, .535, body_));
    glow = .30; id = -1.; n = normalize(view + vec3(e.x, e.y + .3, 0.) * .8);
  #elif KIND == 8 // streaks of wind
    float bristle = noise(vec3(vUv.x * 5. + vInstance * 9., vUv.y * 7., vInstance * 70.));
    if (bristle < .42 + .9 * abs(vUv.x - .5)) discard;
    base = uDeep > .5 ? mix(vec3(.55, .9, .95), vec3(1., .7, .5), vInstance) : mix(vec3(1.), spectrum(exp2(1.8 + vInstance * 3.4)), .75);
    glow = 1.; id = -1.;
  #elif KIND == 9 // pools
    float caustic = abs(noise(vWorld * 1.3 + vec3(uTime * .7, 0., uTime * .4)) - .5);
    base = mix(vec3(.72, 1., .92), vec3(.06, .60, .64), smoothstep(.02, .07, caustic));
    glow = .75;
  #elif KIND == 10 // the line from Pom's mouth
    glow = 1.; id = 2000.;
    base = mix(vec3(.16, .12, .42), vec3(1., .72, .42), uDeep);
  #elif KIND == 11 // the street: wet slabs
    vec2 slab = abs(fract(vWorld.xz / vec2(2.4, 1.6) + vec2(step(1., mod(vWorld.z / 1.6, 2.)) * .5, 0.)) - .5);
    float joint = max(smoothstep(.485, .495, slab.x), smoothstep(.478, .492, slab.y));
    base = vec3(.30, .34, .46) * (1. - joint * .5);
    wet = smoothstep(.5, .9, n.y) * (.55 + .45 * smoothstep(.38, .52, noise(vec3(vWorld.xz * .16, 1.))));
  #elif KIND == 12 // the steam city: arches, portholes, and ceramic mains that climb between them
    if (abs(n.y) < .5) {
      vec3 side = abs(n.x) > .5 ? vec3(0., 0., 1.) : vec3(1., 0., 0.);
      vec2 f = vec2(dot(vWorld, side), vWorld.y);
      float block_ = floor(dot(vWorld, abs(n)) * .2);
      vec2 cell = vec2(4.2, 4.6), k = floor(f / cell), r = fract(f / cell) * cell - cell * .5;
      float h = hash(vec3(k, block_)), hall = hash(vec3(k.x, floor(k.y / 4.), block_ + 9.));
      // Every few bays a pipe runs the full height, with a brass collar on each floor.
      float pipe = step(.62, hash(vec3(k.x, block_, 5.)));
      float px = (r.x + 1.62) / .42;
      float onPipe = pipe * step(abs(px), 1.);
      // Arched windows, and a round one here and there.
      vec2 w = r - vec2(.25, -.1);
      float arch = max(abs(w.x) - .82, w.y > .55 ? length(w - vec2(0., .55)) - .82 : abs(w.y + .35) - .95);
      float porthole = length(w - vec2(0., .1)) - 1.25;
      float open_ = hall > .86 ? porthole : arch;
      float pane = step(open_, 0.), frame_ = step(open_, .16) - pane;
      float gallery = step(abs(r.y + 2.05), .13);
      base = mix(vec3(.15, .24, .34), vec3(.30, .20, .34), noise(vec3(f * .045, block_)));
      base *= .85 + .3 * step(.52, brush);
      base = mix(base, vec3(.72, .48, .30), frame_ * .8 + gallery);
      float on = step(.60, h) * pane;
      vec3 room = h > .955 ? vec3(1., .34, .46) : h > .91 ? vec3(.46, .92, .82) : vec3(1., .63, .30);
      // Someone is home: a lamp, a shelf and a shape by the window.
      float lampPool = smoothstep(1.9, .2, length(w - vec2(fract(h * 31.) - .5, .5)));
      float shape_ = step(length((w - vec2(fract(h * 17.) * 1.1 - .55 + .3 * sin(uTime * (.5 + h) + h * 60.), -.75 + .04 * sin(uTime * 5. + h * 90.))) * vec2(1.5, 1.)), .48);
      room *= (.55 + .6 * lampPool) * (1. - .72 * shape_ * step(.8, h));
      room *= 1. - .5 * (step(abs(w.x), .05) + step(abs(w.y - .2), .05));
      base = mix(base, mix(vec3(.07, .11, .22), room, on), pane);
      glow = on; id += pane * 2. + on + frame_ + gallery * 4.;
      if (onPipe > .5) {
        float collar = step(abs(r.y), .22);
        base = mix(vec3(.95, .91, .84), vec3(.80, .50, .26), collar);
        // Blue brushwork climbs the glaze.
        float vine = abs(px - sin(f.y * 1.1 + k.x) * .5) - .10;
        base = mix(base, vec3(.18, .30, .72), step(vine, 0.) * (1. - collar));
        n = normalize(n + side * px * 1.5); glow = 0.; id += 40. + collar;
      }
    } else base = vec3(.26, .24, .36);
  #elif KIND == 13 // solar terraces: white shells with oval openings
    if (n.y < .5) {
      vec2 f = vec2(abs(n.x) > .5 ? vWorld.z : vWorld.x, vWorld.y);
      vec2 cell = vec2(7., 11.), c = (fract(f / cell + vec2(.5, .36)) - .5) * cell;
      c.x += c.y * .22;
      float oval = length(c / vec2(2.1, 3.7));
      float deep_ = smoothstep(1.02, .98, oval), rim = smoothstep(1.22, 1.18, oval) - deep_;
      base = mix(base, vec3(.99, .80, .62), rim * .5);
      base = mix(base, mix(vec3(.20, .22, .60), vec3(1., .74, .44), smoothstep(-2.5, -3.4, c.y + (brush - .5) * 2.)), deep_);
      glow = deep_ * .55; id += deep_ > .5 ? 2. : rim > .5 ? 1. : 0.;
    } else {
      // Long inlaid curves, like a tailor's marks.
      float flow = vWorld.x + sin(vWorld.z * .11) * 2.6;
      float inlay = smoothstep(.035, .02, abs(fract(flow / 3.) - .5) * 3. - .0);
      base = mix(base, vec3(.93, .70, .60), inlay * .7);
      base *= .97 + .05 * step(.5, brush);
    }
  #elif KIND == 15 // the skin of a solar tower: rows of tall ovals that lean with the shell
    float round_ = atan(vLocal.x, vLocal.z) / 6.28318 * 11., high_ = vLocal.y / 8.6;
    float row = floor(high_), around = round_ + row * .5 + fract(high_) * .4;
    vec2 e = vec2((fract(around) - .5) / .30, (fract(high_) - .5) / .40);
    float oval = length(e), h = hash(vec3(mod(floor(around), 11.), row, vInstance * 20.));
    float inside = step(oval, 1.), rim = step(oval, 1.14) - inside;
    if (vLocal.y > -8. || vLocal.y < -66.) inside = rim = 0.;
    vec3 room = mix(vec3(.18, .22, .62), h > .8 ? vec3(1., .52, .50) : vec3(1., .78, .46), smoothstep(.1, -.5, e.y + (brush - .5)) * step(.35, h));
    base = mix(mix(base, vec3(.98, .72, .56), rim), room, inside);
    glow = inside * .6; id += inside * 2. + rim;
  #elif KIND == 14 // the football pitch
    if (n.y > .5) {
      base = mix(vec3(.36, .80, .60), vec3(.44, .87, .66), step(.5, fract(vWorld.x / 5.2 + .5)));
      vec2 p = vWorld.xz - vec2(0., -84.);
      float line = min(abs(abs(p.x) - 11.4), abs(abs(p.y) - 15.6));
      line = max(abs(p.x) - 11.4, abs(p.y) - 15.6) > .1 ? 9. : min(min(line, abs(p.x)), abs(length(p) - 4.));
      base = mix(base, vec3(1.), smoothstep(.10, .06, line));
      id += line < .08 ? 1. : 0.;
    }
  #endif

  // Beams that Pom can catch hold their light, and the one Pom looks at brightens.
  #ifdef CATCH
    float chosen = smoothstep(9., 0., distance(vWorld.xz, uCatch)) * uLure;
    base = mix(base, vec3(1., .62, .34), .4 + .6 * chosen);
    glow = max(glow, .45 + .55 * chosen);
  #endif

  #ifdef HELD
    vec3 key = normalize(vec3(SUN.x, SUN.y + .3, SUN.z) * uToWorld);
    float facing = dot(n, key) * .5 + .5 + (brush - .5) * .16;
    float deep = uDeep;
    // Dawn wraps the arm; the shadow side cools from coral to ink blue.
    vec3 solar = base * mix(banded(exp2(facing * 7.5) - 1., brush), vec3(1.06, 1.0, .94), smoothstep(.50, .54, facing));
    vec3 toPom = uPom - vWorld;
    float contact = smoothstep(.092, .05, length(toPom) + (brush - .5) * .03) * smoothstep(.1, .5, dot(n, normalize(toPom)));
    solar *= mix(vec3(1.), vec3(.42, .36, .62), contact);
    vec3 world = uEye + uToWorld * vWorld, nw = uToWorld * n;
    vec3 lamps = lamplight(world, nw, brush);
    lamps = mix(lamps, vec3(dot(lamps, vec3(.36, .5, .14))), .4);
    vec3 steam = base * (lamps * 1.35 + vec3(.24, .29, .40) * (.6 + .4 * nw.y) + .05);
    float rim = smoothstep(.45, .75, 1. - max(0., dot(n, view)));
    steam += rim * mix(vec3(.20, .55, .62), vec3(1., .45, .30), smoothstep(-.3, .3, n.x)) * .5;
    vec3 c = mix(mix(solar, steam, deep), base, glow);
    outColor = vec4(c, 1.);
    outData = vec4(oct(n), id, -vDepth);
  #else

  vec3 dir = -view;
  // Which city this point belongs to; the border wavers like the steam itself.
  float deep = smoothstep(.6, -.6, vWorld.y - STEAM);
  vec3 solar = vec3(0.), steam = vec3(0.);
  if (deep < 1.) {
    vec2 s = sunlight(vWorld, n, brush);
    float facing = dot(n, SUN) + (brush - .5) * .10;
    float lit = smoothstep(.02, .06, facing) * smoothstep(.35, .6, s.x);
    float gap = max(s.y, (1. - smoothstep(-.1, .1, facing)) * .5);
    // White takes the full spectrum. Pigment keeps its own colour in the shade.
    float white = smoothstep(.45, .85, min(base.r, min(base.g, base.b)));
    vec3 hue = banded(gap, brush);
    vec3 shade = base * mix(hue * .5 + .55, hue * .94 + .06, white);
    // White walls bounce a little of the day back.
    shade += base * vec3(.10, .12, .11) * (n.y * .5 + .5);
    solar = mix(shade, base * vec3(1.05, 1.02, .97), lit);
    solar = mix(solar, base, glow);
    float air = 1. - exp(-pow(dist / 330., 1.25));
    float low = smoothstep(16., 0., vWorld.y - STEAM) * smoothstep(20., 140., dist) * .7;
    solar = mix(solar, mix(day(dir), vec3(1., .96, .90), .35), max(air, low));
  }
  if (deep > 0.) {
    vec3 ceiling = vec3(.24, .36, .44) * smoothstep(-1.1, 1.2, n.y + (brush - .5) * .3) + vec3(.05, .05, .13);
    vec3 fall = vec3(0.);
    for (int i = 0; i < ${SHAFTS}; i++) fall += vec3(1., .86, .66) * smoothstep(1.04, .96, length(vWorld.xz - uShaft[i].xy) / uShaft[i].z + (brush - .5) * .08) * uShaft[i].w * (.25 + .75 * max(0., n.y));
    steam = base * (ceiling + lamplight(vWorld, n, brush) + fall * 1.3);
    if (wet > 0.) {
      vec3 ripple = vec3(noise(vec3(vWorld.xz * 1.7, uTime * .4)) - .5, 0., noise(vec3(vWorld.zx * 1.7, uTime * .4 + 9.)) - .5);
      vec3 r = reflect(dir, normalize(n + ripple * .10));
      vec3 mirror = night(r) * 1.2;
      for (int i = 0; i < ${LAMPS}; i++) {
        vec3 to = uLamp[i].xyz - vWorld;
        float along = max(0., dot(to, r));
        vec3 miss = to - r * along;
        // Reflections on wet stone smear towards the viewer.
        miss.y *= .22;
        mirror += uGlow[i] * smoothstep(1.5, .1, length(miss)) * .9;
      }
      steam = mix(steam, mirror, wet * (.3 + .7 * pow(1. - max(0., view.y), 2.)) * .8);
    }
    steam = mix(steam, base * 1.15, glow);
    float air = 1. - exp(-dist / 125.);
    steam = mix(steam, night(dir), air * (1. - glow * .45));
  }
  outColor = vec4(mix(solar, steam, deep), 1. + wet * deep);
  #ifdef RIDES
    id += 10000.; // the last pass keeps the train sharp for its riders
  #endif
  outData = vec4(oct(n), id, vDepth);
  #endif
}`;

export const shared = {
  uTime: { value: 0 },
  uEye: { value: new THREE.Vector3() },
  /** 0 with Pim above the steam, 1 below. */
  uDeep: { value: 0 },
  uShadow: { value: null as THREE.Texture | null },
  uShadowMatrix: { value: new THREE.Matrix4() },
  uShadowRange: { value: 1 },
  uToWorld: { value: new THREE.Matrix3() },
  uPom: { value: new THREE.Vector3() },
  /** Where the left palm touches the world, and how firmly. */
  uPalm: { value: new THREE.Vector4() },
  /** Where Pom would catch, and how surely. */
  uCatch: { value: new THREE.Vector2() },
  uLure: { value: 0 },
  uLamp: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(0, 0, 0, 0.001)) },
  uGlow: { value: Array.from({ length: LAMPS }, () => new THREE.Vector3()) },
  uShaft: { value: Array.from({ length: SHAFTS }, () => new THREE.Vector4(0, 0, 1, 0)) },
  uPulse: { value: Array.from({ length: PULSES }, () => new THREE.Vector4()) },
  uRing: { value: Array.from({ length: PULSES }, () => new THREE.Vector2()) },
};

const KINDS: Record<string, number> = { harlequin: 1, window: 2, lamp: 2, solar: 3, steam: 6, wind: 8, teal: 9, cable: 10, street: 11, stop: 11, tower: 12, terrace: 13, pitch: 14, shell: 15 };
let nextId = 1;

type Options = { color?: THREE.Color; held?: boolean; grain?: number; flaps?: boolean; catch?: boolean; rides?: boolean; runs?: boolean };
export function paint(name: string, options: Options = {}) {
  const color = (options.color ?? new THREE.Color(1, 1, 1)).clone().convertLinearToSRGB();
  return new THREE.ShaderMaterial({
    name,
    glslVersion: THREE.GLSL3,
    side: THREE.DoubleSide,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    defines: { KIND: KINDS[name] ?? 0, ...(options.held && { HELD: "" }), ...(options.flaps && { FLAPS: "" }), ...(options.catch && { CATCH: "" }), ...(options.rides && { RIDES: "" }), ...(options.runs && { RUNS: "" }) },
    uniforms: { ...shared, uColor: { value: new THREE.Vector3(color.r, color.g, color.b) }, uId: { value: nextId++ }, uGrain: { value: options.grain ?? 0.9 } },
  });
}

/** Writes only depth, for the sun's view of the city. */
export const depthOnly = () => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: VERTEX, fragmentShader: "out vec4 c; void main() { c = vec4(1.); }", uniforms: { uTime: shared.uTime } });

/** Repaints every mesh in a loaded model. */
export function repaint(root: THREE.Object3D, options: Options = {}) {
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const { name, color } = node.material as THREE.MeshStandardMaterial;
    node.material = paint(name, { color, ...options });
    node.frustumCulled = false;
  });
  return root;
}
