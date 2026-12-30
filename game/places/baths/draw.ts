// The water of the baths: the pool seen from any side, and the ripples of light it throws on the street.
import * as THREE from "three";
import { AIR } from "../../look/air";
import { view } from "../../look/drift";
import { POSED_HEAD, shared, texture } from "../../look/paint";
import { STREET } from "../../world/level";
import { GLASS, POOL, ROPES, WATER_TOP } from "./baths";
import type { Drawing } from "../place";

/** The water is drawn after everything that shows through it. The swimmers and the ropes come after the water, which shows them itself. */
const LAST = 30;
const AFTER_WATER = LAST + 1;
/** One tile of ripples is this wide in meters on the water. */
const TILE = 11;
/** The waves on the pool. Each fits a whole number of times in a tile, so that the ripples repeat without a seam. */
const WAVES = [[2, 1, 0.0115], [-1, 3, 0.0095], [4, -2, 0.0075], [3, 5, 0.006], [-6, 3, 0.0052], [7, 4, 0.0042], [-4, -8, 0.0038], [10, -5, 0.0028], [5, 11, 0.0024], [-13, 6, 0.0019], [9, 13, 0.0016], [17, -4, 0.0013]];
const waves = WAVES.map(([x, z, high], i) => {
  const [kx, kz] = [(x * 2 * Math.PI) / TILE, (z * 2 * Math.PI) / TILE];
  const speed = Math.sqrt(9.8 * Math.hypot(kx, kz)) * 0.32;
  const f = (v: number) => v.toFixed(5);
  return `a = dot(p, vec2(${f(kx)}, ${f(kz)})) + uTime * ${f(speed)} + ${f(i * 2.4)}; g += vec2(${f(kx * high)}, ${f(kz * high)}) * cos(a);`;
}).join("\n  ");
const SLOPE = /* glsl */ `
/** How steeply the surface of the water leans at a spot. */
vec2 slope(vec2 p) {
  vec2 g = vec2(0.); float a;
  ${waves}
  return g;
}`;

/** Sunlight bends where it enters the water. Where a patch of light is squeezed together, it is bright. */
function ripples() {
  const target = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8 });
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: shared.uTime },
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `out vec2 vFrom, vTo; uniform float uTime; ${SLOPE}
void main() { vFrom = position.xy * ${TILE.toFixed(1)}; vTo = vFrom - slope(vFrom) * 5.2; gl_Position = vec4(vTo / ${TILE.toFixed(1)} * 2. - 1., 0., 1.); }`,
    fragmentShader: `precision highp float; in vec2 vFrom, vTo; out vec4 c;
void main() { float before = length(cross(vec3(dFdx(vFrom), 0.), vec3(dFdy(vFrom), 0.))), after = length(cross(vec3(dFdx(vTo), 0.), vec3(dFdy(vTo), 0.))); c = vec4(vec3(min(before / max(after, 1e-7), 9.) * .55), 1.); }`,
  });
  // The grid reaches past the tile, since light from next door falls in over the edge.
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2, 150, 150).translate(0.5, 0.5, 0), material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene().add(mesh);
  const camera = new THREE.Camera();
  return {
    texture: target.texture,
    draw(renderer: THREE.WebGLRenderer) {
      renderer.setRenderTarget(target);
      renderer.setClearColor(0, 1);
      renderer.clear();
      renderer.render(scene, camera);
    },
  };
}

const [X0, X1, Z0, Z1] = POOL;
const f = (v: number) => v.toFixed(3);
const OCT = "vec2 oct(vec3 n) { n /= abs(n.x) + abs(n.y) + abs(n.z); return n.z >= 0. ? n.xy : (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); }";
/** What everything in the pool is drawn with, seen from outside: `vAt` is where a ray meets the glass or the surface. */
const POOL_HEAD = /* glsl */ `
precision highp float; precision highp int;
layout(location = 0) out vec4 c; layout(location = 1) out highp vec4 outData;
in vec3 vAt; uniform sampler2D uRipples; uniform vec3 uSun, uSunColor;
${AIR}${SLOPE}
const vec3 LOW = vec3(${f(X0)}, ${f(GLASS)}, ${f(Z0)}), HIGH = vec3(${f(X1)}, ${f(WATER_TOP)}, ${f(Z1)});
${OCT}
/** Daylight that has come down through the water, seen from below. */
vec3 daylight(vec2 at, float bright) { return mix(vec3(.003, .115, .125), vec3(.012, .27, .25), bright) * (.25 + 1.3 * noise(vec3(at * .23, uTime * .06))); }
/** Which way the water leans where a ray meets it: long waves with short ones on their backs. Far away the short ones would only flicker. */
vec3 leaning(vec3 face) {
  if (face.y < .5) return face;
  vec2 gap = min(vAt.xz - LOW.xz, HIGH.xz - vAt.xz);
  float rim = smoothstep(.8, .0, min(gap.x, gap.y));
  vec2 g = rim * slope(vAt.zx * 4. + uTime * .17) * 3. + slope(vAt.xz) * 2.2 + slope(vAt.zx * 1.9 + uTime * .12).yx * 1.7 / (1. + distance(vAt, cameraPosition) * .06);
  return normalize(vec3(-g.x, 1., -g.y));
}
/** Lays the water, the ropes and the glass over what a ray found after \`t\` meters in the pool. */
vec3 throughWater(vec3 col, vec3 dir, vec3 ray, float t, vec3 face, vec3 n) {
  bool top = face.y > .5, front = abs(face.y) < .5;
  col = mix(vec3(.010, .165, .17), col, exp(-t * .09));
  // The ropes between the lanes: blue floats on a line, bleached on top.
  // From above they are models that lie in the surface, and through the ends of the pool only the nearest shows.
  float close = 1e9;
  float rope = 0.;
  if (!top) for (int i = 0; i < ${ROPES.length}; i++) {
    float z = float[${ROPES.length}](${ROPES.map(f).join(", ")})[i], y = HIGH.y - .16;
    vec2 from = vec2(vAt.y - y, vAt.z - z), along = ray.yz; float l = dot(along, along);
    float near = -dot(from, along) / max(l, 1e-6); if (near < 0. || near > t + .5 || near > close || front && near > 4.5) continue;
    vec2 off = from + along * near; float x = vAt.x + ray.x * near;
    float part_ = fract(x / .46 + .13 * hash(vec3(floor(x / .46), z, 1.))), bead = smoothstep(.0, .05, part_) * smoothstep(.80, .75, part_), r = mix(.08, .21, bead), d = length(off);
    if (d > r) continue;
    close = near; float veil = exp(-near * (front ? .12 : .03)); float side = off.x / r, round_ = sqrt(max(0., 1. - d * d / (r * r)));
    vec3 blue = mix(vec3(.0, .022, .06), vec3(.0, .05, .16), bead);
    if (front) blue = mix(vec3(.01, .05, .10), vec3(.01, .11, .50), bead);
    blue *= .55 + .75 * round_; blue += vec3(.06, .26, .42) * smoothstep(.45, .85, side) * bead * .45;
    col = mix(col, blue, veil); rope = veil;
  }
  if (front) {
    // Daylight fills the water behind the glass. Above the waterline there is only air.
    float line = vAt.y - HIGH.y + .24 + .025 * sin(vAt.x * 2.1 + uTime * 1.1) + .015 * sin(vAt.x * 5.3 - uTime * 1.7);
    col = col * mix(1.35, 1.9, smoothstep(-1.4, 0., line));
    col = mix(col, vec3(.42, .56, .60), smoothstep(0., .02, line) * (1. - .8 * rope));
    col += vec3(.55, .75, .66) * smoothstep(.05, .0, abs(line));
  }
  if (!top) {
    // What lies on the glass catches the light: a bright net of ripples, and chalk along the seals.
    vec2 spot = abs(face.y) > .5 ? vAt.xz : vec2(vAt.x + vAt.z, vAt.y);
    vec2 warp = vec2(noise(vec3(spot * .7, 3.)), noise(vec3(spot * .7, 8.))) + .4 * vec2(noise(vec3(spot * 2.1, 3.)), noise(vec3(spot * 2.1, 8.)));
    float wide = texture(uRipples, (abs(face.y) > .5 ? spot : spot * vec2(1., .9)) / ${f(TILE)} * 1.3 + warp * .07, 1.7).r, fine = texture(uRipples, spot.yx / ${f(TILE)} * 2.2 + warp * .05, 1.7).r;
    float patch_ = .30 + 1.3 * smoothstep(.40, .75, noise(vec3(spot * .23 + 9., uTime * .05)));
    col += vec3(1., .96, .36) * (pow(wide, 1.9) * .10 + pow(fine, 1.9) * .05) * patch_ * (abs(face.y) > .5 ? .8 : .25) * exp(-distance(vAt, cameraPosition) * .02) * (1. - .65 * rope);
    float fresnel = pow(1. - max(0., dot(-dir, face)), 4.);
    col = mix(col, vec3(.05, .09, .10), fresnel * .5);
  } else {
    float fresnel = .02 + .98 * pow(1. - max(0., dot(-dir, n)), 5.);
    vec3 r = reflect(dir, n);
    // The waves mirror bright clouds on one side and deeper sky on the other.
    vec3 above = mix(vec3(.27, .40, .55), vec3(.72, .78, .82), smoothstep(-.10, .14, n.x + n.z * .6));
    col = mix(col * (1.1 + 1.2 * (n.x + n.z)), above, fresnel) + uSunColor * pow(max(0., dot(r, uSun)), 500.) * 3.;
  }
  if (!top) col *= 1. - .39 * smoothstep(.11, .01, abs(vAt.y - HIGH.y + .06));
  return col;
}`;
/** The pool is one block of water. Every ray is bent at the glass or the surface and followed to where it leaves. */
const WATER_FRAGMENT = /* glsl */ `${POOL_HEAD}
in vec3 vFace; uniform sampler2D uBehind; uniform mat4 uView; uniform vec2 uPixel; uniform vec3 uPoolGlass;
/** What stands outside the pool along a ray that leaves it, above the water or under the glass. The picture of it holds how far ahead everything is, so two steps find the spot that the ray meets. */
vec3 beyond(vec3 p, vec3 way) {
  vec3 ahead = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  float deep = dot(p - cameraPosition, ahead), pace = max(.1, dot(way, ahead));
  vec4 straight = textureLod(uBehind, gl_FragCoord.xy * uPixel, 0.), found = straight;
  for (int i = 0; i < 2; i++) {
    vec4 q = uView * vec4(p + way * max(0., found.a - deep) / pace, 1.);
    // Past its edges the picture is mirrored, since the last row would smear.
    found = textureLod(uBehind, 1. - abs(1. - abs(q.xy / q.w * .5 + .5)), 0.);
    // What stands in front of the water, such as an arch, can't be behind it.
    if (found.a < deep) return straight.rgb;
  }
  return found.rgb;
}
/** The bottom or a wall of the pool, as the surface throws it back down. */
vec3 basin(vec3 p, vec3 way) {
  vec3 ends = max((LOW - p) / way, (HIGH - p) / way); float t = min(ends.x, min(ends.y, ends.z));
  vec3 q = p + way * t; bool bottom = ends.y <= t + 1e-3;
  vec2 at = bottom ? q.xz : vec2(ends.x < ends.z ? q.z : q.x, q.y);
  float ripple = min(textureLod(uRipples, at / ${f(TILE)}, 1.5).r, 3.);
  vec3 col = bottom ? vec3(.008, .20, .20) * (.35 + .6 * ripple) : vec3(.015, .21, .21) * (.45 + .55 * ripple) * mix(.7, 1.35, (q.y - LOW.y) / (HIGH.y - LOW.y));
  return mix(vec3(.004, .07, .08), col, exp(-t * .12));
}
void main() {
  vec3 dir = normalize(vAt - cameraPosition), face = normalize(vFace), n = leaning(face);
  // The street lies so far under the surface that the full waves would tear it to pieces.
  vec3 ray = refract(dir, face.y > .5 ? normalize(mix(face, n, .35)) : n, 1. / 1.33);
  vec3 way = 1. / (ray + step(abs(ray), vec3(1e-5)) * 1e-5), ends = max((LOW - vAt) * way, (HIGH - vAt) * way);
  float t = min(ends.x, min(ends.y, ends.z));
  vec3 col; vec3 p = vAt + ray * t;
  if (ends.y <= t + 1e-3 && ray.y > 0.) {
    vec2 g = slope(p.xz) * 3.2 + slope(p.xz * 2.3 + 4.) * 1.2 / (1. + distance(p, cameraPosition) * .04); vec3 up = normalize(vec3(-g.x, 1., -g.y));
    vec3 out_ = refract(ray, -up, 1.33), down = reflect(ray, up);
    down.y = min(down.y, -.02);
    // Light that meets the surface too flat can't leave, and is thrown back down.
    float back = .02 + .98 * pow(1. - clamp(dot(out_, up), 0., 1.), 5.);
    vec3 glow = daylight(p.xz, .7);
    if (uPoolGlass.y > 0. && back < .99) {
      // Water takes the red first. What it scatters on the way lies over the view as a green veil.
      vec3 seen = beyond(p, out_) * exp(-t * vec3(.38, .075, .13)) * (1. + 1.1 * (g.x + g.y)) + glow * .5;
      glow = mix(glow, seen, uPoolGlass.y);
    }
    float sunny = pow(max(0., dot(normalize(out_ + vec3(1e-4)), normalize(uSun + vec3(0., .6, 0.)))), 5.);
    col = mix(glow + vec3(.50, .55, .30) * sunny * .2, basin(p, down), back);
  } else if (ray.y < 0. && ends.y <= t + 1e-3) {
    float ripple = texture(uRipples, p.xz / ${f(TILE)}).r;
    col = vec3(.008, .20, .20) * (.8 + .25 * min(ripple, 2.));
    if (face.y > .5 && uPoolGlass.y > 0.) {
      // The bottom is glass, with the street under it. A ray that meets it too flat is thrown back up.
      vec3 out_ = refract(ray, vec3(0., 1., 0.), 1.33);
      float back = .02 + .98 * pow(1. - clamp(-out_.y, 0., 1.), 5.);
      vec3 seen = back < .99 ? beyond(p, out_) * exp(-t * vec3(.30, .05, .08)) * 1.5 + col * .2 : col;
      col = mix(col, mix(seen, col, back), uPoolGlass.y);
    }
  } else {
    // The end walls are tiled, and ripples run over them.
    vec2 wall = vec2(ends.x < ends.z ? p.z : p.x, p.y);
    vec2 tile = abs(fract(wall / .3) - .5);
    float ripple = texture(uRipples, vec2(wall.x, wall.y * .8 + wall.x * .2) / ${f(TILE)}).r;
    col = vec3(.015, .21, .21) * (1. - .22 * step(.46, max(tile.x, tile.y))) * (.8 + .3 * min(ripple, 2.)) * mix(.7, 1.35, (p.y - LOW.y) / (HIGH.y - LOW.y));
  }
  c = vec4(throughWater(col, dir, ray, t, face, n), 1.); outData = vec4(oct(face.y > .5 ? n : face), face.y > .5 ? .5 : 0., 1.);
}`;

/** The water hides what is in it, since it is drawn as one solid block. So the part of a swimmer under the surface is drawn once more, just in front
 * of the glass or the surface that it is seen through, and moved to where the bent light shows it. */
const SWIMMER_VERTEX = /* glsl */ `
uniform float uTime;
${POSED_HEAD}${SLOPE}
const vec3 LOW = vec3(${f(X0)}, ${f(GLASS)}, ${f(Z0)}), HIGH = vec3(${f(X1)}, ${f(WATER_TOP)}, ${f(Z1)});
out vec3 vAt, vBody, vTurned; flat out vec3 vFace; out vec2 vSkin;
void main() {
  mat4 pose = posedMatrix();
  vBody = (instanceMatrix * pose * vec4(position, 1.)).xyz; vTurned = mat3(instanceMatrix) * mat3(pose) * normal; vSkin = vec2(uv.x, 1. - uv.y);
  // The side of the pool that the eye looks in through.
  vec3 p = clamp(vBody, LOW + .001, HIGH - .001), to = cameraPosition - p;
  vec3 way = (mix(LOW, HIGH, step(0., to)) - p) / (to + (step(0., to) * 2. - 1.) * 1e-5);
  vFace = (way.x < way.y && way.x < way.z ? vec3(1., 0., 0.) : way.y < way.z ? vec3(0., 1., 0.) : vec3(0., 0., 1.)) * sign(to);
  float deep = min(way.x, min(way.y, way.z)) * dot(to, vFace), off = max(1e-4, dot(to, vFace) - deep);
  vec3 aside = to - vFace * dot(to, vFace); float wide = max(1e-5, length(aside));
  // Light bends there. A few steps find the spot where it bends just enough to reach the eye.
  float x = wide * off / (off + deep);
  for (int i = 0; i < 5; i++) {
    float r = wide - x, a = inversesqrt(x * x + off * off), b = inversesqrt(r * r + deep * deep);
    x = clamp(x - (x * a - 1.33 * r * b) / (off * off * a * a * a + 1.33 * deep * deep * b * b * b), 0., wide);
  }
  vAt = p + vFace * deep + aside * (1. - x / wide);
  if (vFace.y > .5) vAt.xz += (slope(vAt.xz) * 2.2 + slope(vAt.zx * 1.9 + uTime * .12).yx * 1.7) * .25 * deep;
  // What is nearer stays in front.
  float near = .01 + .06 * exp(-.3 * distance(vAt, vBody));
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt + normalize(cameraPosition - vAt) * near, 1.);
}`;
const SWIMMER_FRAGMENT = /* glsl */ `${POOL_HEAD}
in vec3 vBody, vTurned; flat in vec3 vFace; in vec2 vSkin; uniform sampler2D uMap;
void main() {
  if (vBody.y > HIGH.y || any(greaterThan(abs(vAt - (LOW + HIGH) * .5), (HIGH - LOW) * .5 + .02))) discard;
  vec3 dir = normalize(vAt - cameraPosition), ray = vBody - vAt, n = normalize(vTurned); float t = length(ray);
  // Daylight falls on their backs in ripples. From below they are dark against it.
  float ripple = texture(uRipples, vBody.xz / ${f(TILE)}).r;
  vec3 col = texture(uMap, vSkin).rgb * (vec3(.05, .20, .20) * (.6 + .4 * n.y) + vec3(.34, .62, .52) * max(0., n.y) * (.5 + .5 * min(ripple, 3.)));
  c = vec4(throughWater(col, dir, ray / max(t, 1e-4), t, vFace, leaning(vFace)), 1.); outData = vec4(oct(vFace), vFace.y > .5 ? .5 : 0., 1.);
}`;
/** Paints the part of someone that is under water, posed by a table of bones. */
const underwater = (who: string, bones: THREE.DataTexture) => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, uniforms: { ...shared, uBones: { value: bones }, uMap: { value: texture(who, true) } }, vertexShader: SWIMMER_VERTEX, fragmentShader: SWIMMER_FRAGMENT,
});

/** One float with the bit of line beside it, as rings along x: where each lies, and how wide it is. */
const FLOAT = [[-0.23, 0.035], [-0.19, 0.035], [-0.185, 0.1], [-0.165, 0.135], [-0.13, 0.15], [0.13, 0.15], [0.165, 0.135], [0.185, 0.1], [0.19, 0.035], [0.23, 0.035]];
function floats() {
  const long = 0.46;
  const count = Math.floor((X1 - X0) / long);
  const shape = new THREE.LatheGeometry(FLOAT.map(([along, wide]) => new THREE.Vector2(wide, along)), 14).rotateZ(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(shape, new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...shared, ...view }, side: THREE.DoubleSide,
    vertexShader: `out vec3 vAt, vN; uniform float uTime;
void main() { vec4 p = instanceMatrix * vec4(position, 1.); p.y += .03 * sin(p.x * .8 + p.z * 1.7 + uTime * 1.2) + .015 * sin(p.x * 2.3 - uTime * 1.9); vAt = p.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `precision highp float; layout(location = 0) out vec4 c; layout(location = 1) out highp vec4 outData;
in vec3 vAt, vN; uniform vec3 uSun, uSunColor, uAirLight;
${OCT}
void main() {
  vec3 n = normalize(vN), to = normalize(cameraPosition - vAt);
  float shine = max(0., dot(n, normalize(to + uSun)));
  vec3 col = vec3(.012, .085, .36) * (uAirLight * (.5 + .45 * n.y) + uSunColor * .28 * max(0., dot(n, uSun)));
  col += uAirLight * (.012 + .22 * pow(1. - max(0., dot(n, to)), 4.)) + uSunColor * (.35 * pow(shine, 90.) + .02 * pow(shine, 12.));
  c = vec4(col, 1.); outData = vec4(oct(n), .4, 1.);
}`,
  }), count * ROPES.length);
  ROPES.forEach((z, i) => {
    for (let k = 0; k < count; k++) mesh.setMatrixAt(i * count + k, new THREE.Matrix4().makeTranslation(X0 + (k + 0.65) * long, WATER_TOP + 0.02, z));
  });
  mesh.computeBoundingSphere();
  mesh.renderOrder = AFTER_WATER;
  return mesh;
}

/** Mist from the sea fills the far end of the street, so that its houses fade the farther off they stand. */
const MIST = [Z0 - 38, 60, 26];
const MIST_FRAGMENT = /* glsl */ `
precision highp float; in vec3 vAt; in float vDeep; out vec4 c;
uniform highp sampler2D uDepth; uniform sampler2D uData; uniform vec2 uPixel; uniform vec3 uAirLight, uSunColor;
${AIR}
void main() {
  vec2 uv = gl_FragCoord.xy * uPixel;
  if (texture(uData, uv).w > 3.5) discard;
  float z = texture(uDepth, uv).r * 2. - 1., behind = 2. * .12 * 3000. / (3000.12 - z * 2999.88) - vDeep;
  if (behind < 0.) discard;
  float high = (vAt.y - STREET) / ${MIST[2].toFixed(1)}, wide = abs(vAt.x - ${(100).toFixed(1)}) / ${MIST[1].toFixed(1)};
  float a = (1. - exp(-behind / 80.)) * .62 * smoothstep(1., .25, high + .25 * (noise(vec3(vAt.xy * .12, uTime * .05)) - .5)) * smoothstep(1., .5, wide) * smoothstep(2., 22., vDeep);
  c = vec4((uAirLight * .8 + uSunColor * .07) * a, a);
}`;

export async function drawBaths(): Promise<Drawing> {
  const light = ripples();
  shared.uRipples.value = light.texture;
  shared.uPool.value.set(X0, Z0, X1, Z1);
  shared.uPoolGlass.value.set(GLASS, 1, 26);
  const water = new THREE.Mesh(
    new THREE.BoxGeometry(X1 - X0, WATER_TOP - GLASS, Z1 - Z0).translate((X0 + X1) / 2, (GLASS + WATER_TOP) / 2, (Z0 + Z1) / 2),
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { ...shared, uBehind: view.uBehind, uView: view.uView, uPixel: view.uPixel }, fragmentShader: WATER_FRAGMENT,
      vertexShader: "out vec3 vAt, vFace; void main() { vAt = position; vFace = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }",
    }),
  );
  water.castShadow = true;
  water.renderOrder = LAST;
  const [mistZ, mistWide, mistHigh] = MIST;
  const mist = new THREE.Mesh(
    new THREE.PlaneGeometry(mistWide * 2, mistHigh).translate(100, STREET + mistHigh / 2, mistZ),
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { ...shared, ...view }, fragmentShader: MIST_FRAGMENT, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: "out vec3 vAt; out float vDeep; void main() { vAt = position; vec4 v = viewMatrix * vec4(position, 1.); vDeep = -v.z; gl_Position = projectionMatrix * v; }",
    }),
  );
  const frustum = new THREE.Frustum();
  const proj = new THREE.Matrix4();
  const reach = new THREE.Box3(new THREE.Vector3(X0 - 26, STREET - 15, Z0 - 26), new THREE.Vector3(X1 + 26, Math.max(WATER_TOP, GLASS + 7), Z1 + 26));
  let seen = true;
  // `uView` is of this frame already, while `update` still has the camera of the last one.
  const pool = new THREE.Box3(new THREE.Vector3(X0, GLASS, Z0), new THREE.Vector3(X1, WATER_TOP, Z1));
  water.userData.seesBehind = () => shared.uPoolGlass.value.y > 0 && frustum.setFromProjectionMatrix(view.uView.value).intersectsBox(pool);
  return {
    world: new THREE.Group().add(water, floats()),
    air: mist,
    swimmers: { underwater, order: AFTER_WATER },
    update(_, eye, camera) {
      const away = Math.hypot(eye.x - (X0 + X1) / 2, eye.z - (Z0 + Z1) / 2);
      // The ripples cost time, so they fade out where they are hard to see: from far away, and from the railway above.
      const bright = THREE.MathUtils.clamp((85 - away) / 20, 0, 1) * THREE.MathUtils.clamp((4 - eye.y) / 8, 0, 1);
      shared.uPoolGlass.value.y = bright;
      seen = bright > 0 && (!camera || frustum.setFromProjectionMatrix(proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsBox(reach));
    },
    ahead(renderer) {
      if (seen) light.draw(renderer);
    },
  };
}
