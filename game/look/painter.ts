// Draws a frame: the lit world, the air in it, motion blur, glow, and last the film it is developed on.
import * as THREE from "three";
import type { Loading } from "../loading";
import { REACHES } from "../world/detail";
import { SunLight } from "three/addons/lights/SunLight.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { FXAAShader } from "three/addons/shaders/FXAAShader.js";
import { raycast } from "../movement/solid";
import { QUAY, STEAM, WATER } from "../world/level";
import { SHADOW_LAYER } from "../world/models";
import { AIR, LAMPS, direction } from "./air";
import { createCosts } from "./costs";
import { RAIN_LAYER, THICK_LAYER, view } from "./drift";
import { FOLIAGE_LAYER, LATE_LAYER, gray, shared, texture } from "./paint";
import { createRain } from "./rain";
import { ROOFS, mapHeights } from "./roofs";
import { type Mood, WEATHERS, type Weather, type WeatherName, between, skyTurn } from "./weather";

const FULLSCREEN = /* glsl */ `out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FULLSCREEN, fragmentShader, uniforms, depthTest: false, depthWrite: false });

const SKY = /* glsl */ `
uniform sampler2D uSky, uSkyNext; uniform vec3 uSkyColor, uSkyColorNext, uSun, uSunColor; uniform float uBlend;
/** A color of its own for the haze, how much of it there is, and how far away the haze begins. */
uniform vec4 uVeil; uniform float uVeiled;
/** How far each sky is turned, and how hard its clouds stand out. */
uniform vec2 uSkyShape, uSkyShapeNext;
vec3 oneSky(sampler2D picture, vec2 shape, vec3 color, vec3 d, float blur) {
  vec2 at = vec2(fract(atan(d.x, -d.z) / 6.28318 + .5 + shape.x), clamp(asin(clamp(d.y, -1., 1.)) / 1.5708, .015, .995));
  vec3 s = textureLod(picture, at, blur).rgb;
  s = s * s * 8.; float l = max(1e-3, dot(s, vec3(.33)));
  return s * pow(l, shape.y - 1.) * color;
}
/** Light from the sky in a direction, on its way from one weather to the next. Below the horizon it stays the color of the haze. */
vec3 sky(vec3 d, float blur) {
  vec3 now = uBlend < 1. ? oneSky(uSky, uSkyShape, uSkyColor, d, blur) : vec3(0.);
  return uBlend > 0. ? mix(now, oneSky(uSkyNext, uSkyShapeNext, uSkyColorNext, d, blur), uBlend) : now;
}
/** The color distance fades to, brighter towards the sun but never white. */
vec3 hazeColor(vec3 d) {
  float towards = max(0., dot(d, uSun));
  vec3 c = sky(normalize(vec3(d.x, .10 + max(0., d.y), d.z)), 6.) * .9 + uSunColor * (pow(towards, 5.) * .03 + pow(towards, 40.) * .05);
  float l = dot(c, vec3(.33)) / .34;
  c = mix(c, dot(c, vec3(.33)) * uVeil.rgb, uVeiled);
  return c / sqrt(1. + l * l);
}
`;

const VIEW = /* glsl */ `
uniform highp sampler2D uDepth; uniform sampler2D uData; uniform mat4 uRay, uView; uniform vec3 uEye, uAhead; uniform vec2 uPixel;
const float NEAR = ${(0.12).toFixed(3)}, FAR = ${(3000).toFixed(1)};
float metres(vec2 uv) { float z = texture(uDepth, uv).r * 2. - 1.; return 2. * NEAR * FAR / (FAR + NEAR - z * (FAR - NEAR)); }
vec3 look(vec2 uv) { vec4 p = uRay * vec4(uv * 2. - 1., 1., 1.); return normalize(p.xyz / p.w - uEye); }
vec3 unoct(vec2 e) { vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); }
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;

/** Half size: how closed-in a point is, and the steam along the ray to it. */
const STEAM_AND_SHADE = /* glsl */ `
precision highp float; in vec2 vUv; layout(location = 0) out vec4 outSteam; layout(location = 1) out vec4 outShade;
${AIR}${SKY}${VIEW}
uniform vec4 uLamp[${LAMPS}]; uniform vec3 uLampColor[${LAMPS}]; uniform float uLampPower;
void main() {
  vec3 dir = look(vUv); float cosine = max(.05, dot(dir, uAhead));
  vec4 data = texture(uData, vUv);
  bool held = data.w > 3.5, open_ = data.w < .5;
  float dist = held ? .4 : open_ ? 2600. : metres(vUv) / cosine;
  vec3 p = uEye + dir * dist;
  // Every square of 3 by 3 pixels holds nine different offsets, so the average that is taken of it later leaves no pattern.
  // A row or a column alone doesn't average to the same, but has one offset in each third of a step. If it were less spread, far steam would show stripes.
  ivec2 cell = ivec2(gl_FragCoord.xy); float jitter = (float(3 * ((cell.x + 2 * cell.y) % 3) + cell.y % 3) + .5) / 9.;

  // Corners and undersides get less light.
  float shade = 1.;
  if (!held && !open_ && dist < 160.) {
    vec3 n = unoct(data.xy); float sum = 0., reach = 1.1 + dist * .02;
    float size = reach / (dist * cosine) * .8;
    for (int i = 0; i < 14; i++) {
      float a = float(i) * 2.39996 + jitter * 6.28318, r = sqrt((float(i) + .5) / 14.);
      vec2 uv = vUv + vec2(cos(a) * uPixel.x / uPixel.y, sin(a)) * r * size;
      vec4 other = texture(uData, uv);
      if (other.w > 2.5 || other.w < .5) continue;
      vec3 d = look(uv); vec3 to = uEye + d * metres(uv) / max(.05, dot(d, uAhead)) - p;
      float l = dot(to, to);
      sum += max(0., dot(to, n) - .02 - dist * .0012) / (l + .06) * smoothstep(reach * reach * 2.2, 0., l);
    }
    shade = 1. / (1. + sum * .42);
  }
  outShade = vec4(shade, 0., 0., 1.);

  // Steam: walk through the band it lives in.
  const float HALF = 10., BAND = 28.;
  float t0 = 0., t1 = min(dist, 700.);
  if (abs(dir.y) > 1e-4) {
    float a = (STEAM - BAND - uEye.y) / dir.y, b = (STEAM + BAND - uEye.y) / dir.y;
    t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b));
  } else if (abs(uEye.y - STEAM) > BAND) t1 = 0.;
  vec3 light = vec3(0.); float clear_ = 1.;
  if (t1 > t0) {
    vec3 haze = hazeColor(dir), above = sky(vec3(0., 1., 0.), 7.);
    float phase = .5 + .7 * pow(max(0., dot(dir, uSun)), 4.);
    const int STEPS = 24;
    float before = t0;
    for (int i = 0; i < STEPS; i++) {
      // Steps grow with distance.
      float f = (float(i) + 1.) / float(STEPS), next = t0 + (t1 - t0) * f * f, step_ = next - before;
      vec3 q = uEye + dir * (before + step_ * jitter); before = next;
      // Most steps end above, below or between the banks, and need no more noise.
      float height = (q.y - STEAM - swell(q.xz)) / HALF;
      if (abs(height) >= 1.) continue;
      float body_ = bank(q.xz);
      if (body_ <= 0.) continue;
      float rough = noise(q * vec3(.11, .16, .11) + vec3(0., -uTime * .12, uTime * .05)) * .7 + noise(q * .37 + vec3(0., -uTime * .3, 0.)) * .3;
      float d = max(0., (1. - height * height) * body_ - (1. - rough) * 1.05) * 1.5 * uSteam * .13;
      if (d <= 0.) continue;
      float high = smoothstep(-1., 1., height);
      // Steam a few meters closer to the sun takes light from this spot, so every billow has a bright side and a dark one.
      vec3 s = q + uSun * 18.;
      float upSun = (s.y - STEAM - swell(s.xz)) / HALF;
      float ahead = max(0., (1. - upSun * upSun) * bank(s.xz) - (1. - noise(s * vec3(.11, .16, .11) + vec3(0., -uTime * .12, uTime * .05))) * 1.05);
      float shaded = exp(-ahead * 6.);
      vec3 lit = uSunColor * mix(vec3(1.), uVeil.rgb * .5, uVeiled) * phase * (.04 + .8 * high * high * shaded) * .5 + mix(haze * .55, above * .6, .4) * mix(skyOpen(q.y), 1., high) * mix(.38, 1.2, shaded);
      for (int k = 0; k < 5; k++) { vec3 to = uLamp[k].xyz - q; float r2 = dot(to, to), R = uLamp[k].w * 1.6; if (r2 < R * R) lit += uLampColor[k] * uLampPower * .9 * (1. - r2 / (R * R)) / (r2 * .5 + 1.2); }
      float through = exp(-d * step_);
      light += clear_ * (1. - through) * lit; clear_ *= through;
      if (clear_ < .01) break;
    }
  }
  outSteam = vec4(light, clear_);
}`;

/** Puts the air into the lit world and lays reflections on wet ground. */
const COMPOSE = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 c;
uniform sampler2D uColor, uSteamed, uShade; uniform vec4 uLamp[${LAMPS}]; uniform vec3 uLampColor[${LAMPS}]; uniform float uLampPower, uWet, uDisc, uMist, uIndoors;
${AIR}${ROOFS}${SKY}${VIEW}
bool isSea(float thing) { return thing > 1.1 && thing < 1.4; }
/** What a wet surface shows: the scene upside down, found by walking along the reflected ray. The sea is too rough to need small steps, or to show itself. */
vec4 mirrored(vec3 p, vec3 r, float jitter, bool sea) {
  float t = .5 + jitter * .6, reach = sea ? .4 : .2;
  for (int i = 0; i < (sea ? 13 : 24); i++) {
    vec4 q = uView * vec4(p + r * t, 1.);
    vec2 uv = q.xy / q.w * .5 + .5;
    if (q.w < .1 || any(greaterThan(abs(uv - .5), vec2(.5)))) return vec4(0.);
    vec4 data = texture(uData, uv);
    if (data.w > .5 && data.w < 3.5 && !(sea && isSea(data.w))) {
      float d = metres(uv);
      if (d < q.w && q.w - d < 1.2 + t * reach) { vec2 edge = smoothstep(vec2(.5), vec2(.36), abs(uv - .5)); return vec4(min(texture(uColor, uv).rgb, vec3(12.)), edge.x * edge.y); }
    }
    t *= sea ? 1.45 : 1.24;
  }
  return vec4(0.);
}
void main() {
  vec4 data = texture(uData, vUv); vec3 dir = look(vUv);
  float cosine = max(.05, dot(dir, uAhead));
  bool held = data.w > 3.5, open_ = data.w < .5;
  vec3 col = texture(uColor, vUv).rgb;
  float jitter = grain(gl_FragCoord.xy);
  // The half-size pictures are read from the neighbors at the same depth.
  float mine = metres(vUv); vec4 steam = vec4(0.); float shade = 0., total = 0., depth = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec2 uv = vUv + vec2(x, y) * uPixel * 2.;
    float there = metres(uv), w = 1. / (.02 + abs(there - mine) / mine);
    steam += texture(uSteamed, uv) * w; shade += texture(uShade, uv).r * w; depth += there * w; total += w;
  }
  steam /= total; shade /= total;
  // Something too thin for the half-size picture only gets the steam in front of it.
  steam = mix(vec4(0., 0., 0., 1.), steam, pow(min(1., mine * total / depth), 4.));
  if (held) { c = vec4(col, 1.); return; }

  float dist = open_ ? 2600. : mine / cosine;
  vec3 p = uEye + dir * dist;
  if (open_) {
    float near = dot(dir, uSun), disc = smoothstep(.99955, .9998, near);
    // Low over an open sea, the sun is a gold disc with an orange rim, and it reddens the clouds around it.
    vec3 low = sky(dir, 0.) + uSunColor * vec3(1., .4, .05) * .5 * exp((near - .9996) * 900.);
    col = mix(sky(dir, 0.) + uSunColor * uDisc * disc * 14., mix(low, uSunColor * mix(vec3(1.3, .5, .05), vec3(1.6, 1.4, .5), smoothstep(.9997, .99995, near)), disc), uOpen);
  }
  else {
    col *= shade;
    if (data.z > .03) {
      vec3 n = unoct(data.xy), r = reflect(dir, n); r.y = abs(r.y);
      float fresnel = .04 + .96 * pow(1. - max(0., dot(-dir, n)), 5.), clear_ = data.z * clamp(fresnel * 1.6 + .05 + .28 * uOpen, 0., .85);
      bool sea = isSea(data.w);
      vec4 m = sea && clear_ < .05 ? vec4(0.) : mirrored(p, r, jitter, sea);
      // The sky was already reflected, so what stands in its way takes its place.
      col = mix(col, m.rgb, m.a * clear_);
      if (uOpen > 0.) {
        // Under an open sky the whole of it lies on wet stone in long, broken patches, with a path of light towards the sun.
        float film = smoothstep(.40, .60, noise(p * vec3(1.7, 1., .8)) * .5 + noise(p * vec3(7., 1., 4.)) * .3 + noise(p * vec3(26., 1., 13.)) * .2);
        vec3 calm = reflect(dir, normalize(mix(n, vec3(0., 1., 0.), .75 * smoothstep(.8, .95, n.y)))); calm.y = abs(calm.y);
        float seen = (1. - m.a) * uOpen * smoothstep(400., 150., dist);
        float path = pow(max(0., dot(normalize(calm.xz), normalize(uSun.xz))), mix(60., 900., max(smoothstep(.06, .3, fresnel), smoothstep(30., 90., dist))));
        // The sea has the sky in it already.
        col = mix(col, sky(calm, 1.) * vec3(1.2, 1.08, .88), (sea ? 0. : 1.) * min(1., data.z * 4.) * film * (fresnel + .5) * seen);
        col += uSunColor * vec3(1.3, .66, .16) * path * film * mix(1.8, .7, smoothstep(.05, .15, fresnel)) * min(1., data.z * mix(3., 1., smoothstep(30., 90., dist))) * seen;
      }
    }
    // Haze is thicker low down.
    float low = exp(-max(0., min(p.y, uEye.y) - STREET) / 60.);
    float far = 1. - exp(-pow(max(0., dist - uVeil.w) * uHaze * mix(.0011, .0024, low), 1.15));
    vec3 haze = hazeColor(dir) * mix(1., skyOpen(mix(p.y, uEye.y, .5)), .75) * (1. - .9 * uIndoors * roofed(p));
    col = mix(col, haze, far);
    if (uMist > 0.) {
      // It thins out over a few meters of height, and ends where the city meets the sea.
      const float THIN = 8.;
      float rise = max(.5, abs(uEye.y - p.y)), below = exp(-max(0., min(p.y, uEye.y) - STREET) / THIN);
      float banks = smoothstep(.25, .75, noise(vec3(p.xz * .016 + uTime * .01, 2.)) * .65 + noise(p * vec3(.05, .08, .05) - uTime * .03) * .35);
      col = mix(haze, col, exp(-uMist * max(0., dist - 40.) * below * min(1., THIN / rise) * (.35 + 1.3 * banks) * smoothstep(${(QUAY - 10).toFixed(1)}, ${(QUAY + 40).toFixed(1)}, p.z)));
    }
  }
  // Light hangs around lamps, more so in wet air. Mist throws it on ahead, so the glow stays around the lamp and leaves the rest of the view clear. One that reaches over 30 m stands for the glow of a whole street, and has none.
  vec3 halo = vec3(0.); float end = min(dist, 200.);
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 to = uLamp[i].xyz - uEye; float b = dot(to, dir), off = dot(to, to), h = sqrt(max(off - b * b, .09)), ahead = .5 + .5 * b / sqrt(off + .1);
    halo += uLampColor[i] * smoothstep(uLamp[i].w * .7, 0., h) * step(uLamp[i].w, 30.) * ahead * ahead * ahead * ahead * atan(end * h, h * h - b * (end - b)) / h;
  }
  col += halo * uLampPower * (.005 + .006 * uWet);
  col = col * steam.a + steam.rgb;
  c = vec4(col, 0.);
}`;

/** Camera motion blur. Pim's arms and the line move with the camera, so they stay sharp and never smear into the world. */
const MOTION = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 c;
uniform sampler2D uColor; uniform mat4 uPrevious; uniform vec3 uCarried; uniform float uShutter;
${VIEW}
/** Film is white long before this. Without a limit, one glint of the sun lights up the glow of the whole picture and flickers when something passes in front of it. */
vec4 light(vec2 uv) { return min(texture(uColor, uv), vec4(16.)); }
void main() {
  vec4 here = light(vUv), data = texture(uData, vUv);
  if (data.w > 2.5) { c = here; return; }
  vec3 dir = look(vUv);
  float d = data.w < .5 ? 2600. : metres(vUv) / max(.05, dot(dir, uAhead));
  vec4 q = uPrevious * vec4(uEye + dir * d - (data.w > 1.5 ? uCarried : vec3(0.)), 1.);
  vec2 v = (vUv - (q.xy / q.w * .5 + .5)) * uShutter;
  float len = length(v);
  v *= min(1., .045 / max(1e-6, len));
  if (len < uPixel.x * 1.2) { c = here; return; }
  float start = grain(gl_FragCoord.xy); vec3 sum = vec3(0.); float total = 0.;
  for (int i = 0; i < 9; i++) {
    vec2 uv = vUv + v * ((float(i) + start) / 9. - .5);
    if (texture(uData, uv).w > 2.5) continue;
    sum += light(uv).rgb; total += 1.;
  }
  c = vec4(total > 0. ? sum / total : here.rgb, 1.);
}`;

/** From light to picture: exposure, a film-like curve, the grade, darker corners and a little grain. */
const DEVELOP = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 c; uniform sampler2D uColor; uniform float uVivid;
#include <tonemapping_pars_fragment>
void main() {
  vec3 col = clamp(AgXToneMapping(min(texture(uColor, vUv).rgb, vec3(60.))), 0., 1.);
  col = mix(col * 12.92, 1.055 * pow(col, vec3(1. / 2.4)) - .055, step(.0031308, col));
  col = mix(vec3(dot(col, vec3(.2126, .7152, .0722))), col, uVivid);
  col = mix(col, smoothstep(0., 1., col), .26);
  vec2 off = vUv - .5;
  col *= 1. - dot(off, off) * .42;
  col += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) * .012;
  c = vec4(col, 1.);
}`;

const tint = new THREE.Vector3();
const spot = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
/** How closed-in the eye is from above, from 0 to 1. A bridge overhead does not make a room, and nor does a deck far above the street. */
function enclosed(eye: THREE.Vector3) {
  let roofs = 0;
  for (let i = 0; i < 8; i++) {
    const [turn, far] = [(i * Math.PI) / 4 + 0.4, i % 2 ? 6.5 : 1.8];
    if (raycast(spot.set(eye.x + Math.cos(turn) * far, eye.y, eye.z + Math.sin(turn) * far), UP, 25) < 25) roofs++;
  }
  return THREE.MathUtils.smoothstep(roofs / 8, 0.7, 1);
}
const sphere = new THREE.Sphere();
type Foliage = { mesh: THREE.Mesh; depth: THREE.Mesh };

const programs = new Map<string, number>();
function programRank(material: THREE.Material) {
  const { userData } = material;
  if (userData.programRank === undefined) {
    const key = `${material.type}/${material.side}/${material.customProgramCacheKey()}`;
    if (!programs.has(key)) programs.set(key, programs.size);
    userData.programRank = programs.get(key);
  }
  return userData.programRank as number;
}

export class Painter {
  readonly renderer: THREE.WebGLRenderer;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private quadScene = new THREE.Scene().add(this.quad);
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private world: THREE.WebGLRenderTarget;
  private half: THREE.WebGLRenderTarget;
  private targets: THREE.WebGLRenderTarget[];
  /** The developed picture, before its edges are smoothed. */
  private developed: THREE.WebGLRenderTarget;
  private sun = new SunLight(0xffffff, 1);
  private bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.12, 0.5, 1.6);
  private rain: ReturnType<typeof createRain>;
  private passes: { steam: THREE.ShaderMaterial; compose: THREE.ShaderMaterial; motion: THREE.ShaderMaterial; develop: THREE.ShaderMaterial; smooth: THREE.ShaderMaterial };
  private uniforms: Record<string, THREE.IUniform>;
  private environments = new Map<WeatherName, THREE.Texture>();
  private pmrem: THREE.PMREMGenerator | null = null;
  private skyDome: THREE.Scene | null = null;
  private exposure = 1;
  private previous: THREE.Matrix4 | null = null;
  private adapted = -1;
  private fresh = true;
  private shaded = false;
  private warming = false;
  private aways = new Map<THREE.Mesh, number>();
  private splitPlain = false;
  private readonly moving: THREE.Object3D[];
  private readonly foliageDepth = new THREE.Scene();
  private foliage: Foliage[] | null = null;
  /** How far the nearest train moved since the last frame. */
  readonly carried = new THREE.Vector3();
  readonly costs: ReturnType<typeof createCosts>;

  /** `air` holds what is see-through and drawn over the world. `ahead` draws pictures that the world shows. In the middle of the world they would make the graphics card put it aside and fetch it again. */
  constructor(canvas: HTMLCanvasElement, private scene: THREE.Scene, private air: THREE.Scene, private ahead: (renderer: THREE.WebGLRenderer) => void) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: true });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.autoClear = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.info.autoReset = false;
    this.costs = createCosts(this.renderer);
    // Draw woods and hillsides from near to far so that nearer surfaces hide the ones behind them.
    this.renderer.setOpaqueSort((a, b) => {
      const late = a.material.userData.late ?? 0;
      return a.renderOrder - b.renderOrder || late - (b.material.userData.late ?? 0)
        || (late
          ? this.away(a.object) - this.away(b.object)
          : programRank(a.material) - programRank(b.material) || Number(a.object instanceof THREE.InstancedMesh) - Number(b.object instanceof THREE.InstancedMesh))
        || a.material.id - b.material.id || a.id - b.id;
    });
    const target = (more = {}) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...more });
    this.world = target({ count: 2, depthBuffer: true, depthTexture: new THREE.DepthTexture(1, 1, THREE.FloatType) });
    this.world.textures[1].minFilter = this.world.textures[1].magFilter = THREE.NearestFilter;
    this.half = target({ count: 2 });
    this.targets = [target(), target()];
    this.developed = target({ type: THREE.UnsignedByteType });

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.far = 420;
    this.sun.shadow.camera.near = 1;
    // The near shadow map has texels of about 16 cm. With a smaller offset, flat ground shades itself in stripes.
    this.sun.shadow.normalBias = 0.35;
    this.sun.shadow.bias = -0.0002;
    this.sun.shadow.radius = 2.2;
    this.sun.layers.enableAll();
    this.sun.shadow.camera.layers.enable(SHADOW_LAYER);
    scene.add(this.sun);
    this.moving = scene.children.filter((root) => root.matrixWorldAutoUpdate);
    scene.matrixWorldAutoUpdate = this.foliageDepth.matrixWorldAutoUpdate = false;

    const value = <T>(v: T) => ({ value: v });
    view.uDepth.value = this.world.depthTexture;
    view.uData.value = this.world.textures[1];
    const u: Record<string, THREE.IUniform> = {
      ...shared, ...view,
      uVeil: value(new THREE.Vector4(1, 1, 1, 0)), uVeiled: value(0), uDisc: value(0), uMist: value(0), uIndoors: value(0),
      uSky: value(null), uSkyShape: value(new THREE.Vector2()), uSkyColor: value(new THREE.Vector3()),
      uSkyNext: value(null), uSkyShapeNext: value(new THREE.Vector2()), uSkyColorNext: value(new THREE.Vector3()),
      uRay: value(new THREE.Matrix4()), uView: value(new THREE.Matrix4()),
      uAhead: value(new THREE.Vector3()),
      uPrevious: value(new THREE.Matrix4()), uCarried: value(this.carried), uShutter: value(0.5),
      toneMappingExposure: value(1),
      uTint: value(new THREE.Vector3()),
    };
    this.uniforms = u;
    for (const { sky } of Object.values(WEATHERS)) texture(`sky-${sky}`, false);
    const [first, second] = this.targets;
    this.passes = {
      steam: pass(STEAM_AND_SHADE, u),
      compose: pass(COMPOSE, { ...u, uColor: value(this.world.textures[0]), uSteamed: value(this.half.textures[0]), uShade: value(this.half.textures[1]) }),
      motion: pass(MOTION, { ...u, uColor: value(first.texture) }),
      develop: pass(DEVELOP, { ...u, uColor: value(second.texture), uVivid: value(gray.on ? 0 : 1.12) }),
      smooth: new THREE.ShaderMaterial({ ...FXAAShader, uniforms: { tDiffuse: value(this.developed.texture), resolution: u.uPixel }, depthTest: false, depthWrite: false, toneMapped: false }),
    };
    this.passes.develop.toneMapped = false;

    this.rain = createRain(u);
    air.add(...this.rain.meshes);
  }

  /** Looks down on the still parts of the city once, to know what is under a roof and how high the ground is. */
  mapHeights(still: THREE.Object3D[]) {
    const { roofs, floors } = mapHeights(this.renderer, still);
    shared.uRoofs.value = roofs;
    shared.uFloors.value = floors;
  }

  /** Starts on the shaders. The browser works on many of them at once, while the rest loads. */
  async compile(eye: THREE.Camera) {
    this.foliage ??= this.gatherFoliage(this.scene);
    this.renderer.setRenderTarget(this.world);
    const { mask } = eye.layers;
    eye.layers.enable(FOLIAGE_LAYER);
    eye.layers.enable(LATE_LAYER);
    try {
      await Promise.all([this.scene, this.air, this.foliageDepth].map((scene) => this.renderer.compileAsync(scene, eye)));
    } finally {
      eye.layers.mask = mask;
    }
  }

  /** Registers alpha-cutout foliage from a subtree streamed in after startup. */
  addFoliage(root: THREE.Object3D) {
    const added = this.gatherFoliage(root);
    if (this.foliage) this.foliage.push(...added);
    else this.foliage = added;
    if (root.matrixWorldAutoUpdate && !this.moving.includes(root)) this.moving.push(root);
  }

  /** Draws the world once with nothing left out so shaders, textures and vertex buffers reach the graphics card before play. */
  async warmUp(eye: THREE.PerspectiveCamera, armsEye: THREE.PerspectiveCamera, versions: Iterable<void>, load: Loading) {
    const all: THREE.Object3D[] = [];
    for (const scene of [this.scene, this.air]) scene.traverse((node) => void all.push(node));
    const before = all.map(({ visible, frustumCulled }) => ({ visible, frustumCulled }));
    for (const node of all) Object.assign(node, { visible: true, frustumCulled: false });
    // One 1x1 pass uploads every buffer, texture and Metal PSO; skip the throwaway shadow map and mirrors since frame 1 renders them immediately after.
    this.warming = true;
    for (const _ of versions) {
      await load.step("warmup", 0);
      this.shaded = true;
      this.render(eye, armsEye, new THREE.Vector3(), 1);
      break;
    }
    this.warming = false;
    all.forEach((node, i) => Object.assign(node, before[i]));
    this.shaded = false;
    this.previous = null;
    this.settle();
  }

  /** Makes the light of the initial sky ahead of time; other weathers are built lazily when needed. */
  async prepare(load: Loading, first: WeatherName[] = ["clear"]) {
    const unique = [...new Set(first)];
    for (const [i, name] of unique.entries()) {
      await load.step("skies", i / unique.length);
      this.ensureEnvironment(name);
    }
  }

  private ensureEnvironment(name: WeatherName) {
    let env = this.environments.get(name);
    if (env) return env;
    const saved = {
      sky: this.uniforms.uSky.value,
      skyShape: (this.uniforms.uSkyShape.value as THREE.Vector2).clone(),
      skyColor: (this.uniforms.uSkyColor.value as THREE.Vector3).clone(),
      skyNext: this.uniforms.uSkyNext.value,
      skyShapeNext: (this.uniforms.uSkyShapeNext.value as THREE.Vector2).clone(),
      skyColorNext: (this.uniforms.uSkyColorNext.value as THREE.Vector3).clone(),
      blend: shared.uBlend.value,
      sun: shared.uSun.value.clone(),
      sunColor: shared.uSunColor.value.clone(),
      veil: (this.uniforms.uVeil.value as THREE.Vector4).clone(),
      veiled: this.uniforms.uVeiled.value,
    };
    const weather = between(WEATHERS[name], WEATHERS[name], 1);
    const raw = WEATHERS[name];
    shared.uBlend.value = 1;
    shared.uSun.value.copy(direction(weather.sun.around, weather.sun.up));
    shared.uSunColor.value.fromArray(weather.sun.color).multiplyScalar(weather.sun.power);
    this.uniforms.uVeil.value.set(...weather.veil.color, weather.veil.from);
    this.uniforms.uVeiled.value = weather.veil.much;
    this.uniforms.uSkyNext.value = texture(`sky-${raw.sky}`, false);
    this.uniforms.uSkyShapeNext.value.set(skyTurn(raw), raw.drama);
    this.uniforms.uSkyColorNext.value.fromArray(raw.skyColor).multiplyScalar(raw.skyPower);
    env = this.environment();
    this.environments.set(name, env);
    this.uniforms.uSky.value = saved.sky;
    this.uniforms.uSkyShape.value.copy(saved.skyShape);
    this.uniforms.uSkyColor.value.copy(saved.skyColor);
    this.uniforms.uSkyNext.value = saved.skyNext;
    this.uniforms.uSkyShapeNext.value.copy(saved.skyShapeNext);
    this.uniforms.uSkyColorNext.value.copy(saved.skyColorNext);
    shared.uBlend.value = saved.blend;
    shared.uSun.value.copy(saved.sun);
    shared.uSunColor.value.copy(saved.sunColor);
    this.uniforms.uVeil.value.copy(saved.veil);
    this.uniforms.uVeiled.value = saved.veiled;
    return env;
  }

  /** Shows the weather on its way from one to another, in the mood of the place around the eye. */
  setWeather(from: WeatherName, to: WeatherName, blend: number, mood?: Mood) {
    const u = this.uniforms;
    const weather = between(WEATHERS[from], WEATHERS[to], blend);
    const { sun } = weather;
    shared.uSun.value.copy(direction(sun.around, sun.up));
    shared.uSunColor.value.fromArray(sun.color).multiplyScalar(sun.power);
    this.sun.position.copy(shared.uSun.value);
    this.sun.color.setRGB(...sun.color);
    this.sun.intensity = sun.power;
    shared.uSteam.value = weather.steam;
    shared.uHaze.value = weather.haze * (mood?.haze ?? 1);
    shared.uOpen.value = weather.open;
    shared.uFill.value = weather.fill;
    shared.uAwake.value = weather.awake;
    shared.uWindows.value.fromArray(weather.windows);
    u.uVeil.value.set(...weather.veil.color, weather.veil.from);
    u.uVeiled.value = weather.veil.much;
    u.uDisc.value = weather.disc;
    u.uMist.value = weather.mist;
    shared.uWet.value = weather.wet;
    shared.uRain.value = weather.rain;
    shared.uSea.value = weather.sea;
    shared.uTide.value = weather.tide;
    shared.uLampPower.value = weather.lamps * (mood?.lamps ?? 1);
    this.exposure = weather.exposure * (mood?.exposure ?? 1);

    shared.uBlend.value = blend;
    const hang = (weather: Weather, picture: THREE.IUniform, shape: THREE.IUniform, color: THREE.IUniform) => {
      const { sky, drama, skyColor, skyPower } = weather;
      picture.value = texture(`sky-${sky}`, false);
      shape.value.set(skyTurn(weather), drama * (mood?.drama ?? 1));
      color.value.fromArray(skyColor).multiplyScalar(skyPower);
      if (mood) color.value.multiply(tint.fromArray(mood.sky));
    };
    hang(WEATHERS[from], u.uSky, u.uSkyShape, u.uSkyColor);
    hang(WEATHERS[to], u.uSkyNext, u.uSkyShapeNext, u.uSkyColorNext);
    u.uTint.value.lerpVectors(u.uSkyColor.value, u.uSkyColorNext.value, blend).multiplyScalar(1.5);
    u.uAirLight.value.copy(u.uTint.value).multiplyScalar(0.6);
    this.scene.environment = this.ensureEnvironment(from);
    this.scene.environmentIntensity = mood?.bounce ?? 1;
    shared.uNextLight.value = this.ensureEnvironment(to);
    shared.uLight.value = this.scene.environment;
  }

  /** Eyes start out used to the light, as after a cut. */
  settle() {
    this.adapted = -1;
    this.fresh = true;
  }

  /** The light of the sky as the materials read it. */
  private environment() {
    if (!this.skyDome) {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(10, 64, 32),
        new THREE.ShaderMaterial({
          glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: this.uniforms,
          vertexShader: "out vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
          // Ground below the horizon gives back a little of the light.
          fragmentShader: `precision highp float; in vec3 vDir; out vec4 c; ${SKY} void main() { vec3 d = normalize(vDir); vec3 up = sky(vec3(d.x, abs(d.y), d.z), 3.); c = vec4(mix(up * .22, up, smoothstep(-.12, .04, d.y)), 1.); }`,
        }),
      );
      this.skyDome = new THREE.Scene().add(dome);
    }
    this.pmrem ??= new THREE.PMREMGenerator(this.renderer);
    return this.pmrem.fromScene(this.skyDome, 0.01, 0.1, 100).texture;
  }

  resize(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.world.setSize(width, height);
    this.half.setSize(width >> 1, height >> 1);
    for (const target of [...this.targets, this.developed]) target.setSize(width, height);
    this.bloom.setSize(width, height);
    this.uniforms.uPixel.value.set(1 / width, 1 / height);
    this.previous = null;
  }

  /** The arms are drawn with the lens of `armsEye`, and everything else with that of `eye`. */
  /** How far from the eye a mesh begins. Its own place says little, since the city is merged into meshes that all lie at zero. */
  private away(mesh: THREE.Mesh) {
    let away = this.aways.get(mesh);
    if (away === undefined) {
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      const { center, radius } = sphere.copy((mesh instanceof THREE.InstancedMesh && mesh.boundingSphere) || mesh.geometry.boundingSphere!).applyMatrix4(mesh.matrixWorld);
      this.aways.set(mesh, (away = Math.max(0, center.distanceTo(this.uniforms.uEye.value) - radius)));
    }
    return away;
  }

  /** Keep the depth draws together, sharing the live geometry and transforms of the leaves. */
  private gatherFoliage(root: THREE.Object3D = this.scene) {
    const foliage: Foliage[] = [];
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || node.layers.mask !== 1) return;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      const material = Array.isArray(node.material) ? undefined : node.material.userData.depth as THREE.Material | undefined;
      if (material) {
        const depth = node instanceof THREE.InstancedMesh ? new THREE.InstancedMesh(node.geometry, material, 0) : new THREE.Mesh(node.geometry, material);
        depth.matrixWorld = node.matrixWorld;
        depth.renderOrder = node.renderOrder;
        this.foliageDepth.add(depth);
        foliage.push({ mesh: node, depth });
        node.layers.set(FOLIAGE_LAYER);
        node.renderOrder += 10;
      } else if (materials.some((m) => m.userData.late || m.transparent)) {
        node.layers.set(LATE_LAYER);
        node.renderOrder += 20;
      }
    });
    return foliage;
  }

  private drawFoliageDepth(eye: THREE.Camera, foliage: Foliage[]) {
    let leaves = false;
    for (const { mesh, depth } of foliage) {
      let shown: THREE.Object3D | null = mesh;
      while (shown?.visible) shown = shown.parent;
      depth.visible = shown === null;
      if (!depth.visible) continue;
      leaves = true;
      depth.frustumCulled = mesh.frustumCulled;
      if (mesh instanceof THREE.InstancedMesh && depth instanceof THREE.InstancedMesh) {
        depth.instanceMatrix = mesh.instanceMatrix;
        depth.boundingSphere = mesh.boundingSphere;
        depth.count = mesh.count;
      }
    }
    if (leaves) this.renderer.render(this.foliageDepth, eye);
  }

  render(eye: THREE.PerspectiveCamera, armsEye: THREE.PerspectiveCamera, velocity: THREE.Vector3, elapsed: number) {
    const { renderer, passes, scene, costs, uniforms: u } = this;
    eye.updateMatrixWorld();
    u.uEye.value.setFromMatrixPosition(eye.matrixWorld);
    this.aways.clear();
    u.uAhead.value.copy(eye.getWorldDirection(new THREE.Vector3()));
    u.uFlow.value.copy(velocity);
    // Eyes get used to the darker streets over a second or so.
    const deep = THREE.MathUtils.smoothstep(STEAM + 6 - u.uEye.value.y, 0, 26);
    this.adapted = this.adapted < 0 ? deep : this.adapted + (deep - this.adapted) * Math.min(1, elapsed * 1.6);
    // Inside a building or a tunnel no light from the sky lies in the air. The mist comes and goes as slowly as the eyes adapt.
    const indoors = enclosed(u.uEye.value);
    u.uIndoors.value += (indoors - u.uIndoors.value) * (this.fresh ? 1 : Math.min(1, elapsed * 1.6));
    this.fresh = false;
    u.toneMappingExposure.value = this.exposure * (1 + 0.45 * this.adapted * (1 - shared.uOpen.value));

    if (!this.warming && costs.pass("ahead")) this.ahead(renderer);
    renderer.setRenderTarget(this.world);
    renderer.setClearColor(0, 0);
    renderer.clear();
    // The shadow map takes a fifth of a frame. In every other frame the old one will do, since it holds where it was made.
    renderer.shadowMap.needsUpdate = this.shaded = !this.shaded;
    shared.uArmsLens.value.copy(armsEye.projectionMatrix);
    if (costs.pass("world")) {
      for (const root of this.moving) root.updateMatrixWorld(true);
      this.foliage ??= this.gatherFoliage();
      const { mask: worldMask } = eye.layers;
      if (!scene.overrideMaterial || this.splitPlain) this.drawFoliageDepth(eye, this.foliage);
      if (this.splitPlain) {
        renderer.render(scene, eye);
        renderer.shadowMap.needsUpdate = false;
        eye.layers.set(FOLIAGE_LAYER);
        renderer.render(scene, eye);
        eye.layers.set(LATE_LAYER);
        renderer.render(scene, eye);
      } else {
        eye.layers.enable(FOLIAGE_LAYER);
        eye.layers.enable(LATE_LAYER);
        renderer.render(scene, eye);
      }
      renderer.shadowMap.needsUpdate = false;
      eye.layers.mask = worldMask;
    }

    const viewProjection = eye.projectionMatrix.clone().multiply(eye.matrixWorldInverse);
    u.uRay.value.copy(viewProjection).invert();
    u.uView.value.copy(viewProjection);
    u.uPrevious.value.copy(this.previous ?? viewProjection);
    // The shutter stays open for the same time at any frame rate.
    u.uShutter.value = Math.min(1, 0.0085 / Math.max(elapsed, 0.001));
    this.previous = viewProjection;

    const [first, second] = this.targets;
    const { mask } = eye.layers;
    if (costs.pass("steam")) {
      this.draw(passes.steam, this.half);
      eye.layers.set(THICK_LAYER);
      renderer.render(this.air, eye);
      eye.layers.mask = mask;
      this.draw(passes.compose, first);
    }
    this.rain.setVisible(shared.uRain.value > 0);
    renderer.setRenderTarget(first);
    if (costs.pass("air")) renderer.render(this.air, eye);
    if (costs.pass("motion")) this.draw(passes.motion, second);
    renderer.setRenderTarget(second);
    eye.layers.set(RAIN_LAYER);
    if (costs.pass("rain")) renderer.render(this.air, eye);
    eye.layers.mask = mask;
    if (costs.pass("glow")) this.bloom.render(renderer, first, second, elapsed, false);
    if (costs.pass("develop")) {
      this.draw(passes.develop, this.developed);
      this.draw(passes.smooth, null);
    }
    costs.endFrame();
  }

  /** How far ahead of the eye things are in the last picture, for a grid of spots in it, row by row from the bottom. */
  depths(across: number, up: number) {
    const target = new THREE.WebGLRenderTarget(across, up, { type: THREE.FloatType, depthBuffer: false });
    const material = pass(`precision highp float; in vec2 vUv; out vec4 c;${VIEW}void main() { c = vec4(metres(vUv)); }`, this.uniforms);
    this.draw(material, target);
    const out = new Float32Array(across * up * 4);
    this.renderer.readRenderTargetPixels(target, 0, 0, across, up, out);
    target.dispose();
    material.dispose();
    return out.filter((_, k) => k % 4 === 0);
  }

  /** What a frame costs: in all, with hardly any pixels, with plain materials and pass by pass. Then what in it has the most triangles. `draw` draws the frame. */
  profile(draw: () => void) {
    const { width, height } = this.renderer.getSize(new THREE.Vector2());
    const { costs } = this;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    /** Waits until the graphics card has drawn everything, also what never reaches the screen when a pass is left out. */
    const finish = () => {
      this.renderer.readRenderTargetPixels(this.targets[1], 0, 0, 1, 1, new Uint16Array(4));
      this.renderer.setRenderTarget(null);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    };
    /** Milliseconds per frame. The card slows down when it waits, so frames are timed in a row. */
    const time = (without = "") => {
      costs.without = without;
      const row = (frames: number) => {
        const begin = performance.now();
        for (let i = 0; i < frames; i++) draw();
        finish();
        return (performance.now() - begin) / frames;
      };
      row(4);
      const best = Math.min(row(12), row(12));
      costs.without = "";
      return best;
    };
    const { on } = costs;
    costs.on = false;
    costs.take();
    const each = time();
    this.resize(Math.round(width / 20), Math.round(height / 20));
    const tiny = time();
    // Keep the same render lists and state changes, but submit at most one triangle per call.
    const { drawArrays, drawElements, drawArraysInstanced, drawElementsInstanced } = gl;
    const plainMaterial = new THREE.MeshStandardMaterial();
    plainMaterial.onBeforeCompile = (shader) => {
      shader.fragmentShader = `layout(location = 1) out highp vec4 outData;\n${shader.fragmentShader.replace("#include <dithering_fragment>", "outData = vec4(0., 0., 0., 1.);")}`;
    };
    let submission, shared, single;
    try {
      gl.drawArrays = (mode, first, n) => drawArrays.call(gl, mode, first, Math.min(n, 3));
      gl.drawElements = (mode, n, type, offset) => drawElements.call(gl, mode, Math.min(n, 3), type, offset);
      gl.drawArraysInstanced = (mode, first, n, instances) => drawArraysInstanced.call(gl, mode, first, Math.min(n, 3), Math.min(instances, 1));
      gl.drawElementsInstanced = (mode, n, type, offset, instances) => drawElementsInstanced.call(gl, mode, Math.min(n, 3), type, offset, Math.min(instances, 1));
      submission = time();
      this.scene.overrideMaterial = plainMaterial;
      this.splitPlain = true;
      shared = time();
      this.splitPlain = false;
      single = time();
    } finally {
      Object.assign(gl, { drawArrays, drawElements, drawArraysInstanced, drawElementsInstanced });
      this.splitPlain = false;
      this.scene.overrideMaterial = null;
    }
    this.scene.overrideMaterial = plainMaterial;
    this.resize(width, height);
    const plain = time();
    // With one material for everything, the whole world is in a single list.
    const heaviest = new Map<string, { draws: number; triangles: number }>();
    for (const { object, geometry } of this.renderer.renderLists.get(this.scene, 0).opaque) {
      const mesh = object as THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>;
      const all = (geometry!.index ?? geometry!.getAttribute("position")).count;
      const triangles = (Math.min(geometry!.drawRange.count, all) / 3) * (mesh.isInstancedMesh ? mesh.count : 1);
      const [{ name: surface, type }] = [mesh.material].flat();
      const name = mesh.name || `all ${surface || type}`;
      const sum = heaviest.get(name) ?? { draws: 0, triangles: 0 };
      heaviest.set(name, { draws: sum.draws + 1, triangles: sum.triangles + triangles });
    }
    this.scene.overrideMaterial = null;
    plainMaterial.dispose();
    for (let i = 0; i < 4; i++) draw();
    costs.on = true;
    for (let i = 0; i < 12; i++) draw();
    const passes = costs.take();
    costs.on = false;
    for (const cost of passes) cost.saves = each - time(cost.pass);
    costs.on = on;
    draw();
    return {
      card: gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) as string,
      size: [width, height],
      each,
      tiny,
      submission,
      shared,
      single,
      plain,
      passes,
      heaviest: [...heaviest].map(([name, sum]) => ({ name, ...sum })).sort((a, b) => b.triangles - a.triangles).slice(0, 20),
    };
  }

  private draw(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.flat);
  }
}
