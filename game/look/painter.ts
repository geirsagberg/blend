// Turns the scene into the finished picture: brushwork, drawn lines, the sea of steam, lamplight in the air and motion.
import * as THREE from "three";
import { LAMPS, LAMP_UNIFORMS, LIGHT, PULSE_UNIFORMS, SHAFTS, SHAFT_UNIFORMS, SUN } from "./light";
import { depthOnly, shared } from "./paint";

const FULLSCREEN = /* glsl */ `out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FULLSCREEN, fragmentShader, uniforms, depthTest: false, depthWrite: false });

const PICTURE = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 c;
uniform sampler2D uColor, uData; uniform vec2 uPixel; uniform mat4 uRay; uniform vec3 uEye; uniform float uTime, uDeep; uniform vec4 uPierce;
uniform highp sampler2D uShadow; uniform mat4 uShadowMatrix, uView; uniform float uShadowRange;
${LIGHT}${LAMP_UNIFORMS}${PULSE_UNIFORMS}${SHAFT_UNIFORMS}
vec3 unoct(vec2 e) { vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); }

/** Flattens colour into small brush marks (a Kuwahara filter). */
vec3 brushed(vec2 uv, vec4 here) {
  float best = 1e9; vec3 pick = here.rgb;
  for (int k = 0; k < 4; k++) {
    vec2 dir = vec2(k % 2 == 0 ? -1. : 1., k < 2 ? -1. : 1.);
    vec3 sum = vec3(0.), sq = vec3(0.);
    for (int x = 0; x < 3; x++) for (int y = 0; y < 3; y++) {
      vec4 s = texture(uColor, uv + dir * vec2(x, y) * uPixel);
      if (s.a == 0.) s = here; // open sky
      sum += s.rgb; sq += s.rgb * s.rgb;
    }
    sum /= 9.; sq = sq / 9. - sum * sum;
    float v = sq.r + sq.g + sq.b;
    if (v < best) { best = v; pick = sum; }
  }
  return pick;
}

/** What a wet surface shows: the scene upside down, found by walking along the reflected ray. */
vec4 mirrored(vec3 p, vec3 r, float jitter) {
  float t = .6 + jitter * .8;
  for (int i = 0; i < 22; i++) {
    vec4 q = uView * vec4(p + r * t, 1.);
    vec2 uv = q.xy / q.w * .5 + .5;
    if (q.w < .1 || any(greaterThan(abs(uv - .5), vec2(.5)))) return vec4(0.);
    float d = texture(uData, uv).w;
    if (d > 0. && d < q.w && q.w - d < 1.5 + t * .22) {
      vec2 edge = smoothstep(vec2(.5), vec2(.38), abs(uv - .5));
      return vec4(texture(uColor, uv).rgb, edge.x * edge.y);
    }
    t *= 1.26;
  }
  return vec4(0.);
}

/** The sea of steam between the two cities, from either side. \`depth\` is how far behind it the scene lies. */
vec4 sea(vec3 p, float dist, float depth, bool above) {
  float rough = noise(vec3(p.xz * .35, uTime * .35)) * 1.6;
  vec2 m = marble(p.xz + uTime * vec2(.8, 2.), uTime);
  float far = smoothstep(500., 60., dist);
  float pierce = smoothstep(uPierce.w + 2.5, uPierce.w - 2.5, distance(p.xz, uPierce.xy) + rough) * uPierce.z;
  float band = fract(floor(m.x) * .37);
  vec3 col;
  if (above) {
    // Pearl, with thin-film colour in the folds.
    vec2 fine = marble(p.xz * 2.7 + 90. + uTime * vec2(1.5, 3.), uTime * 1.6);
    col = mix(vec3(.99, .95, .91), spectrum(exp2(1.5 + band * 4.4)), .12 + .22 * far * step(.5, band));
    col = mix(col, vec3(1., .985, .96), step(.5, fract(floor(fine.x) * .5)) * .45 * far);
    col = mix(col, spectrum(exp2(1. + fract(m.x * .21) * 4.6)), m.y * far * .85);
    col = mix(col, spectrum(exp2(2. + fract(fine.x * .13) * 3.)), fine.y * smoothstep(120., 25., dist) * .45);
    // Towers, beams and Pim lay their coloured shadows on it.
    vec4 s = uShadowMatrix * vec4(p + vec3(0., rough * .5, 0.), 1.);
    vec3 at = s.xyz * .5 + .5;
    float gap = 0., cut = 0.;
    for (int i = 0; i < 4; i++) {
      float g = (at.z - texture(uShadow, at.xy + (vec2(i % 2, i / 2) - .5) / vec2(textureSize(uShadow, 0)) + (rough - .8) * .0005).r) * uShadowRange;
      gap = max(gap, g); cut += step(.3, g) * .25;
    }
    float inside = smoothstep(.5, .44, max(abs(at.x - .5), abs(at.y - .5)));
    col = mix(col, col * mix(banded(gap, rough * .6), vec3(1.), .12), cut * inside);
    col = mix(col, vec3(1., .96, .90), smoothstep(140., 620., dist));
  } else {
    col = mix(vec3(.24, .43, .50), vec3(.56, .72, .70), step(.55, band) * .5 + .2 * band);
    col = mix(col, mix(vec3(.95, .93, .82), vec3(1., .62, .46), band), m.y * (.25 + .6 * far));
    col = mix(col, night(vec3(0., .1, 0.)), smoothstep(30., 260., dist));
  }
  // Foam gathers where walls and trains come through.
  float shore = smoothstep(2.6 + rough, .0, depth);
  col = mix(col, above ? vec3(1.) : vec3(1., .80, .62), smoothstep(.35, .4, shore) * .75);
  // The torn edge of an opening glows with the light that pours through it.
  float torn = pierce * (1. - pierce) * 4.;
  col = mix(col, above ? vec3(1., .97, .86) : vec3(1., .84, .58), torn * .9);
  float cover = smoothstep(0., 1.4 + rough, depth) * (above ? .97 : .90);
  return vec4(col, cover * (1. - pierce));
}

void main() {
  vec4 here = texture(uColor, vUv), data = texture(uData, vUv);
  vec4 pr = uRay * vec4(vUv * 2. - 1., 1., 1.);
  vec3 dir = normalize(pr.xyz / pr.w - uEye);
  vec3 ahead = normalize((uRay * vec4(0., 0., 1., 1.)).xyz / (uRay * vec4(0., 0., 1., 1.)).w - uEye);
  bool open_ = data.w == 0., held = data.w < 0.;
  bool above = uEye.y > STEAM;
  float dist = open_ ? 4000. : abs(data.w) / max(.05, dot(dir, ahead));
  vec3 world = uEye + dir * dist;
  vec3 col;
  if (open_) col = above ? day(dir) : night(dir);
  else col = data.z == 2000. ? here.rgb : brushed(vUv, here);

  float wet = here.a - 1.;
  if (wet > .02 && !held) {
    vec3 ripple = vec3(noise(vec3(world.xz * 1.5, uTime * .5)) - .5, 0., noise(vec3(world.zx * 1.5, uTime * .5 + 9.)) - .5);
    vec3 r = reflect(dir, normalize(vec3(0., 1., 0.) + ripple * .07));
    vec4 m = mirrored(world, r, hash(vec3(gl_FragCoord.xy, 3.)));
    col = mix(col, m.rgb * 1.05, m.a * wet * (.42 + .5 * pow(1. - abs(dir.y), 2.)));
  }

  // Lines: ink above the steam, light below it.
  if (!open_ || above) {
    float press = .75 + .5 * noise(vec3(vUv * vec2(60., 34.), 1.));
    float w = (held ? 1.5 : mix(1.25, .8, smoothstep(8., 80., dist))) * press;
    float ink = 0.; float d0 = open_ ? 1e5 : abs(data.w); vec3 n0 = unoct(data.xy); bool soft = data.z < 0.;
    for (int i = 0; i < 4; i++) {
      vec2 o = i == 0 ? vec2(1, 0) : i == 1 ? vec2(-1, 0) : i == 2 ? vec2(0, 1) : vec2(0, -1);
      vec4 s = texture(uData, vUv + o * uPixel * w);
      if (s.z < 0.) { soft = true; continue; }
      bool sOpen = s.w == 0., sHeld = s.w < 0.;
      if (sHeld != held) { if (held) ink = max(ink, .9); continue; }
      float d = sOpen ? 1e5 : abs(s.w), nearest = min(d, d0);
      float grazing = held ? .03 : .05;
      ink = max(ink, smoothstep(grazing, grazing * 2.2, abs(d - d0) / nearest) * (held ? .9 : smoothstep(520., 50., nearest)));
      if (!open_ && !sOpen) {
        ink = max(ink, smoothstep(.35, .8, 1. - dot(n0, unoct(s.xy))) * (held ? .35 : .85 * smoothstep(130., 12., nearest)));
        ink = max(ink, step(.5, abs(s.z - data.z)) * (held ? .8 : .8 * smoothstep(120., 14., nearest)));
      }
    }
    if (soft) ink = 0.;
    float deep = held ? uDeep : open_ ? 0. : smoothstep(.6, -.6, world.y - STEAM);
    vec4 ring = held || open_ ? vec4(0.) : pulses(world);
    vec3 drawn = mix(vec3(.13, .10, .36), col * vec3(.42, .38, .62), .35);
    // Every line under the steam has the colour of its own trade.
    float trade = fract(floor(data.z / 8.) * .381966);
    vec3 lit = trade < .45 ? vec3(1., .56, .27) : trade < .75 ? vec3(.30, .86, .84) : vec3(1., .33, .47);
    float reach = held ? .5 : exp(-dist / 62.);
    vec3 glow = col + lit * (.12 + .95 * reach) + ring.rgb * 1.6;
    col = mix(col, mix(drawn, held ? drawn * .35 + lit * .12 : glow, deep), ink * (held ? 1. : mix(.9, .85, deep) * mix(1., .4, deep * smoothstep(60., 190., dist))));
    // A ring that passes leaves colour in the white city and light in the dark one.
    if (ring.a > .001) col = mix(mix(col, col * (ring.rgb / max(ring.a, .001)) * 1.15 + .05, min(1., ring.a) * .9), col + ring.rgb * .16, deep);
  }

  if (!held) {
    // The sea.
    float t = (STEAM - uEye.y) / dir.y;
    if (t > 0. && t < dist) {
      vec3 p = uEye + dir * t;
      vec4 s = sea(p, t, (dist - t) * abs(dir.y), above);
      vec4 ring = pulses(p);
      s.rgb = mix(s.rgb, ring.rgb / max(ring.a, .001), min(1., ring.a) * .5);
      col = mix(col, s.rgb, s.a);
    }
    // Glow around the lamps, summed along the ray.
    if (!above) {
      float end = min(dist, t > 0. ? t : 1e5);
      vec3 air = vec3(0.);
      for (int i = 0; i < ${LAMPS}; i++) {
        vec3 to = uLamp[i].xyz - uEye;
        float b = dot(to, dir), h = sqrt(max(dot(to, to) - b * b, .04));
        air += uGlow[i] * (atan((end - b) / h) - atan(-b / h)) / h * uLamp[i].w * .0042;
      }
      // Columns of sun, brightest where they come through.
      for (int i = 0; i < ${SHAFTS}; i++) {
        vec2 o = uEye.xz - uShaft[i].xy; float a = dot(dir.xz, dir.xz), b = dot(o, dir.xz), k = b * b - a * (dot(o, o) - uShaft[i].z * uShaft[i].z);
        if (k <= 0.) continue;
        float root = sqrt(k), t0 = clamp((-b - root) / a, 0., end), t1 = clamp((-b + root) / a, 0., end), y = uEye.y + dir.y * (t0 + t1) * .5;
        float grain = .75 + .4 * step(.5, noise(vec3((uEye + dir * t0).xz * .7, y * .05 + uTime * .2)));
        col += vec3(1., .84, .62) * (1. - exp(-(t1 - t0) * .045)) * uShaft[i].w * grain * mix(.16, .75, smoothstep(-26., 14., y));
      }
      col += air * (.85 + .3 * noise(vec3(gl_FragCoord.xy * .012, uTime * .4)));
    }
    // Passing through, everything goes white for a moment. An opening keeps the view clear.
    float clear_ = uPierce.z * smoothstep(uPierce.w + 2.5, uPierce.w - 2.5, distance(uEye.xz, uPierce.xy));
    float veil = exp(-abs(uEye.y - STEAM) / 1.5) * (1. - .8 * clear_);
    float curl = noise(vec3(dir.xz * 3. + uTime, dir.y * 5. + uTime * 3.));
    col = mix(col, mix(vec3(.96, .90, .90), vec3(1., .74, .66), smoothstep(.5, .53, curl) * .6), smoothstep(.12, .75, veil + (curl - .5) * .25) * smoothstep(.0, 5., dist));
  }
  c = vec4(col, held || data.z == 2000. ? 1. : 0.);
}`;

/** Camera motion blur, then the last grade. Pim's arms stay sharp and never smear into the world. */
const FINISH = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 c;
uniform sampler2D uColor, uData; uniform mat4 uRay, uPrevious; uniform vec3 uEye, uForward, uCarried; uniform float uShutter, uDeep; uniform vec2 uPixel;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/** Smooths stair-steps along strong edges. */
vec3 smoothed(vec2 uv) {
  vec3 m = texture(uColor, uv).rgb; const vec3 L = vec3(.3, .59, .11);
  float a = dot(texture(uColor, uv + vec2(-.5, -.5) * uPixel).rgb, L), b = dot(texture(uColor, uv + vec2(.5, -.5) * uPixel).rgb, L);
  float d = dot(texture(uColor, uv + vec2(-.5, .5) * uPixel).rgb, L), e = dot(texture(uColor, uv + vec2(.5, .5) * uPixel).rgb, L);
  vec2 g = vec2((d + e) - (a + b), (a + d) - (b + e));
  float range = max(max(a, b), max(d, e)) - min(min(a, b), min(d, e));
  if (range < .05) return m;
  g = clamp(g / (min(abs(g.x), abs(g.y)) + .03), -3., 3.) * uPixel;
  return (texture(uColor, uv + g * .17).rgb + texture(uColor, uv - g * .17).rgb + texture(uColor, uv + g * .45).rgb + texture(uColor, uv - g * .45).rgb) * .25;
}
void main() {
  vec4 data = texture(uData, vUv);
  vec4 here = texture(uColor, vUv);
  vec3 col;
  if (here.a > .5) col = smoothed(vUv);
  else {
    vec4 p = uRay * vec4(vUv * 2. - 1., 1., 1.);
    vec3 dir = normalize(p.xyz / p.w - uEye);
    float d = (data.w <= 0. ? 3000. : data.w) / max(.05, dot(dir, uForward));
    vec4 q = uPrevious * vec4(uEye + dir * d - (data.z > 9000. ? uCarried : vec3(0.)), 1.);
    vec2 v = (vUv - (q.xy / q.w * .5 + .5)) * uShutter;
    float len = length(v);
    v *= min(1., .045 / max(1e-6, len));
    if (len < uPixel.x * 1.2) col = smoothed(vUv);
    else {
      float start = hash(gl_FragCoord.xy); vec3 sum = vec3(0.); float total = 0.;
      for (int i = 0; i < 9; i++) {
        vec4 s = texture(uColor, vUv + v * ((float(i) + start) / 9. - .5));
        if (s.a > .5) continue;
        sum += s.rgb; total += 1.;
      }
      col = total > 0. ? sum / total : here.rgb;
    }
  }
  vec2 e = vUv - .5;
  col *= 1. - dot(e, e) * mix(.16, .75, uDeep);
  col = mix(col, smoothstep(vec3(-.02), vec3(1.02), col), .35);
  c = vec4(col + (hash(gl_FragCoord.xy + 7.) - .5) / 255., 1.);
}`;

const SHADOW_SIZE = 4096;
const SHADOW_SPAN = 85;
const SHADOW_RANGE = 420;

export class Painter {
  readonly renderer: THREE.WebGLRenderer;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private quadScene = new THREE.Scene().add(this.quad);
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private surfaces: THREE.WebGLRenderTarget;
  private drawn: THREE.WebGLRenderTarget;
  private shadow: THREE.WebGLRenderTarget;
  private light = new THREE.OrthographicCamera(-SHADOW_SPAN, SHADOW_SPAN, SHADOW_SPAN, -SHADOW_SPAN, 1, 1 + SHADOW_RANGE);
  /** The world's lens, held still at Pim's eyes. */
  private bodyEye = new THREE.PerspectiveCamera();
  private depthOnly = depthOnly();
  private picture: THREE.ShaderMaterial;
  private finish: THREE.ShaderMaterial;
  private previous: THREE.Matrix4 | null = null;
  /** A hole in the steam that closes behind whoever went through: x, z, strength and radius. */
  readonly pierce = new THREE.Vector4();
  /** How far the nearest train moved since the last frame. */
  readonly carried = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: true });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.surfaces = new THREE.WebGLRenderTarget(1, 1, { count: 2, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.surfaces.textures[1].type = THREE.FloatType;
    this.drawn = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.shadow = new THREE.WebGLRenderTarget(SHADOW_SIZE, SHADOW_SIZE, { depthTexture: new THREE.DepthTexture(SHADOW_SIZE, SHADOW_SIZE, THREE.FloatType) });
    shared.uShadowRange.value = SHADOW_RANGE;
    const { uEye, uTime, uDeep, uLamp, uGlow, uPulse, uRing, uShaft, uShadow, uShadowMatrix, uShadowRange } = shared;
    const uPixel = { value: new THREE.Vector2() };
    const uRay = { value: new THREE.Matrix4() };
    const uData = { value: this.surfaces.textures[1] };
    this.picture = pass(PICTURE, { uColor: { value: this.surfaces.textures[0] }, uData, uPixel, uRay, uEye, uTime, uDeep, uLamp, uGlow, uPulse, uRing, uShaft, uShadow, uShadowMatrix, uShadowRange, uView: { value: new THREE.Matrix4() }, uPierce: { value: this.pierce } });
    this.finish = pass(FINISH, { uColor: { value: this.drawn.texture }, uData, uPixel, uRay, uEye, uDeep, uPrevious: { value: new THREE.Matrix4() }, uForward: { value: new THREE.Vector3() }, uCarried: { value: this.carried }, uShutter: { value: 0.5 } });
  }

  resize(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.surfaces.setSize(width, height);
    this.drawn.setSize(width, height);
    this.picture.uniforms.uPixel.value.set(1 / width, 1 / height);
    this.previous = null;
  }

  /** `body` is seen through the world's lens and `arms` through their own; both draw over the world. */
  render(world: THREE.Scene, eye: THREE.PerspectiveCamera, body: THREE.Scene, arms: THREE.Scene, armsEye: THREE.PerspectiveCamera, elapsed: number) {
    const { renderer } = this;
    eye.updateMatrixWorld();
    shared.uEye.value.setFromMatrixPosition(eye.matrixWorld);
    shared.uToWorld.value.setFromMatrix4(eye.matrixWorld);
    const forward = eye.getWorldDirection(new THREE.Vector3());
    if (shared.uDeep.value < 1) this.renderShadow(world, shared.uEye.value, forward);

    renderer.setRenderTarget(this.surfaces);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.render(world, eye);
    renderer.clearDepth();
    this.bodyEye.projectionMatrix.copy(eye.projectionMatrix);
    this.bodyEye.projectionMatrixInverse.copy(eye.projectionMatrixInverse);
    renderer.render(body, this.bodyEye);
    renderer.clearDepth();
    renderer.render(arms, armsEye);

    const viewProjection = eye.projectionMatrix.clone().multiply(eye.matrixWorldInverse);
    this.picture.uniforms.uRay.value.copy(viewProjection).invert();
    this.picture.uniforms.uView.value.copy(viewProjection);
    this.finish.uniforms.uPrevious.value.copy(this.previous ?? viewProjection);
    this.finish.uniforms.uForward.value.copy(forward);
    // The shutter stays open for the same time at any frame rate.
    this.finish.uniforms.uShutter.value = Math.min(1, 0.0085 / Math.max(elapsed, 0.001));
    this.previous = viewProjection;
    this.draw(this.picture, this.drawn);
    this.draw(this.finish, null);
  }

  private draw(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.flat);
  }

  private renderShadow(world: THREE.Scene, eye: THREE.Vector3, forward: THREE.Vector3) {
    const { light, renderer } = this;
    const center = eye.clone().addScaledVector(new THREE.Vector3(forward.x, 0, forward.z).normalize(), 50);
    light.position.copy(SUN).multiplyScalar(210);
    light.lookAt(0, 0, 0);
    light.updateMatrixWorld();
    // Snap to whole texels so shadow edges hold still while the camera moves.
    const texel = (SHADOW_SPAN * 2) / SHADOW_SIZE;
    const local = center.applyMatrix4(light.matrixWorldInverse);
    local.set(Math.round(local.x / texel) * texel, Math.round(local.y / texel) * texel, local.z + 210);
    light.position.copy(local.applyMatrix4(light.matrixWorld));
    light.updateMatrixWorld();
    shared.uShadowMatrix.value.copy(light.projectionMatrix).multiply(light.matrixWorldInverse);
    shared.uShadow.value = null;
    world.overrideMaterial = this.depthOnly;
    renderer.setRenderTarget(this.shadow);
    renderer.clear();
    renderer.render(world, light);
    world.overrideMaterial = null;
    shared.uShadow.value = this.shadow.depthTexture;
  }
}
