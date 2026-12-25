// Draws a frame: the lit world, the air in it, motion blur, glow, and last the finish that decides how it is drawn.
import * as THREE from "three";
import { SunLight } from "three/addons/lights/SunLight.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { FXAAShader } from "three/addons/shaders/FXAAShader.js";
import { STEAM } from "../world/level";
import { AIR, LAMPS, direction } from "./air";
import { view } from "./drift";
import { shared, texture } from "./paint";
import { FINISHES, type Finish, type Style, WEATHERS, type Weather } from "./style";

const FULLSCREEN = /* glsl */ `out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FULLSCREEN, fragmentShader, uniforms, depthTest: false, depthWrite: false });

const SKY = /* glsl */ `
uniform sampler2D uSky; uniform float uTurn, uSkyPower, uDrama; uniform vec3 uSkyColor, uSun, uSunColor;
/** Light from the sky in a direction. Below the horizon it stays the color of the haze. */
vec3 sky(vec3 d, float blur) {
  vec2 at = vec2(fract(atan(d.x, -d.z) / 6.28318 + .5 + uTurn), 1. - clamp(asin(clamp(d.y, -1., 1.)) / 1.5708, .015, .995));
  vec3 s = textureLod(uSky, vec2(at.x, 1. - at.y), blur).rgb;
  s = s * s * 8.; float l = max(1e-3, dot(s, vec3(.33)));
  return s * pow(l, uDrama - 1.) * uSkyColor * uSkyPower;
}
/** The color distance fades to, brighter towards the sun but never white. */
vec3 hazeColor(vec3 d) {
  float towards = max(0., dot(d, uSun));
  vec3 c = sky(normalize(vec3(d.x, .10 + max(0., d.y), d.z)), 6.) * .9 + uSunColor * (pow(towards, 5.) * .03 + pow(towards, 40.) * .05);
  float l = dot(c, vec3(.33)) / .34;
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
  float jitter = grain(gl_FragCoord.xy);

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
  const float HALF = 10., BAND = 21.;
  float t0 = 0., t1 = min(dist, 700.);
  if (abs(dir.y) > 1e-4) {
    float a = (STEAM - BAND - uEye.y) / dir.y, b = (STEAM + BAND - uEye.y) / dir.y;
    t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b));
  } else if (abs(uEye.y - STEAM) > BAND) t1 = 0.;
  vec3 light = vec3(0.); float clear_ = 1.;
  if (t1 > t0) {
    vec3 haze = hazeColor(dir), above = sky(vec3(0., 1., 0.), 7.);
    float phase = .5 + .7 * pow(max(0., dot(dir, uSun)), 4.);
    const int STEPS = 20;
    float before = t0;
    for (int i = 0; i < STEPS; i++) {
      // Steps grow with distance.
      float f = (float(i) + 1.) / float(STEPS), next = t0 + (t1 - t0) * f * f, step_ = next - before;
      vec3 q = uEye + dir * (before + step_ * jitter); before = next;
      float body_ = bank(q.xz), height = (q.y - STEAM - swell(q.xz)) / HALF;
      float rough = noise(q * vec3(.11, .16, .11) + vec3(0., -uTime * .12, uTime * .05)) * .7 + noise(q * .37 + vec3(0., -uTime * .3, 0.)) * .3;
      float d = max(0., (1. - height * height) * body_ - (1. - rough) * 1.05) * 1.5 * uSteam * .13;
      if (d <= 0.) continue;
      float high = smoothstep(-1., 1., height);
      vec3 lit = uSunColor * phase * (.06 + .34 * high * high) * .5 + mix(haze * .55, above * .6, .4) * mix(skyOpen(q.y), 1., high) ;
      for (int k = 0; k < 5; k++) { vec3 to = uLamp[k].xyz - q; float r2 = dot(to, to), R = uLamp[k].w * 1.6; if (r2 < R * R) lit += uLampColor[k] * uLampPower * .9 * (1. - r2 / (R * R)) / (r2 * .1 + 1.5); }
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
uniform sampler2D uColor, uSteamed, uShade; uniform vec4 uLamp[${LAMPS}]; uniform vec3 uLampColor[${LAMPS}]; uniform float uLampPower, uWet;
${AIR}${SKY}${VIEW}
/** What a wet surface shows: the scene upside down, found by walking along the reflected ray. */
vec4 mirrored(vec3 p, vec3 r, float jitter) {
  float t = .5 + jitter * .6;
  for (int i = 0; i < 24; i++) {
    vec4 q = uView * vec4(p + r * t, 1.);
    vec2 uv = q.xy / q.w * .5 + .5;
    if (q.w < .1 || any(greaterThan(abs(uv - .5), vec2(.5)))) return vec4(0.);
    vec4 data = texture(uData, uv);
    if (data.w > .5 && data.w < 3.5) {
      float d = metres(uv);
      if (d < q.w && q.w - d < 1.2 + t * .2) { vec2 edge = smoothstep(vec2(.5), vec2(.36), abs(uv - .5)); return vec4(min(texture(uColor, uv).rgb, vec3(12.)), edge.x * edge.y); }
    }
    t *= 1.24;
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
  steam = mix(vec4(0., 0., 0., 1.), steam, min(1., mine * total / depth));
  if (held) { c = vec4(col, 1.); return; }

  float dist = open_ ? 2600. : mine / cosine;
  vec3 p = uEye + dir * dist;
  if (open_) col = sky(dir, 0.) + uSunColor * smoothstep(.99955, .9998, dot(dir, uSun)) * 14.;
  else {
    col *= shade;
    if (data.z > .03) {
      vec3 n = unoct(data.xy), r = reflect(dir, n); r.y = abs(r.y);
      vec4 m = mirrored(p, r, jitter);
      float fresnel = .04 + .96 * pow(1. - max(0., dot(-dir, n)), 5.);
      // The sky was already reflected, so what stands in its way takes its place.
      col = mix(col, m.rgb, m.a * data.z * clamp(fresnel * 1.6 + .05, 0., .85));
    }
    // Haze is thicker low down.
    float low = exp(-max(0., min(p.y, uEye.y) - STREET) / 60.);
    float far = 1. - exp(-pow(dist * uHaze * mix(.0011, .0024, low), 1.15));
    vec3 haze = hazeColor(dir) * mix(1., skyOpen(mix(p.y, uEye.y, .5)), .75);
    col = mix(col, haze, far);
  }
  // Light hangs around lamps, more so in wet air.
  vec3 halo = vec3(0.); float end = min(dist, 200.);
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 to = uLamp[i].xyz - uEye; float b = dot(to, dir), h = sqrt(max(dot(to, to) - b * b, .09));
    halo += uLampColor[i] * smoothstep(uLamp[i].w * .7, 0., h) * (atan((end - b) / h) - atan(-b / h)) / h;
  }
  col += halo * uLampPower * (.007 + .008 * uWet);
  col = col * steam.a + steam.rgb;
  c = vec4(col, 0.);
}`;

/** Rain and streaks of wind, drawn over the composed picture. */
const FALLING_VERTEX = /* glsl */ `
out vec2 vAt; out float vDeep, vShow; attribute vec4 seed; uniform float uTime, uRain, uRush; uniform vec3 uEye, uFlow;
void main() {
  // Every drop wraps around in a box that follows the eye.
  vec3 fall = vec3(1.6, -15., 2.2), box = vec3(26., 18., 26.);
  vec3 at = mod(seed.xyz * box + fall * uTime * (.8 + .4 * seed.w) - uEye, box) - box * .5 + uEye;
  vec3 along = normalize(fall - uFlow), toEye = normalize(uEye - at), side = normalize(cross(along, toEye));
  float near = distance(at, uEye), long_ = .16 + .012 * length(fall - uFlow);
  vShow = uRain * smoothstep(.7, 2.2, near) * smoothstep(13., 7., near);
  at += along * position.y * long_ + side * position.x * (.0022 + .0011 * near);
  vec4 v = viewMatrix * vec4(at, 1.); vDeep = -v.z; vAt = position.xy * 2.; gl_Position = projectionMatrix * v;
}`;
const FALLING_FRAGMENT = /* glsl */ `
precision highp float; in vec2 vAt; in float vDeep, vShow; out vec4 c; uniform highp sampler2D uDepth; uniform sampler2D uData; uniform vec2 uPixel; uniform vec3 uTint;
void main() {
  vec2 uv = gl_FragCoord.xy * uPixel;
  float z = texture(uDepth, uv).r * 2. - 1., d = 2. * .12 * 3000. / (3000.12 - z * 2999.88);
  if (d < vDeep || texture(uData, uv).w > 3.5) discard;
  float a = (1. - vAt.x * vAt.x) * (1. - vAt.y * vAt.y) * vShow * .3;
  c = vec4(uTint * a, a * .4);
}`;

/** Camera motion blur. Pim's arms and the line move with the camera, so they stay sharp and never smear into the world. */
const MOTION = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 c;
uniform sampler2D uColor; uniform mat4 uPrevious; uniform vec3 uCarried; uniform float uShutter;
${VIEW}
void main() {
  vec4 here = texture(uColor, vUv), data = texture(uData, vUv);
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
    sum += texture(uColor, uv).rgb; total += 1.;
  }
  c = vec4(total > 0. ? sum / total : here.rgb, 1.);
}`;

/** From light to paint: exposure, a film-like curve and the grade. */
const DEVELOP = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 c; uniform sampler2D uColor; uniform float uSaturation, uContrast;
#include <tonemapping_pars_fragment>
void main() {
  vec3 col = clamp(AgXToneMapping(min(texture(uColor, vUv).rgb, vec3(60.))), 0., 1.);
  col = mix(col * 12.92, 1.055 * pow(col, vec3(1. / 2.4)) - .055, step(.0031308, col));
  col = mix(vec3(dot(col, vec3(.2126, .7152, .0722))), col, uSaturation * 1.12);
  col = mix(col, smoothstep(0., 1., col), clamp((uContrast - 1.) * 3.2, 0., 1.));
  c = vec4(col, 1.);
}`;

/** The hand: brush marks that follow the shapes, and drawn lines. */
const DRAW = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 c;
uniform sampler2D uColor, uSteamed; uniform vec2 uBrush; uniform float uInk, uHaze;
${VIEW}
vec3 at(vec2 o) { return texture(uColor, vUv + o * uPixel).rgb; }
void main() {
  vec4 data = texture(uData, vUv); bool held = data.w > 3.5, open_ = data.w < .5;
  float dist = held ? .5 : open_ ? 1000. : metres(vUv), scale = 1. / (900. * uPixel.y);
  float size = mix(uBrush.x, uBrush.y, smoothstep(6., 120., dist)) * scale * (held ? .8 : 1.);
  vec3 col = at(vec2(0.));
  if (size > .1) {
    // Follow the direction in which the picture changes least.
    vec3 gx = at(vec2(2, 0)) - at(vec2(-2, 0)), gy = at(vec2(0, 2)) - at(vec2(0, -2));
    float e = dot(gx, gx), g = dot(gy, gy), f = dot(gx, gy);
    float angle = .5 * atan(2. * f, e - g) + 1.5708; vec2 u = vec2(cos(angle), sin(angle)), v = vec2(-u.y, u.x);
    float stretch = 1. + .9 * sqrt((e - g) * (e - g) + 4. * f * f) / (e + g + 1e-4);
    // Eight wedges: the calmest ones win.
    vec4 sum = vec4(0.);
    for (int k = 0; k < 8; k++) {
      float a = float(k) * .7854; vec2 w = vec2(cos(a), sin(a)); vec3 m = vec3(0.), s = vec3(0.); float n = 0.;
      for (int j = 0; j < 5; j++) {
        float r = j < 1 ? .0 : j < 3 ? .5 : 1., t = j < 1 ? 0. : j % 2 == 1 ? -.3 : .3;
        vec2 o = mat2(cos(t), sin(t), -sin(t), cos(t)) * w * r * size;
        vec3 q = at(u * o.x * stretch + v * o.y / stretch); float g_ = 1. - .4 * r; m += q * g_; s += q * q * g_; n += g_;
      }
      m /= n; s = abs(s / n - m * m);
      float calm = 1. / (1. + pow(2500. * (s.r + s.g + s.b), 2.5));
      sum += vec4(m * calm, calm);
    }
    col = sum.rgb / max(1e-5, sum.a);
  }
  if (uInk > 0. && !open_) {
    float w = (held ? 1.4 : mix(1.2, .7, smoothstep(8., 90., dist))) * scale, ink = 0.; vec3 n = unoct(data.xy);
    for (int i = 0; i < 4; i++) {
      vec2 o = i == 0 ? vec2(1, 0) : i == 1 ? vec2(-1, 0) : i == 2 ? vec2(0, 1) : vec2(0, -1);
      vec4 s = texture(uData, vUv + o * uPixel * w);
      if ((s.w > 3.5) != held) { ink = max(ink, held ? 1. : 0.); continue; }
      if (s.w < .5) { ink = max(ink, smoothstep(400., 60., dist)); continue; }
      if (!held) ink = max(ink, smoothstep(.06, .16, abs(metres(vUv + o * uPixel * w) - dist) / dist) * smoothstep(260., 40., dist));
      ink = max(ink, smoothstep(.35, .9, 1. - dot(n, unoct(s.xy))) * (held ? .5 : .8 * smoothstep(90., 10., dist)));
    }
    // Lines fade with the air in front of them.
    if (!held) ink *= pow(texture(uSteamed, vUv).a, 2.) * exp(-dist * uHaze * .008);
    col = mix(col, col * col * vec3(.30, .26, .30), ink * uInk);
  }
  vec2 off = vUv - .5;
  col *= 1. - dot(off, off) * .42;
  c = vec4(col + (grain(gl_FragCoord.xy + 7.) - .5) * .012, 1.);
}`;

const DROPS = 2600;

export class Painter {
  readonly renderer: THREE.WebGLRenderer;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private quadScene = new THREE.Scene().add(this.quad);
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private world: THREE.WebGLRenderTarget;
  private half: THREE.WebGLRenderTarget;
  private targets: THREE.WebGLRenderTarget[];
  /** The developed picture, before and after its edges are smoothed. */
  private developed: THREE.WebGLRenderTarget;
  private smoothed: THREE.WebGLRenderTarget;
  private sun = new SunLight(0xffffff, 1);
  private bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.12, 0.5, 1.6);
  private falling: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private passes: { steam: THREE.ShaderMaterial; compose: THREE.ShaderMaterial; motion: THREE.ShaderMaterial; develop: THREE.ShaderMaterial; smooth: THREE.ShaderMaterial; draw: THREE.ShaderMaterial };
  private uniforms: Record<string, THREE.IUniform>;
  private environments = new Map<string, THREE.Texture>();
  private weather!: Weather;
  private previous: THREE.Matrix4 | null = null;
  private adapted = -1;
  /** How far the nearest train moved since the last frame. */
  readonly carried = new THREE.Vector3();

  /** `air` holds what is see-through and drawn over the world. */
  constructor(canvas: HTMLCanvasElement, private scene: THREE.Scene, private air: THREE.Scene) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: true });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.autoClear = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    const target = (more = {}) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...more });
    this.world = target({ count: 2, depthBuffer: true, depthTexture: new THREE.DepthTexture(1, 1, THREE.FloatType) });
    this.world.textures[1].minFilter = this.world.textures[1].magFilter = THREE.NearestFilter;
    this.half = target({ count: 2 });
    this.targets = [target(), target()];
    this.developed = target({ type: THREE.UnsignedByteType });
    this.smoothed = target({ type: THREE.UnsignedByteType });

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.far = 420;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.normalBias = 0.12;
    this.sun.shadow.bias = -0.0002;
    this.sun.shadow.radius = 2.2;
    this.sun.layers.enableAll();
    scene.add(this.sun);

    const value = <T>(v: T) => ({ value: v });
    view.uDepth.value = this.world.depthTexture;
    view.uData.value = this.world.textures[1];
    const u: Record<string, THREE.IUniform> = {
      ...shared, ...view,
      uSky: value(null), uTurn: value(0), uSkyPower: value(1), uDrama: value(1), uSkyColor: value(new THREE.Vector3()),
      uRay: value(new THREE.Matrix4()), uView: value(new THREE.Matrix4()),
      uAhead: value(new THREE.Vector3()),
      uPrevious: value(new THREE.Matrix4()), uCarried: value(this.carried), uShutter: value(0.5),
      uSaturation: value(1), uContrast: value(1), toneMappingExposure: value(1), uBrush: value(new THREE.Vector2()), uInk: value(0),
      uFlow: value(new THREE.Vector3()), uTint: value(new THREE.Vector3()),
    };
    this.uniforms = u;
    for (const { sky } of Object.values(WEATHERS)) texture(`sky-${sky}`, false);
    const [first, second] = this.targets;
    this.passes = {
      steam: pass(STEAM_AND_SHADE, u),
      compose: pass(COMPOSE, { ...u, uColor: value(this.world.textures[0]), uSteamed: value(this.half.textures[0]), uShade: value(this.half.textures[1]) }),
      motion: pass(MOTION, { ...u, uColor: value(first.texture) }),
      develop: pass(DEVELOP, { ...u, uColor: value(second.texture) }),
      smooth: new THREE.ShaderMaterial({ ...FXAAShader, uniforms: { tDiffuse: value(this.developed.texture), resolution: u.uPixel }, depthTest: false, depthWrite: false, toneMapped: false }),
      draw: pass(DRAW, { ...u, uColor: value(this.smoothed.texture), uSteamed: value(this.half.textures[0]) }),
    };
    this.passes.develop.toneMapped = false;

    const drop = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1) as unknown as THREE.InstancedBufferGeometry);
    drop.instanceCount = DROPS;
    drop.setAttribute("seed", new THREE.InstancedBufferAttribute(Float32Array.from({ length: DROPS * 4 }, (_, i) => (Math.sin(i * 127.1 + 3.7) * 43758.5453) % 1).map(Math.abs), 4));
    this.falling = new THREE.Mesh(drop, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FALLING_VERTEX.replace("attribute vec4", "in vec4"), fragmentShader: FALLING_FRAGMENT, uniforms: u, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.falling.frustumCulled = false;
    air.add(this.falling);
  }

  /** Changes the look at once. The city, the light and the finish stay independent of each other. */
  setStyle(style: Style) {
    const weather: Weather = WEATHERS[style.weather];
    const finish: Finish = FINISHES[style.finish];
    const u = this.uniforms;
    this.weather = weather;
    const { sun } = weather;
    shared.uSun.value.copy(direction(sun.around, sun.up));
    shared.uSunColor.value.fromArray(sun.color).multiplyScalar(sun.power);
    this.sun.position.copy(shared.uSun.value);
    this.sun.color.setRGB(...sun.color);
    this.sun.intensity = sun.power;
    shared.uSteam.value = weather.steam;
    shared.uHaze.value = weather.haze;
    shared.uWet.value = weather.wet;
    shared.uRain.value = weather.rain;
    shared.uLampPower.value = weather.lamps;
    u.uSky.value = texture(`sky-${weather.sky}`, false);
    u.uTurn.value = weather.turn;
    u.uSkyPower.value = weather.skyPower;
    u.uDrama.value = weather.drama;
    u.uSkyColor.value.fromArray(weather.skyColor);
    u.uTint.value.fromArray(weather.skyColor).multiplyScalar(weather.skyPower * 1.5);
    u.uAirLight.value.fromArray(weather.skyColor).multiplyScalar(weather.skyPower * 0.9);
    u.uSaturation.value = finish.saturation;
    u.uContrast.value = finish.contrast;
    u.uBrush.value.fromArray(finish.brush);
    u.uInk.value = finish.ink;
    this.scene.environment = this.environment(style.weather);
    this.adapted = -1;
  }

  /** The light of a sky as the materials read it. */
  private environment(name: string) {
    const known = this.environments.get(name);
    if (known) return known;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(10, 64, 32),
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: this.uniforms,
        vertexShader: "out vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        // Ground below the horizon gives back a little of the light.
        fragmentShader: `precision highp float; in vec3 vDir; out vec4 c; ${SKY} void main() { vec3 d = normalize(vDir); vec3 up = sky(vec3(d.x, abs(d.y), d.z), 3.); c = vec4(mix(up * .22, up, smoothstep(-.12, .04, d.y)), 1.); }`,
      }),
    );
    const generator = new THREE.PMREMGenerator(this.renderer);
    const made = generator.fromScene(new THREE.Scene().add(dome), 0.01, 0.1, 100).texture;
    generator.dispose();
    this.environments.set(name, made);
    return made;
  }

  resize(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.world.setSize(width, height);
    this.half.setSize(width >> 1, height >> 1);
    for (const target of [...this.targets, this.developed, this.smoothed]) target.setSize(width, height);
    this.bloom.setSize(width, height);
    this.uniforms.uPixel.value.set(1 / width, 1 / height);
    this.previous = null;
  }

  /** The arms are drawn with the lens of `armsEye`, and everything else with that of `eye`. */
  render(eye: THREE.PerspectiveCamera, armsEye: THREE.PerspectiveCamera, velocity: THREE.Vector3, elapsed: number) {
    const { renderer, passes, scene, uniforms: u } = this;
    eye.updateMatrixWorld();
    u.uEye.value.setFromMatrixPosition(eye.matrixWorld);
    u.uAhead.value.copy(eye.getWorldDirection(new THREE.Vector3()));
    u.uFlow.value.copy(velocity);
    // Eyes get used to the darker streets over a second or so.
    const deep = THREE.MathUtils.smoothstep(STEAM + 6 - u.uEye.value.y, 0, 26);
    this.adapted = this.adapted < 0 ? deep : this.adapted + (deep - this.adapted) * Math.min(1, elapsed * 1.6);
    u.toneMappingExposure.value = this.weather.exposure * (1 + 0.45 * this.adapted);

    renderer.setRenderTarget(this.world);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.shadowMap.needsUpdate = true;
    shared.uArmsLens.value.copy(armsEye.projectionMatrix);
    renderer.render(scene, eye);

    const viewProjection = eye.projectionMatrix.clone().multiply(eye.matrixWorldInverse);
    u.uRay.value.copy(viewProjection).invert();
    u.uView.value.copy(viewProjection);
    u.uPrevious.value.copy(this.previous ?? viewProjection);
    // The shutter stays open for the same time at any frame rate.
    u.uShutter.value = Math.min(1, 0.0085 / Math.max(elapsed, 0.001));
    this.previous = viewProjection;

    const [first, second] = this.targets;
    this.draw(passes.steam, this.half);
    this.draw(passes.compose, first);
    this.falling.visible = this.weather.rain > 0;
    renderer.setRenderTarget(first);
    renderer.render(this.air, eye);
    this.draw(passes.motion, second);
    this.bloom.render(renderer, first, second, elapsed, false);
    this.draw(passes.develop, this.developed);
    this.draw(passes.smooth, this.smoothed);
    this.draw(passes.draw, null);
  }

  private draw(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.flat);
  }
}
