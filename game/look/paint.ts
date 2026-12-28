// Turns the table of surfaces into materials. They are three's standard material with textures laid on from three sides,
// weathering, and the light of the steam city.
import * as THREE from "three";
import { AIR, LAMPS, noiseGrid } from "./air";
import { WEAR } from "./wear";
import { DRIFT } from "./meadow";
import { FLOORS, ROOFS } from "./roofs";
import { SEA } from "./sea";
import { HOUSE_HEAD, HOUSE_VERTEX, HOUSE_WALL, FELT, LEADS, ROOFLIGHT, SLATES } from "./houses";
import { SURFACES } from "./surfaces";
import { MOUTHS, WATER } from "../world/level";

const POSED_HEAD = /* glsl */ `
in vec4 aPose; in vec4 skinIndex; in vec4 skinWeight;
uniform sampler2D uBones;
mat4 posedBone(int bone, int row) {
  vec4 r0 = texelFetch(uBones, ivec2(bone * 3, row), 0);
  vec4 r1 = texelFetch(uBones, ivec2(bone * 3 + 1, row), 0);
  vec4 r2 = texelFetch(uBones, ivec2(bone * 3 + 2, row), 0);
  return mat4(r0.x, r1.x, r2.x, 0., r0.y, r1.y, r2.y, 0., r0.z, r1.z, r2.z, 0., r0.w, r1.w, r2.w, 1.);
}
mat4 posedMatrix() {
  float span = max(1., aPose.y), f = mod(uTime * aPose.z + aPose.w, span);
  int r0 = int(aPose.x) + int(floor(f)), r1 = int(aPose.x) + int(mod(floor(f) + 1., span));
  ivec4 idx = ivec4(skinIndex + .5);
  mat4 m0 = posedBone(idx.x, r0) * skinWeight.x + posedBone(idx.y, r0) * skinWeight.y + posedBone(idx.z, r0) * skinWeight.z + posedBone(idx.w, r0) * skinWeight.w;
  mat4 m1 = posedBone(idx.x, r1) * skinWeight.x + posedBone(idx.y, r1) * skinWeight.y + posedBone(idx.z, r1) * skinWeight.z + posedBone(idx.w, r1) * skinWeight.w;
  return m0 * (1. - fract(f)) + m1 * fract(f);
}
`;

const VERTEX_HEAD = /* glsl */ `
invariant gl_Position;
#if KIND == 30
${SEA}
#endif
out vec3 vWorld;
#ifdef OWN_SPACE
out vec3 vSpot; out vec3 vSpotNormal;
#endif
#ifdef USE_UV_
out vec2 vCloth;
#endif
#if defined(MERGED) || defined(USE_INSTANCING)
flat out float vOne;
#endif
#ifdef WARM
in float aWarm; out float vWarm;
#endif
#if KIND == 19
out vec3 vCrown;
#endif
uniform float uTime, uLayer; uniform mat4 uArmsLens;
#ifdef MERGED // many copies in one mesh, each with the number that an instance would have worked out
in float aOne;
#endif
#ifdef POSED // an instanced crowd that shares one table of bone matrices
${POSED_HEAD}
#endif
#if KIND == 25
${HOUSE_VERTEX.head}
#endif
`;
const VERTEX_NORMAL = /* glsl */ `
#ifdef POSED
  mat4 pose_ = posedMatrix();
  objectNormal = normalize(mat3(pose_) * objectNormal);
#endif
`;
const VERTEX_MOVE = /* glsl */ `
#ifdef COVER
  transformed *= 1. - smoothstep(COVER * .6, COVER, distance(cameraPosition, instanceMatrix[3].xyz));
#endif
#ifdef POSED
  transformed = (pose_ * vec4(transformed, 1.)).xyz;
#endif
#if KIND == 30
  vec2 spot30 = (modelMatrix * vec4(transformed, 1.)).xz;
  transformed.y = STILL + seaAt(spot30, uTime, runs(fromShaft(spot30), chart(spot30).r));
#endif
#ifdef FLAPS // washing on a line: free at the bottom, pinned at the top
  // The wind leans on it, and waves run down through the cloth towards the hem.
  float free = 1. - uv.y;
  transformed.z += free * free * (.22 + .16 * sin(uTime * 1.1 + position.x * .5)) + free * (sin(uTime * 3.4 + position.x * 1.3 - free * 3.) + .5 * sin(uTime * 6.3 + position.x * 2.9 - free * 5.)) * .11;
  transformed.y += free * free * .05 * sin(uTime * 3.4 + position.x * 1.3);
#endif
`;
const VERTEX_TAIL = /* glsl */ `
vec4 spot_ = vec4(transformed, 1.); vec3 turned_ = objectNormal;
#if defined(MERGED) || defined(USE_INSTANCING)
  vOne = 0.;
#endif
#ifdef MERGED
  vOne = aOne;
#endif
#ifdef USE_INSTANCING
  spot_ = instanceMatrix * spot_; turned_ = mat3(instanceMatrix) * turned_;
  vOne = fract(dot(instanceMatrix[3].xyz, vec3(.317, .731, .173)));
#endif
vWorld = (modelMatrix * spot_).xyz;
#if KIND == 19 // from the middle of the crown, turned with the tree
  vCrown = position - vec3(0., 1.72, 0.);
  #ifdef USE_INSTANCING
    vCrown = mat3(instanceMatrix) * vCrown;
  #endif
#endif
#ifdef OWN_SPACE // things that move carry their texture with them
  vSpot = position; vSpotNormal = normal;
#endif
#ifdef USE_UV_
  vCloth = uv;
#endif
#ifdef WARM
  vWarm = aWarm;
#endif
#if KIND == 25
  ${HOUSE_VERTEX.tail}
#endif
#ifdef HELD // Pim's own body is always in front of the world
  // The arms have a narrower lens of their own, and are drawn in front of the body.
  if (uLayer < .5) gl_Position = uArmsLens * mvPosition;
  gl_Position.z = mix(-gl_Position.w, gl_Position.z, .01) + uLayer * .02 * gl_Position.w;
#endif
`;

const FRAGMENT_HEAD = /* glsl */ `
#ifdef COVER // grass takes the light of the ground it stands on, from both sides
  #undef DOUBLE_SIDED
  #define FRONT_ true
#else
  #define FRONT_ gl_FrontFacing
#endif
layout(location = 1) out highp vec4 outData; // normal in the world (octahedral), how wet, and what it is: 1 world, 2 train, 3 the line, 4 Pim
in vec3 vWorld;
#ifdef OWN_SPACE
in vec3 vSpot; in vec3 vSpotNormal;
#else
#define vSpot vWorld
#endif
#ifdef USE_UV_
in vec2 vCloth;
#endif
#if defined(MERGED) || defined(USE_INSTANCING)
flat in float vOne;
#else
const float vOne = 0.;
#endif
#ifdef WARM
in float vWarm;
#endif
#if KIND == 19
in vec3 vCrown;
#endif
uniform sampler2D uMap, uRelief, uRustMap, uCityLight, uWear;
/** A roof of the lower city, in felt or lead. */
const bool ROOFED = KIND == 38 || KIND == 41;
/** Whether the map of wear covers a spot. */
bool charted(vec3 p) { return all(lessThan(abs((p.xz - vec2(${WEAR.x}.0, ${WEAR.z}.0)) / vec2(${WEAR.wide}.0, ${WEAR.deep}.0) - .5), vec2(.5))) && (ROOFED || p.y < -19. || p.y > ${WEAR.upper}.0); }
vec4 wearAt(vec3 p, vec2 dx, vec2 dz) {
  vec2 span = vec2(${WEAR.wide}.0, ${WEAR.deep}.0);
  vec2 uv = (p.xz - vec2(${WEAR.x}.0, ${WEAR.z}.0)) / span;
  if (!charted(p)) return vec4(0.);
  // The roofs of the lower city lie in the half of its streets, whatever their height, since no street runs under them.
  uv.x = (uv.x + (ROOFED ? 0. : step(${WEAR.upper}.0, p.y))) * .5;
  span.x *= 2.;
  return textureGrad(uWear, uv, dx / span, dz / span);
}
uniform float uTile, uBump, uRust, uStain, uGlow, uWet, uRain, uLampPower, uLure, uFill; uniform vec3 uWindows; uniform float uAwake; uniform vec2 uCatch; uniform vec3 uSun;
uniform vec4 uLamp[${LAMPS}]; uniform vec3 uLampColor[${LAMPS}]; uniform vec4 uLampBounds;
uniform float uSoaked;
#ifdef USE_UV_
/** Bends a normal by a relief that is laid out along the model's own at. */
vec3 skinned(vec3 n, vec2 at, vec2 bend) {
  vec3 a = dFdx(vSpot), b = dFdy(vSpot); vec2 c = dFdx(at), d = dFdy(at);
  vec3 e = cross(b, n), f = cross(n, a), t = e * c.x + f * d.x, s = e * c.y + f * d.y;
  float g = inversesqrt(max(1e-20, max(dot(t, t), dot(s, s))));
  return normalize(n * sqrt(max(.05, 1. - dot(bend, bend))) + (t * bend.x + s * bend.y) * g * sign(dot(cross(a, b), n)));
}
#endif
#if KIND == 30
${SEA}
#endif
uniform sampler2D uRipples; uniform vec4 uPool; uniform vec3 uPoolGlass; uniform vec4 uHall, uHallOut;
// How many meters into the hall of the station a spot lies.
float insideHall(vec3 spot) {
  vec3 q = spot - uHall.xyz; float deep = -dot(q.xz, uHallOut.xy);
  return deep < uHallOut.w && q.y < uHall.w && abs(dot(q.xz, vec2(-uHallOut.y, uHallOut.x))) < uHallOut.z ? max(0., deep) : 0.;
}
${AIR}${ROOFS}${FLOORS}${DRIFT}
vec2 oct(vec3 n) { n /= abs(n.x) + abs(n.y) + abs(n.z); return n.z >= 0. ? n.xy : (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); }
vec3 sides(vec3 n) { vec3 w = pow(abs(n), vec3(6.)); return w / (w.x + w.y + w.z); }
vec3 threeSides(sampler2D t, vec3 p, vec3 w) {
  vec3 sum = vec3(0.);
  if (w.x > .01) sum += texture(t, p.zy).rgb * w.x;
  if (w.y > .01) sum += texture(t, p.xz).rgb * w.y;
  if (w.z > .01) sum += texture(t, p.xy).rgb * w.z;
  return sum;
}

/** How high the sea stands at a spot, from 0 to 1. Every wave drags the next ones along, which sharpens the crests. */
float waves(vec2 p, float fine) {
  float turn, rate = .36, speed = 1., weight = 1., sum = 0., total = 0.;
  p += (vec2(noise(vec3(p * .12, 2.)), noise(vec3(p * .12, 9.))) - .5) * 4.; // no wave runs straight for long
  for (int i = 0; i < 15; i++) {
    turn = 2.25 + (.25 + .15 * float(i)) * sin(float(i) * 2.4);
    vec2 way = vec2(sin(turn), cos(turn)); float x = dot(way, p) * rate + uTime * speed, crest = exp(sin(x) - 1.);
    p -= way * crest * cos(x) * weight * .9 / rate * .35;
    sum += crest * weight; total += weight;
    weight *= mix(.62, .84, fine); rate *= 1.29; speed *= 1.09;
  }
  return sum / total;
}

/** How far the view slides along a wall, and up it, for each meter behind it. \`along\` measures the wall sideways. */
vec2 slantOn(float along, vec3 wall) {
  vec3 side = normalize(cross(vec3(0., 1., 0.), wall + vec3(.0001, 0., 0.))), view = normalize(cameraPosition - vWorld);
  float way = dFdx(along) * dot(side, dFdx(vWorld)) + dFdy(along) * dot(side, dFdy(vWorld)) < 0. ? -1. : 1.;
  return vec2(dot(view, side) * way, view.y) / max(.35, abs(dot(view, wall)));
}

/** A lit room behind a window, seen at the right depth. Some have a curtain, some have someone in them. */
vec3 room(vec2 at, vec2 slant, float h) {
  vec2 deep = at - slant * .5;
  vec3 lamp = mix(vec3(1., .42, .11), vec3(1., .62, .30), fract(h * 7.3));
  float light = .35 + .85 * smoothstep(1.3, .1, length(deep - vec2(fract(h * 31.) - .5, .55)));
  float shelf = step(fract(deep.y * 1.7 + h), .06) * step(.4, fract(h * 13.));
  vec2 who = deep - vec2((fract(h * 17.) - .5) * .8, -.35);
  float person = min(length(who * vec2(1., .85)) - .17, max(abs(who.x) - .27 + max(0., who.y + .42) * .5, who.y + .16));
  float there = step(.55, fract(h * 23.)) * smoothstep(.02, -.02, person);
  float curtain = smoothstep(.02, .0, abs(abs(at.x) - .62) - .16 * fract(h * 41.)) * (.7 + .3 * sin(at.x * 60.));
  return lamp * light * (1. - .6 * shelf) * (1. - .88 * there) * (1. - .45 * curtain);
}

/** The light that a pool with a glass floor throws on what lies below it: soft daylight, and a few patches of ripples that wander. */
vec3 throughPool(vec3 p, vec3 n, float wet) {
  float under = uPoolGlass.x - p.y;
  vec2 out_ = max(max(uPool.xy - p.xz, p.xz - uPool.zw), 0.);
  float beside = max(out_.x, out_.y);
  if (uPoolGlass.y <= 0. || beside > uPoolGlass.z || under < -7.) return vec3(0.);
  // Light leaves the water in every direction. What reaches a wall comes in at a slant, so the ripples lie across it as streaks and keep their shape.
  float up_ = max(n.y, 0.);
  vec3 to = normalize(vec3(n.x * .55 + .1, 1., n.z * .55 + mix(.62, .16, up_)));
  vec2 at = p.xz + to.xz / to.y * max(under, 0.);
  vec2 edge = min(at - uPool.xy, uPool.zw - at);
  float inside = smoothstep(-.3 - .22 * under, .3 + .1 * under, min(edge.x, edge.y)) * smoothstep(0., .3, under);
  // Far away the ripples blend together. Drawn sharp there, they would flicker. On the ground, far below the glass, they have spread into a soft wash.
  float blur = max(.8 + 1.4 * up_, log2(distance(p, cameraPosition) * .22) + 1.4 * up_);
  vec3 light = mix(vec3(.37, .335, .29), vec3(.27, .28, .26), up_) * smoothstep(-1.4, .1, n.y) * inside;
  #if KIND != 7
  if (inside > .01) {
    float gate = smoothstep(mix(.60, .36, up_), mix(.74, .84, up_), noise(vec3(at * .33, uTime * .035)) * .75 + noise(vec3(at * 1.1, uTime * .05 + 4.)) * .25);
    if (gate > 0.) {
      float ripple = min(textureLod(uRipples, at / mix(6.5, 4.6, up_), blur).r, 3.);
      light += mix(vec3(1., .43, .09) * 1.45, vec3(.92, .78, .43) * (.75 + 1.6 * wet), up_) * mix(ripple * ripple, .3 + 1.7 * ripple / (1. + .55 * ripple), up_) * gate * inside;
    }
  }
  // Beside the pool only stray glints get through.
  float stray = smoothstep(uPoolGlass.z, uPoolGlass.z * .4, beside) * (1. - inside) * smoothstep(-7., -4., under) * .6;
  if (stray > .01) {
    vec2 far = p.xz + to.xz / to.y * (under + 9.);
    float gate = smoothstep(.54, .74, noise(vec3(far * .4, uTime * .03)) * .7 + noise(vec3(far * 1.5, uTime * .05)) * .3);
    if (gate > 0.) light += vec3(1., .72, .38) * (.35 + pow(textureLod(uRipples, far / 13., max(2.6, blur)).r, 1.8)) * gate * stray;
  }
  #endif
  return light * uPoolGlass.y;
}
#if KIND == 25
${HOUSE_HEAD}
#endif
`;

/** The outline of the leaves on a card. The depth pass and the color pass must cut the same shape. */
const LEAVES = /* glsl */ `
  #ifdef SPROUT
    // Sprigs alternate along the stem. Each bends its own way, and has lost a few of its four pairs of leaves.
    float across7 = abs(vCloth.x), branch7 = 1. - vCloth.y - .13 * across7;
    float shoot7 = hash(vec3(floor(branch7), sign(vCloth.x), vOne)), bend7 = fract(shoot7 * 17.);
    vec2 sprig = vec2(fract(branch7) * 2. - 1., across7 / (3.2 + 1.3 * shoot7));
    sprig.x += (bend7 - .5) * .7 * sprig.y * sprig.y;
    float own7 = 7. * floor(branch7) + 3. * sign(vCloth.x);
    bool twig7 = across7 < .034;
  #else
    vec2 sprig = vec2(vCloth.x * 2. - 1., 1. - vCloth.y);
    float own7 = 0., bend7 = .5, shoot7 = vOne;
    bool twig7 = false;
  #endif
  float side7 = sign(sprig.x), x7 = abs(sprig.x);
  float row7 = sprig.y * 5. - x7 * (.5 + .7 * bend7 - .18 * x7) + .3 * (bend7 - .23) * side7;
  float seed7 = hash(vec3(floor(row7), side7 + own7, vOne));
  float u7 = x7 / (.6 + .4 * seed7), v7 = fract(row7) - .5;
  float width7 = seed7 < .14 ? 0. : 4. * u7 * (1. - u7) * (.31 + .18 * seed7) * mix(.76, 1.24, fract(shoot7 * 41.));
  bool stem7 = twig7 || x7 < .024 * (1.25 - sprig.y);
`;
const digits = (...all: number[]) => all.map((n) => n.toFixed(3)).join(", ");
const COLOR = /* glsl */ `
#if (defined(SPROUT) || defined(CROWN)) && !defined(NO_DISCARD)
  float farPlant = smoothstep(27., 44., length(vViewPosition));
  float fleck = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .005837))));
  #ifdef SPROUT
    if (fleck < farPlant) discard;
  #else
    if (fleck >= farPlant) discard;
  #endif
#endif
#ifdef DUG // the land makes way for the mouths of the tunnels
  ${MOUTHS.map(({ at, out }) => `{ vec3 p = vWorld - vec3(${digits(at.x, at.y, at.z)}); float a = dot(p.xz, vec2(${digits(out.x, out.z)}));
    if (abs(a) < 9. && p.y > -.5 && length(vec2(dot(p.xz, vec2(${digits(-out.z, out.x)})), max(0., p.y - 4.5))) < 3.6) discard; }`).join("\n  ")}
#endif
vec3 worldFlat = normalize(inverseTransformDirection(normalize(vNormal) * (FRONT_ ? 1. : -1.), viewMatrix));
#ifdef OWN_SPACE
  vec3 flatN = normalize(vSpotNormal);
  #ifndef FLAT_SHADED
    if (!FRONT_) flatN = -flatN;
  #endif
#else
  vec3 flatN = worldFlat;
#endif
vec3 tone = vec3(1.);
#if defined(MAPPED) || defined(RUSTS)
vec3 w3 = sides(flatN), spot = vSpot / uTile;
#endif
vec4 relief = vec4(.5, .5, .5, 1.);
float lift = 0., sunHere = 1., glowing = uGlow, wetHere = 0., standing = 0., pooled = 0.;
#ifdef LAID
  tone = texture(uMap, vCloth / uTile).rgb * 4.;
#elif defined(MAPPED)
  tone = threeSides(uMap, spot, w3) * 4.;
#endif
diffuseColor.rgb *= tone;
float roughTone = 0.;
vec3 bumpN = flatN;
#ifdef LAID
  {
    vec3 skin = texture(uRelief, vCloth / uTile).rgb;
    roughTone = (skin.b - .6) * .6;
    bumpN = skinned(flatN, vCloth, (skin.rg * 2. - 1.) * uBump);
    float soot = smoothstep(-.1, .75, -flatN.y + (fbm(vSpot * vec3(.5, .5, .16)) - .5) * .9);
    diffuseColor.rgb *= mix(1., .3, soot); roughTone += .12 * soot;
  }
#elif defined(MAPPED)
  {
    vec3 rx = w3.x > .01 ? texture(uRelief, spot.zy).rgb : vec3(.5, .5, .6);
    vec3 ry = w3.y > .01 ? texture(uRelief, spot.xz).rgb : vec3(.5, .5, .6);
    vec3 rz = w3.z > .01 ? texture(uRelief, spot.xy).rgb : vec3(.5, .5, .6);
    roughTone = (rx.b * w3.x + ry.b * w3.y + rz.b * w3.z - .6) * .6;
    vec2 tx = (rx.rg * 2. - 1.) * uBump, ty = (ry.rg * 2. - 1.) * uBump, tz = (rz.rg * 2. - 1.) * uBump;
    bumpN = normalize(flatN + vec3(0., tx.y, tx.x) * w3.x + vec3(ty.x, 0., ty.y) * w3.y + vec3(tz.x, tz.y, 0.) * w3.z);
  }
#endif
float roughHere = roughness + roughTone, metalHere = metalness;
float away_ = length(vViewPosition);
#ifdef ROCKY
  // Close by, the stone shows its cracks and grain again at a seventh of the size, with lichen on its faces and moss on top.
  float rocky_ = 1. - smoothstep(10., 28., away_);
  #if KIND == 20
    rocky_ *= step(.2, 1. - flatN.y); // gentle slopes are grown over
  #endif
  vec3 fine_ = vSpot / (uTile * .14) + .37, fineX_ = dFdx(fine_), fineY_ = dFdy(fine_);
  if (rocky_ > 0.) {
    #define FACING(v) (w3.y > max(w3.x, w3.z) ? (v).xz : w3.x > w3.z ? (v).zy : (v).xy)
    vec3 crack_ = textureGrad(uMap, FACING(fine_), FACING(fineX_), FACING(fineY_)).rgb * 4.;
    vec2 cut_ = (textureGrad(uRelief, FACING(fine_), FACING(fineX_), FACING(fineY_)).rg * 2. - 1.) * uBump * rocky_ * .6;
    float speck_ = noise(vSpot * 31.) - .5, spread_ = noise(vSpot * 2.7);
    vec3 close_ = max(tone, vec3(.5)) / max(tone, vec3(.02)) * (.3 + .8 * max(crack_, vec3(.12)));
    close_ *= mix(vec3(1.), vec3(1.5, 1.52, 1.22), smoothstep(.6, .66, noise(vSpot * 5.3) + .22 * speck_));
    close_ *= mix(vec3(1.), vec3(.62, .84, .34), smoothstep(.62, .86, flatN.y + .7 * (spread_ - .5) + .2 * speck_));
    diffuseColor.rgb *= mix(vec3(1.), close_, rocky_);
    bumpN = normalize(bumpN + (w3.y > max(w3.x, w3.z) ? vec3(cut_.x, 0., cut_.y) : w3.x > w3.z ? vec3(0., cut_.yx) : vec3(cut_, 0.)));
    roughHere += .1 * rocky_ * speck_;
  }
#endif
#ifdef BARK
  float closeBark = 1. - smoothstep(6., 22., away_);
  if (closeBark > 0.) {
    vec3 grain = vWorld * vec3(21., 2.2, 21.);
    float furrow = noise(grain + noise(grain * .24) * 2.), ridge = smoothstep(.25, .54, furrow);
    float moss = smoothstep(.48, .72, noise(vWorld * 3.) + .17 * (1. - ridge) - .28 * dot(worldFlat, uSun));
    diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.34 + 1.08 * ridge), vec3(.66, 1.23, .36), moss), closeBark);
    bumpN = normalize(bumpN + closeBark * vec3(furrow - .5, .05, noise(grain + 1.) - .5));
  }
#endif
vec3 glowColor = diffuse;
#if KIND == 7 || KIND == 21
float roof = 0., falling = 0., wetness = max(uWet, uSoaked);
#else
#ifdef TRODDEN
// The wind drives rain in under the edge of what is overhead, so the dry ground has a ragged border.
vec3 blown = (noise(vWorld * 1.3) * .7 + noise(vWorld * 5.1) * .3 - .5) * vec3(2.6, 0., 1.9);
float roof = .5 * (roofed(vWorld + worldFlat * .4 + blown) + roofed(vWorld + worldFlat * .4 + blown * .4 + vec3(.35, 0., .35)));
#else
float roof = roofed(vWorld + worldFlat * .4);
#endif
float falling = uRain * (1. - roof), wetness = max(uWet * (1. - .85 * roof), uSoaked);
#endif

// Age: broad patches, streaks that run down from ledges, and rust where paint has let go.
#ifndef HELD
  float along = abs(flatN.x) > abs(flatN.z) ? vSpot.z : vSpot.x;
#if KIND != 7 && KIND != 20 && KIND != 21 && KIND != 31
  #if !defined(TRODDEN) && KIND != 28
  float patches = away_ > 150. ? noise(vSpot * .23 + 3.) * .55 + .225 : fbm(vSpot * .23 + 3.);
  diffuseColor.rgb *= mix(1., .62 + .76 * patches, .65);
#ifdef LAGGING
  {
    // The model says how far it is to the nearest joint. Soot lies on top, thickest where steam leaks out, and rain washes it down the sides.
    // Iron and lime weep from the joint and run down under it.
    float joint31 = vCloth.x < 1. ? 9. : vCloth.x - 1., leak31 = smoothstep(.65, .18, joint31) * smoothstep(.24, .62, patches);
    float run31 = noise(vec3(along * 11., flatN.y * .8 + vSpot.y * .5, 3.)) * .65 + noise(vec3(along * 31., flatN.y * 1.7, 8.)) * .35;
    float dust31 = smoothstep(-.35, .85, flatN.y + 1.3 * (patches - .5) + .9 * (noise(vSpot * 1.7) - .5) + .5 * (noise(vSpot * 9.) - .5) + leak31 * (.55 + 1.2 * (run31 - .5))) * (.6 + .5 * patches + .35 * leak31);
    float weep31 = smoothstep(.52, .78, run31 * (.75 + .5 * noise(vSpot * 1.3)) + .32 * leak31) * smoothstep(.75, .1, flatN.y) * smoothstep(.2, .7, leak31);
    float lime31 = smoothstep(.56, .70, noise(vec3(along * 17., flatN.y * .6, 21.)) + .25 * leak31) * smoothstep(.3, -.6, flatN.y) * leak31;
    bool below31 = vWorld.y < 0.;
    diffuseColor.rgb = mix(diffuseColor.rgb, below31 ? vec3(.034, .031, .029) : vec3(.20, .175, .135), min(.86, dust31 * (below31 ? .95 : .55)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.120, .054, .023) * (.25 + 1.5 * noise(vSpot * vec3(47., 19., 47.))), weep31 * .85);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40, .385, .34), lime31 * .7);
    roughHere += .5 * max(max(dust31, weep31), lime31);
  }
#endif
  #endif
  float upright = 1. - smoothstep(.3, .7, abs(flatN.y));
  float weathering = 0.;
  if ((KIND == 25 || upright * uStain > 0.) && away_ < 160.) {
    #ifdef MASONRY
    // Damp spreads through the wall in patches. Only the joints and fittings laid out on it leave runs.
    weathering = noise(vSpot * .38) * .48 + noise(vSpot * 1.2) * .32 + .09;
    #else
    weathering = noise(vec3(along * 2.3, vSpot.y * .11, 5.)) * .6 + noise(vec3(along * 7., vSpot.y * .3, 9.)) * .4;
    #endif
    diffuseColor.rgb *= mix(vec3(1.), vec3(.42, .40, .37), smoothstep(.46, .78, weathering) * upright * uStain);
  }
#endif
#endif
#ifdef RUSTS
  float gone = smoothstep(.66, .74, (away_ > 90. ? .3 : fbm(vSpot * 3.4 + 11.) * .6) + noise(vSpot * .7 + 5.) * .4 + .16 * (texture(uRustMap, spot.xy * .7 + spot.zz).r - .3) + uRust * .12) * .8;
  vec3 rust = (away_ > 140. ? vec3(.5) : threeSides(uRustMap, vSpot / 1.7, w3) * 4.) * vec3(.115, .058, .034);
  diffuseColor.rgb = mix(diffuseColor.rgb, rust, gone); roughHere = mix(roughHere, .88, gone); metalHere *= 1. - gone;
#endif

#if KIND == 38
${FELT}
#elif KIND == 41
${LEADS}
#endif
vec2 wearDx = dFdx(vWorld.xz), wearDz = dFdy(vWorld.xz);
#if defined(TRODDEN) || KIND == 28
  float underfoot = smoothstep(.6, .8, flatN.y) * smoothstep(84., 48., away_);
  vec4 wear = vec4(0.);
  float pool = 0., dull = 0.;
  if (underfoot > 0.) {
    vec2 g_ = vWorld.xz; float soft_ = .004 + away_ * .0012;
    bool below_ = ROOFED || vWorld.y < 0.;
    wear = wearAt(vWorld, wearDx, wearDz);
    float grit = away_ > 30. || max(wear.r, wear.a) < .05 ? .5 : noise(vec3(g_ * 47., 4.)) * .5 + noise(vec3(g_ * 113., 2.)) * .5;
    float edge = max(max(wear.r, wear.g), max(wear.b, wear.a)) < .004 ? 0. : noise(vec3(g_ * 3.2, 7.)) * .6 + noise(vec3(g_ * 17., 4.)) * .4 - .5;
    float joint_ = max(smoothstep(.88, .34, dot(tone, vec3(.33))), smoothstep(.93, .8, flatN.y));
    vec4 ragged = wear + edge * min(vec4(1.), wear * 4.) * vec4(.42, .55, .41, .5);
    float trod = smoothstep(.12, .7, ragged.g) * (1. - .35 * joint_);
    // Silt fills the joints first and then closes over the stones, so its border follows the paving.
    float silt = smoothstep(.40, .52, ragged.r + .22 * joint_ - .1) * (1. - .85 * trod);
    float work = below_ ? smoothstep(.2, .6, ragged.a) : 0.;
    // Water stands first where the map leads it. The harder it rains, the higher it rises over the low ground around.
    float rise = min(1., wetness);
    pool = smoothstep(.48, .60, fbm(vec3(g_ * .21, 2.)) + mix(-.36, .05, rise) + .42 * ragged.b - .10 * silt) * underfoot;
    // Wheels and feet polish the stone pale and pack the joints with dust. Where nobody goes it stays dark, with moss in the joints.
    vec3 grown = diffuseColor.rgb * mix(below_ ? vec3(.76, .77, .73) : vec3(.90, .89, .84), vec3(ROOFED ? 2.1 : below_ ? 1.48 : 1.22), trod);
    grown /= mix(vec3(1.), max(tone, vec3(.25)), .45 * trod);
    grown = mix(grown, below_ ? vec3(.036, .050, .017) : vec3(.085, .096, .040), (below_ ? .85 : .5) * joint_ * (1. - trod) * (.3 + .7 * smoothstep(.02, .4, max(ragged.b, ragged.r))));
    // Silt dries to a crust with grit in it. Coal dust makes it black.
    vec3 mud = (below_ ? vec3(.058, .053, .046) : vec3(.25, .225, .175)) * (.35 + 1.1 * grit + .5 * edge);
    if (below_) mud *= mix(1., .4, smoothstep(.58, .72, grit));
    grown = mix(grown, mud, silt * .9);
    grown = mix(grown, below_ ? vec3(.017, .016, .015) * (.6 + grit) : grown, work * (.72 + .2 * silt));
    dull = max(silt, .8 * joint_ * (1. - .7 * rise)) * underfoot;
    roughHere = mix(roughHere, .93, dull);
    roughHere += underfoot * (-.3 * work * (1. - silt) - .16 * trod);
    bumpN = normalize(mix(bumpN, flatN, .5 * underfoot * max(trod, silt)));
    if (silt > 0. && away_ < 22.) {
      vec4 east = wearAt(vWorld + vec3(.12, 0., 0.), wearDx, wearDz), south = wearAt(vWorld + vec3(0., 0., .12), wearDx, wearDz);
      bumpN = normalize(bumpN + vec3(wear.r - east.r, 0., wear.r - south.r) * 3. * silt + (vec3(grit, 0., noise(vec3(g_ * 47., 9.))) - .5) * mix(.6, .3, rise) * silt * smoothstep(22., 9., away_));
    }
    // Leaves above, and leaves and straw below, gather where the wind and the water drop them.
    if (silt > .1 && away_ < 26.) for (float layer_ = 0.; layer_ < 2.; layer_++) {
      vec2 q_ = mat2(.8, .6, -.6, .8) * g_ * (5.2 + 2.3 * layer_) + 9. * layer_; vec3 id_ = vec3(floor(q_), 61. + layer_);
      float s_ = hash(id_), a_ = s_ * 251.;
      if (s_ > 1. - silt * (below_ ? .3 : .4)) {
        vec2 b_ = mat2(cos(a_), sin(a_), -sin(a_), cos(a_)) * (fract(q_) - .5);
        float kind_ = fract(s_ * 733.);
        bool straw_ = below_ && kind_ < .64;
        float out_ = straw_ ? max(abs(b_.x) - .42, abs(b_.y) * 9. - .2) : length(b_ * vec2(1., 2.2 + 3. * abs(b_.x))) - .33;
        vec3 what_ = straw_ ? vec3(.15, .112, .055) : mix(vec3(.17, .078, .024), vec3(.105, .092, .032), fract(kind_ * 17.)) * (below_ ? .7 : 1.4);
        grown = mix(grown, what_ * (.8 + .4 * smoothstep(.0, .04, abs(b_.y))), smoothstep(.02 + soft_ * 3., -.02, out_) * smoothstep(26., 14., away_));
      }
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, grown, underfoot);
  }
#endif

#if KIND == 31 // a model with a skin of its own
  vec2 uv31 = vec2(vCloth.x, 1. - vCloth.y);
  diffuseColor.rgb *= texture(uMap, uv31).rgb;
  vec3 skin31 = texture(uRelief, uv31).rgb; roughHere = skin31.b; metalHere = texture(uRustMap, uv31).r;
  bumpN = skinned(flatN, uv31 * vec2(1., -1.), skin31.rg * 2. - 1.);
#elif KIND == 1 // a window, sometimes with a light on inside
  float h1 = hash(vec3(floor(vSpot.xz * .7 + .5), 3.) + vOne * 91.);
  vec2 pane = vec2(fract(along / 1.7 + .5), fract(vSpot.y / 2.1 + .4)) * 2. - 1.;
  float on1 = step(1. - uGlow, h1);
  glowColor = room(pane * .85, slantOn(along, worldFlat), fract(h1 * 57.)); glowColor *= uWindows; glowing = on1 * (.5 + 1.3 * fract(h1 * 131.));
  diffuseColor.rgb = vec3(.015, .018, .02);
#elif KIND == 2 // a wall of windows for buildings far away, drawn at the right size for its floors
  if (abs(flatN.y) < .5) {
    // Some houses have single windows, some have narrow ones close together, and workshops have wide ones.
    float kind2 = fract(vOne * 17.);
    vec2 cell = vec2(kind2 < .4 ? 3. : kind2 < .7 ? 1.5 : 6., 3.2), pane2 = kind2 < .4 ? vec2(.62, .85) : kind2 < .7 ? vec2(.38, 1.05) : vec2(2.3, .9);
    vec2 f = vec2(along, vSpot.y), k = floor(f / cell), r = (fract(f / cell) - .5) * cell;
    float side2 = floor(dot(vSpot, abs(flatN)) * .2), h2 = hash(vec3(k, side2));
    // Every column has its own width and place, every floor its own height, and here and there the wall is blank.
    float column2 = hash(vec3(k.x, side2, vOne * 90.)), floor2 = hash(vec3(k.y, 9., vOne * 90.));
    pane2 *= vec2(mix(.62, 1.1, fract(column2 * 7.)), mix(.68, 1.08, floor2)); r.x -= (fract(column2 * 13.) - .5) * (cell.x - pane2.x * 2. - .5) * .6;
    pane2 *= step(.2, column2); diffuseColor.rgb *= mix(.6, 1.15, fract(vOne * 61.));
    diffuseColor.rgb *= 1. + .4 * smoothstep(.16, .1, abs(r.y + 1.5)) * step(fract(floor2 * 5.), .35);
    float hole = pane2.x < .1 ? 1. : max(abs(r.x) - pane2.x, abs(r.y - .1) - pane2.y), ledge = smoothstep(.12, .08, abs(r.y + .17 + pane2.y)) * step(abs(r.x), pane2.x + .23) * step(.1, pane2.x);
    float inside = smoothstep(.02, -.02, hole), rim = smoothstep(.16, .10, hole) - inside;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.35, max(rim, ledge));
    diffuseColor.rgb *= 1. - .35 * smoothstep(.0, -.5, r.y + .9) * (1. - inside);
    vec2 bars = smoothstep(vec2(.03), vec2(.05), abs(vec2(kind2 < .7 ? r.x : (fract(r.x / .66 + .5) - .5) * .66, r.y - .35)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.018, .022, .026), inside); roughHere = mix(roughHere, .12, inside);
    // Some houses are awake and some sleep, and a blind may be half down.
    float on = step(mix(.9, .6, fract(vOne * 43.)), h2) * inside * bars.x * bars.y, own2 = fract(h2 * 71.);
    on *= mix(.35, 1., own2) * mix(1., .3, step(.45, fract(h2 * 37.)) * smoothstep(-.02, .02, r.y - .1 - pane2.y * (fract(h2 * 113.) * 1.6 - .8)));
    glowColor = room(vec2(kind2 < .7 ? r.x : (fract(r.x / 2. + .5) - .5) * 2., r.y - .1), slantOn(along, worldFlat), h2) * uWindows; glowing = on * 1.9;
    bumpN = normalize(mix(bumpN, flatN, inside));
  }
#elif KIND == 3 // thin amber glass on a lattice, lit through from behind
  vec2 g3 = abs(fract(vec2(vCloth.x * 45., vCloth.y * 9.)) - .5);
  float bar = max(smoothstep(.44, .47, g3.x) * smoothstep(.05, .3, vCloth.y), smoothstep(.45, .475, g3.y));
  float pane3 = hash(vec3(floor(vec2(vCloth.x * 45., vCloth.y * 9.)), vOne * 50.));
  diffuseColor.rgb = mix(diffuseColor.rgb * (.30 + .30 * pane3) * mix(.7, 1.15, fbm(vWorld * .4)), vec3(.05), bar);
  roughHere = mix(.18, .6, bar);
#elif KIND == 19 // the orchards: leaves and thin amber glass, both lit through from behind
  #ifdef GLASS
    vec2 pane = vec2(vCloth.x * 45., vCloth.y * 13.) + .5, line = fwidth(pane);
    vec2 cut = smoothstep(line * 1.4 + .02, line * .4, .5 - abs(fract(pane) - .5)) * min(vec2(1.), .16 / line);
    float seam = max(cut.x * smoothstep(.08, .3, vCloth.y), cut.y);
    float tint = hash(vec3(floor(pane * vec2(2., 3.)), 3.)) * .45 + fbm(vWorld * 1.1) * .8;
    diffuseColor.rgb *= mix(vec3(.92, .72, .5), vec3(1.12, 1.16, 1.3), smoothstep(.2, .95, tint)) * (1. - .5 * seam);
    glowColor = diffuseColor.rgb * uSunColor * (.55 + .5 * tint);
  #else
    float rib = abs(vCloth.y - .5), grain = noise(vSpot * 35.), depth = 1.;
    #ifdef OWN_SPACE // in a crown: dark inside and on the side away from the sun, and rounded by the light as a whole
      vec3 out_ = (vSpot - vec3(0., 1.72, 0.)) * vec3(1., 1.15, 1.);
      depth = smoothstep(.35, 1.1, length(out_)) * mix(.55, 1., smoothstep(-.9, .5, out_.y));
      bumpN = normalize(mix(flatN * sign(dot(flatN, out_) + .001), normalize(out_), .45));
      sunHere = smoothstep(-.35, .45, dot(normalize(vCrown), uSun)) * smoothstep(.2, .8, depth);
    #endif
    float near19 = smoothstep(14., 5., away_), vein19 = smoothstep(.09, .0, abs(fract(vCloth.x * 7. - rib * 2.4) - .5)) * smoothstep(9., 3., away_);
    diffuseColor.rgb *= ((.76 + .48 * grain) + .5 * smoothstep(.05, .0, rib) * near19 + .24 * vein19) * mix(.4, 1.08, depth);
    // A leaf between the eye and the sun lets the light through.
    glowColor = diffuseColor.rgb * uSunColor * vec3(1.1, 1., .35);
    glowing = .42 * max(0., -dot(worldFlat, uSun)) * sunHere;
    roughHere += .2 * (grain - .5);
  #endif
#elif KIND == 4 // a football pitch: mown bands and painted lines
  if (flatN.y > .5) {
    float blade = noise(vSpot * vec3(38., 1., 38.)) * .5 + noise(vSpot * vec3(9., 1., 9.)) * .5;
    float growth = noise(vSpot * vec3(.83, 1., 1.4));
    vec2 p = vSpot.xz - vec2(0., -84.);
    // Somebody pushes the mower by eye: the bands wander, no two are as wide or as pale, and in places a strip is missed between them.
    float lane4 = (p.x + 1.9 * (noise(vec3(p.x * .23, 2., p.y * .09)) - .5)) / 2.28 + .5, id4 = floor(lane4), in4 = lane4 - id4;
    vec2 pale4 = vec2(hash(vec3(id4 - 1., 4., 1.)), hash(vec3(id4, 4., 1.))) * .17 + vec2(mod(id4 + 1., 2.), mod(id4, 2.)) * .38 + .68;
    float band4 = mix(pale4.x, pale4.y, smoothstep(0., .06 + .1 * growth, in4)) - .16 * smoothstep(.045, .0, abs(in4 - .03)) * smoothstep(.5, .62, growth);
    // Play runs from goal to goal: down both wings and in towards the boxes, slantwise over the middle, and out to the bench.
    float sway4 = 1.6 * (growth - .5), reach4 = smoothstep(11.6, 9., abs(p.x));
    float run4 = min(abs(p.y - 10.4 + .052 * p.x * p.x + sway4), abs(p.y + 9.1 - .034 * (p.x - 1.5) * (p.x - 1.5) + sway4) * 1.25);
    run4 = min(run4, abs(p.y - .52 * p.x - 1.1 * sin(p.x * .5) + sway4) * 1.4);
    run4 = min(run4, p.x > 0. ? abs(p.y - .72 * p.x + sway4) * 1.6 : 9.);
    float trod4 = smoothstep(1.15, .1, run4) * reach4;
    diffuseColor.rgb *= mix(band4, .98, .45 * trod4) * (.46 + .68 * blade + .38 * growth);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.135, .125, .052) * (.45 + 1.1 * blade), .5 * trod4);
    float line = min(abs(abs(p.x) - 11.4), abs(abs(p.y) - 15.6));
    line = max(abs(p.x) - 11.4, abs(p.y) - 15.6) > .1 ? 9. : min(min(line, abs(p.x)), abs(length(p) - 4.));
    vec2 boxEdge = vec2(7.7 - abs(p.x), abs(p.y) - 4.5);
    if (abs(p.x) < 11.4) line = min(line, abs(max(boxEdge.x, boxEdge.y)));
    float grass = min(length(p * vec2(.61, .78)), length(vec2((abs(p.x) - 10.62) * .78, p.y * .48)));
    // Bare earth in the goalmouths, thin grass along the chalk and scattered divots.
    float torn = (blade - .5) * 1.45 + (growth - .5) * 1.25;
    float wear = 1. - smoothstep(.26, 1.87, grass + torn);
    wear = max(wear, .52 * (1. - smoothstep(.03, .45, line + torn * .5)));
    wear = max(wear, .68 * smoothstep(.57, .81, torn));
    wear = max(wear, .66 * trod4 * smoothstep(.12, .62, torn + .2 * trod4));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.23, .143, .067) * (.36 + blade), wear * .94);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55), (1. - smoothstep(.04, .07, line)) * smoothstep(.21, .49, blade - wear * .19));
  }
#elif KIND == 8 // pools with light in them
  vec2 roll = vec2(0.);
  for (int i = 0; i < 3; i++) { vec3 q = vec3(vWorld.xz * .9 * exp2(float(i)), uTime * (.35 + .2 * float(i))); roll += (vec2(noise(q), noise(q + 31.)) - .5) / (1. + float(i)); }
  bumpN = normalize(vec3(roll.x, 6., roll.y));
  roughHere = .05; wetHere = .5;
  float caustic = abs(noise(vWorld * 1.6 + vec3(uTime * .6, 0., uTime * .4)) - .5);
  glowColor = vec3(.05, .42, .42) * (1. + 2.5 * smoothstep(.07, .0, caustic)); glowing = .8;
#elif KIND == 6 // printed cloth: a harlequin of cream and ink
  vec2 g6 = fract(vCloth) - .5;
  float diamond = smoothstep(.485, .515, abs(g6.x) + abs(g6.y));
  diffuseColor.rgb = mix(vec3(.56, .49, .38), vec3(.024, .021, .032), diamond) * tone;
#elif KIND == 7 && defined(BLOOM) // a head of small flowers, each with five petals around a yellow eye
  vec2 g7 = vCloth * 3., cell7 = floor(g7); float own7 = hash(vec3(cell7, vOne * 9.)), own7b = fract(own7 * 57.);
  vec2 q7 = fract(g7) - .5 + (vec2(own7, own7b) - .5) * .26; float far7 = length(q7), turn7 = atan(q7.y, q7.x) + own7 * 40.;
  float fan7 = abs(cos(turn7 * 2.5)), petal7 = (.30 + .10 * own7b) * (.52 + .48 * sqrt(fan7));
  #ifndef NO_DISCARD
    if (far7 > petal7) discard;
  #endif
  float eye7 = smoothstep(.075, .05, far7);
  diffuseColor.rgb *= mix(vec3(.72, .66, .74), vec3(1.2, 1.12, 1.1), own7b) * mix(.5, 1.1, smoothstep(.05, .3, far7)) * mix(.62, 1.04, smoothstep(.0, .5, fan7)) * (.8 + .4 * noise(vWorld * 7.));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .27, .045), eye7);
  bumpN = normalize(flatN + vec3(q7.x, .25, q7.y) * 1.2);
  glowColor = diffuseColor.rgb * uSunColor; glowing = .35 * max(0., -dot(worldFlat, uSun));
#elif KIND == 7 // Opposite leaves meet a fine stem. The two sides are staggered.
${LEAVES}  #ifndef NO_DISCARD
    if (!stem7 && (row7 < 0. || row7 >= 4. || abs(v7) > width7)) discard;
  #endif
  sprig.y = min(1., sprig.y);
  float vein7 = abs(fract(u7 * 7. - abs(v7) * 1.5) - .5);
  float rib7 = smoothstep(.044, .005, abs(v7)) + .38 * smoothstep(.09, .01, vein7);
  // A young sprig is light and yellow, an old one dark and green. All of them lie in shade close to the branch.
  float young7 = fract(shoot7 * 71.); young7 *= young7;
  diffuseColor.rgb *= mix(vec3(.58, .71, .64), vec3(1.58, 1.32, .78), mix(seed7, young7, .6)) * mix(vec3(.62, .84, .66), vec3(1.42, 1.32, 1.), young7) * (.32 + 1.16 * sprig.y);
  diffuseColor.rgb *= stem7 ? .48 : .88 + .45 * rib7 + .36 * abs(v7);
  diffuseColor.rgb *= .72 + .52 * noise(vWorld * 1.7);
  bumpN = normalize(flatN + vec3(side7 * v7, .25, v7));
  if (!stem7 && vViewPosition.z < 9.) {
    // Up close a leaf folds along its rib, so one half is darker. Its edge has dried, and rust sits in spots.
    float near7 = smoothstep(9., 4., vViewPosition.z), fold7 = clamp(v7 / max(.02, width7), -1., 1.), rust7 = noise(vec3(sprig * vec2(24., 46.), own7 + side7 * 3.));
    diffuseColor.rgb *= 1. + near7 * (.24 * fold7 * side7 - .3 * smoothstep(.62, .3, u7) + .22 * (rust7 - .5));
    float dry7 = max(smoothstep(.72, .84, rust7) * step(.45, fract(seed7 * 23.)), smoothstep(.72, .98, abs(fold7) + .3 * (rust7 - .5)) * step(.6, fract(seed7 * 41.)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .085, .03), .7 * dry7 * near7);
  }
  glowColor = diffuseColor.rgb * uSunColor * vec3(1.18, 1., .38);
  glowing = .42 * max(0., -dot(worldFlat, uSun)) * sprig.y;
#elif KIND == 43 // one leaf of a garden plant, with its midrib in the middle of the texture. Stalks have no number.
  if (vCloth.x > 1.5) {
    float leaf43 = floor(vCloth.x), across43 = (vCloth.x - leaf43 - .5) / .4, along43 = vCloth.y, seed43 = hash(vec3(leaf43, 5., vOne)), soft43 = fwidth(along43) * 7.;
    float vein43 = abs(fract(along43 * 6. - abs(across43) * 1.1) - .5), near43 = smoothstep(.9, .2, soft43);
    float rib43 = smoothstep(.10 + soft43 * .2, .03, abs(across43)), side43 = smoothstep(.12 + soft43 * .4, .0, vein43) * near43;
    // Young leaves are pale and yellow, old ones dark. Some have dried from the tip.
    diffuseColor.rgb *= mix(vec3(.68, .84, .66), vec3(1.42, 1.22, .74), seed43 * seed43) * (.72 + .42 * along43);
    diffuseColor.rgb *= 1. + .42 * rib43 * near43 + .2 * side43 - .16 * smoothstep(.2, .0, vein43 - .3) * near43;
    diffuseColor.rgb *= .86 + .28 * noise(vWorld * 23.);
    float dry43 = step(.86, fract(seed43 * 31.)) * smoothstep(.62, .9, along43 + .25 * (noise(vWorld * 60.) - .5) + .12 * abs(across43));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .095, .035), dry43 * .85);
    // The upper side is waxed. The lower side is pale and dull.
    if (!FRONT_) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.15, .17, .09), .35); roughHere = .85; }
    roughHere += .3 * dry43;
    bumpN = normalize(bumpN + skinned(flatN, vec2(across43, along43), vec2(0., near43 * .5 * (fract(along43 * 6. - abs(across43) * 1.1) - .5))) - flatN);
    glowColor = diffuseColor.rgb * uSunColor * vec3(1.18, 1., .38);
    glowing = .5 * max(0., -dot(worldFlat, uSun)) * (1. - .5 * rib43);
  }
#elif KIND == 44 // One blade of grass. A tuft is green or dry as a whole, and dries from the tips. Ears lie above 1.
  float blade44 = hash(vec3(floor(vCloth.x), 9., vOne)), age44 = clamp(vOne * .7 + blade44 * .5 - .1, 0., 1.), up44 = min(vCloth.y, 1.);
  vec3 dry44 = mix(vec3(1.05, .86, .62), vec3(1.5, 1.32, 1.05), blade44), green44 = mix(vec3(.48, .8, .4), vec3(.92, 1.24, .6), blade44);
  diffuseColor.rgb *= mix(green44, dry44, smoothstep(.25, .8, age44 + .45 * up44 - .15)) * mix(.42, 1.08, smoothstep(0., .8, up44));
  if (vCloth.y > 1.02) diffuseColor.rgb *= vec3(.82, .66, .5);
#elif KIND == 9 // into a workshop: a row of lamps, columns and flywheels in warm haze
  vec3 to9 = normalize(cameraPosition - vWorld);
  vec2 slant9 = vec2(abs(flatN.x) > abs(flatN.z) ? to9.z : to9.x, to9.y) / max(.3, abs(dot(to9, flatN)));
  // What is close stands dark against the lamps and the haze further in.
  vec2 at9 = vec2(vCloth.x, 1. - vCloth.y), near9 = at9 - slant9 * 1.6, far9 = at9 - slant9 * 6.;
  vec2 lamp9 = vec2((fract(far9.x / 3.5) - .5) * 3.5, far9.y - 6.6);
  float glow9 = smoothstep(.34, .22, length(lamp9)) * 2.2 + exp(-.75 * length(lamp9 * vec2(1., .8))) * .8;
  float haze9 = (.10 + .16 * smoothstep(0., 7., far9.y)) * (.5 + noise(vec3(far9 * .5, 4.)));
  haze9 *= 1. - .6 * smoothstep(.12, .06, abs(abs(fract(far9.x / 3.5) - .5) - .5) * 3.5);
  float house9 = floor(vOne * 97.), x9 = near9.x;
  vec2 hub9 = vec2(x9 - (hash(vec3(house9, 3., 1.)) - .5) * 1.6, near9.y - 2.9);
  float wheel9 = length(hub9), spoke9 = abs(sin(atan(hub9.y, hub9.x) * 3. + house9)) * wheel9;
  float dark9 = max(smoothstep(.2, .14, abs(wheel9 - 1.55)), step(wheel9, 1.55) * max(smoothstep(.13, .07, spoke9), step(wheel9, .3)));
  dark9 = max(dark9, smoothstep(.12, .06, abs(near9.y - 1.9 - .5 * hash(vec3(floor(near9.x / .8), 1., house9)))) * step(1.7, abs(hub9.x)));
  dark9 = max(dark9, step(near9.y, 1.9 + .5 * hash(vec3(floor(near9.x / .8), 1., house9))) * step(1.7, abs(hub9.x)));
  dark9 = max(dark9, smoothstep(.13, .08, abs(near9.y - 7.)));
  glowColor = mix(vec3(1., .40, .10), vec3(1., .64, .32), clamp(glow9, 0., 1.));
  glowing = (haze9 + glow9) * (1. - .9 * dark9) * (.85 + .25 * hash(floor(vSpot / .63)));
  diffuseColor.rgb = vec3(.015, .018, .02);
#elif KIND == 10 // a net. Far away its cords thin out instead of flickering.
  vec2 g10 = vec2(along + vSpot.y, along - vSpot.y) / .19, wide10 = max(fwidth(g10), vec2(1e-4)), cord10 = max(vec2(.08), wide10);
  vec2 on10 = smoothstep(cord10, cord10 * .5, abs(fract(g10) - .5)) * (.08 / cord10);
  if (max(on10.x, on10.y) < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
#elif KIND == 29 // upright wires 25 cm apart, which thin out like the cords of a net
  float g29 = along / .25, cord29 = clamp(fwidth(g29), .13, .6);
  if (smoothstep(cord29, cord29 * .5, abs(fract(g29) - .5)) * (.13 / cord29) < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
#elif KIND == 11 // painted, printed or stained onto something else. Soft edges thin out in a fine grain.
  vec4 mark11 = texture(uMap, vCloth);
  vec2 cell11 = vCloth * 4., at11 = fract(cell11);
  if (floor(cell11) == vec2(0., 0.)) {
    // Runoff scours the iron rim and bars. The slots stay dark.
    float iron11 = smoothstep(.025, .17, mark11.g);
    mark11.rgb += vec3(.31, .32, .32) * iron11;
    roughHere = mix(roughHere, .38, iron11);
    metalHere = .32 * iron11;
  }
  if (floor(cell11) == vec2(1., 1.)) {
    // Rust that water has carried away from iron: a thin brown stain in threads, which wanders a little and fades out.
    float down11 = 1. - at11.y, own11 = (vWorld.x + vWorld.y * .3 + vWorld.z) * .2;
    float thread11 = noise(vec3(at11.x * 13., down11 * 1.7, own11)) * .7 + noise(vec3(at11.x * 37., down11 * 3., own11)) * .3;
    float off11 = abs(at11.x - .5 + .22 * (noise(vec3(down11 * 2.6, own11 * 3., 5.)) - .5)), wide11 = mix(.13, .30, smoothstep(0., .5, down11));
    mark11 = vec4(mix(vec3(.105, .058, .033), vec3(.066, .042, .029), thread11), .9 * smoothstep(wide11, wide11 * .15, off11) * smoothstep(.18, .62, thread11) * smoothstep(1., .25, down11));
  }
  if (floor(cell11) == vec2(3., 3.)) {
    // Soot that rain has washed over an edge: a black curtain, with threads that hang down unlike each other.
    float down11 = 1. - at11.y, own11 = (vWorld.x + vWorld.z) * .9;
    float thread11 = noise(vec3(at11.x * 7., down11 * .6, own11)) * .75 + noise(vec3(at11.x * 23., down11 * 1.2, own11)) * .25;
    mark11 = vec4(.027, .025, .023, .8 * smoothstep(1., .0, down11 / (.15 + 1.4 * thread11)) * smoothstep(1., .7, down11) * smoothstep(0., .06, min(at11.x, 1. - at11.x)));
  }
  if (mark11.a < .12 + .76 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
  diffuseColor.rgb = mark11.rgb * .8;
#elif KIND == 12
  float tint12 = fract(vOne * 7.) * 5.;
  diffuseColor.rgb *= tint12 < 1.5 ? vec3(1.08, 1.03, .95) : tint12 < 2.5 ? vec3(1.18, .92, .62) : tint12 < 3.3 ? vec3(1.10, .74, .62) : tint12 < 4. ? vec3(.74, .92, .84) : vec3(.8);
#elif KIND == 16 // in a room with a lamp. The first texture coordinate says how much of its light falls here.
  glowColor = diffuseColor.rgb * vec3(1., .67, .28); glowing = vCloth.x;
#elif KIND == 27 // stone floors, where a low sun falls in long streaks between the shadows of leaves and rails
  vec2 to17 = normalize(uSun.xz + 1e-4), run17 = vec2(dot(vWorld.xz, vec2(-to17.y, to17.x)), dot(vWorld.xz, to17));
  float gap17 = smoothstep(.48, .6, noise(vec3(run17 * vec2(2.3, .2), 3.)) * .65 + noise(vec3(run17 * vec2(5., .3), 6.)) * .35);
  sunHere = mix(1., gap17 * mix(1., 18., smoothstep(.5, .1, uSun.y)), smoothstep(.7, .95, flatN.y));
#elif KIND == 28 // concrete cast in panels: joints, tie holes, and damp that has run down from them
  if (abs(flatN.y) < .5) {
    vec2 size18 = vec2(2.4, 1.2), at18 = vec2(along, vSpot.y) / size18, id18 = floor(at18), in18 = (fract(at18) - .5) * size18;
    float h18 = hash(vec3(id18, 7.)), joint18 = min(size18.x * .5 - abs(in18.x), size18.y * .5 - abs(in18.y));
    float hole18 = length(vec2(abs(in18.x) - .6, in18.y - .2));
    diffuseColor.rgb *= .84 + .3 * h18;
    // A few tie holes seep, leaving a fan of damp beneath the plug.
    float leak18 = hash(vec3(id18, sign(in18.x))), down18 = .2 - in18.y;
    float wet18 = smoothstep(.66, .87, leak18) * step(0., down18) * smoothstep(.22 + .56 * fract(leak18 * 17.), .0, down18);
    float width18 = .035 + max(0., down18) * (.14 + .5 * fract(leak18 * 43.));
    diffuseColor.rgb *= 1. - wet18 * smoothstep(width18, .0, abs(abs(in18.x) - .6)) * .52;
    diffuseColor.rgb *= mix(.5, 1., smoothstep(.004, .02, joint18)) * mix(.35, 1., smoothstep(.022, .03, hole18));
  } else if (flatN.y > .5) {
    // What lies level is paved with slabs. Moss grows in the joints, lichen on the stone, and leaves stay where the wind drops them.
    vec2 at28 = vSpot.xz / .8; at28.x += .5 * mod(floor(at28.y), 2.);
    vec2 id28 = floor(at28), in28 = (.5 - abs(fract(at28) - .5)) * .8;
    float soft28 = .003 + away_ * .0009, joint28 = min(in28.x, in28.y) + .004 * (noise(vSpot * 23.) - .5), own28 = hash(vec3(id28, 3.));
    float grit28 = away_ > 25. ? .5 : noise(vSpot * 61.), damp28 = wear.b, spot28 = noise(vSpot * 6.1) + .25 * (grit28 - .5);
    vec3 slab28 = diffuseColor.rgb * (.62 + .3 * own28) * (.8 + .4 * grit28) * mix(1.12, .6, smoothstep(.4, .66, damp28));
    slab28 = mix(slab28, slab28 * vec3(1.5, 1.45, 1.1), smoothstep(.7, .76, spot28));
    float moss28 = smoothstep(.035 + .06 * smoothstep(.45, .7, damp28), .0, joint28) * wear.r * (1. - wear.g) * smoothstep(.36, .56, damp28 + .3 * (spot28 - .5));
    slab28 *= mix(.34, 1., smoothstep(.005 - soft28, .009 + soft28, joint28));
    diffuseColor.rgb = mix(slab28, vec3(.050, .066, .020) * (.6 + .8 * grit28), moss28);
    bumpN = normalize(flatN + vec3(hash(vec3(id28, 5.)) - .5, 0., hash(vec3(id28, 6.)) - .5) * .05 + (vec3(grit28, 0., noise(vSpot * 61. + 9.)) - .5) * .3 * smoothstep(25., 10., away_));
    roughHere = mix(roughHere, .95, moss28);
  }
#elif KIND == 37 // a rill: ripples on what lies level, and threads of water where it falls
  if (flatN.y > .5) {
    vec3 at37 = vec3(vWorld.xz * 6., uTime * 1.2), fine37 = vec3(vWorld.xz * 17., uTime * 2.3);
    bumpN = normalize(flatN + (vec3(noise(at37), 0., noise(at37 + 9.)) - .5) * .3 + (vec3(noise(fine37), 0., noise(fine37 + 9.)) - .5) * .14);
  } else {
    float sway37 = along + .03 * noise(vec3(vWorld.y * .8, uTime * .7, 4.));
    float thread37 = noise(vec3(sway37 * 8., 2., uTime * .3)) * .5 + noise(vec3(sway37 * 27., vWorld.y * .8 + uTime * 5., 7.)) * .5;
    if (thread37 < .43) discard;
    float white37 = smoothstep(.46, .72, thread37 + .3 * (noise(vec3(sway37 * 60., vWorld.y * 5. + uTime * 17., 1.)) - .5));
    diffuseColor.rgb = mix(vec3(.05, .09, .09), vec3(.62, .70, .72), white37);
    bumpN = normalize(flatN + (vec3(noise(vec3(sway37 * 27., vWorld.y * 3. + uTime * 9., 3.))) - .5) * .9);
    roughHere = .18;
  }
#elif KIND == 17 // ripples in a basin
  float away17 = length(vViewPosition), fine17 = smoothstep(260., 20., away17), step17 = .06 + away17 * .0025;
  float bank17 = smoothstep(3., 0., abs(vCloth.x));
  vec2 at17 = vWorld.xz / uTile + uTime * vec2(.13, -.06);
  float high17 = waves(at17, fine17);
  vec2 slant17 = (vec2(waves(at17 + vec2(step17, 0.), fine17), waves(at17 + vec2(0., step17), fine17)) - high17) * 7. / step17;
  bumpN = normalize(vec3(-slant17.x, 4.7 - 2. * bank17 + 2. * smoothstep(60., 600., away17), -slant17.y));
  diffuseColor.rgb = mix(vec3(.022, .10, .135), vec3(.035, .19, .225), smoothstep(.2, .66, high17)) * .75;
  roughHere = mix(.12, .3, smoothstep(50., 600., away17)) + .16 * bank17; wetHere = .3 - .18 * bank17;
  if (bank17 > 0. && away17 < 55.) {
    vec2 drift = vWorld.xz + vec2(.055, -.023) * uTime;
    vec2 leaf = fract(drift * 2.) - .5;
    float seed = hash(vec3(floor(drift * 2.), 3.));
    float oil = sin(18. * noise(vec3(drift * .65, 3.)) + high17 * 11.);
    diffuseColor.rgb += bank17 * smoothstep(.53, .75, high17) * vec3(.055 + .04 * oil, .028, .06 - .04 * oil);
    leaf.y += leaf.x * (fract(seed * 43.) - .5) * 3.;
    float afloat = bank17 * step(.91, seed) * smoothstep(.19, .13, length(leaf * vec2(1., 2.5)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.37, .16, .025), afloat);
    wetHere *= 1. - afloat;
  }
#elif KIND == 30 // the sea
  vec2 q30 = fromShaft(vWorld.xz); vec4 chart30 = chart(vWorld.xz);
  if (chart30.b < .5 || inDuct(q30) > turns(gl_FragCoord.xy)) discard;
  float away30 = length(vViewPosition), high30 = runs(q30, chart30.r), near30 = smoothstep(260., 30., away30), step30 = .16 + away30 * .004;
  #define HEIGHT30(xz, shape) (height_(xz, shape, high30) + (near30 > 0. ? near30 * detail(xz, uTime, high30) : 0.))
  vec2 swell30 = swell_(vWorld.xz, uTime); float crest30 = swell30.x;
  float level30 = HEIGHT30(vWorld.xz, crest30);
  vec2 east30 = vWorld.xz + vec2(step30, 0.), south30 = vWorld.xz + vec2(0., step30);
  vec3 lean30 = normalize(vec3(level30 - HEIGHT30(east30, swell_(east30, uTime).x), step30, level30 - HEIGHT30(south30, swell_(south30, uTime).x)));
  if (away30 < 80.) lean30.xz += lean30.y * mix(.6, 1., high30) * ripples(vWorld.xz, uTime, away30);
  bumpN = normalize(mix(lean30, vec3(0., 1., 0.), smoothstep(30., 400., away30) * .8));
  // No ripple tilts so far away that it mirrors what lies below the horizon.
  float dip30 = reflect(normalize(vWorld - cameraPosition), bumpN).y;
  if (dip30 < .1) bumpN = normalize(bumpN + vec3(0., .1 - dip30, 0.));
  // Green where a crest is thin.
  diffuseColor.rgb = mix(vec3(.010, .050, .070), vec3(.030, .155, .180), smoothstep(-.4, 1.3, crest30 * mix(.15, 1., high30)));
  // The fan works swallow the light as well as the sea.
  float maw30 = smoothstep(110., 34., q30.y) * smoothstep(75., 30., abs(q30.x));
  diffuseColor.rgb *= 1. - .75 * maw30;
  float depth30 = (chart30.a * 255. - 32.) / 64. + vWorld.y - STILL;
  // Waves break over the shallows.
  vec4 to30 = waves(vWorld.xz);
  float surf30 = smoothstep(.4, .9, to30.z) * smoothstep(.05, .4, depth30);
  float broken30 = max(smoothstep(0., .9, crest30) * mix(mix(.3, 1., high30), 1.3 * uSea, surf30), surf30 > 0. ? 1.3 * surf30 * uSea * surf(vWorld.xz, swell30.y) : 0.);
  vec2 wash_ = surf30 > 0. ? surf30 * wash(vWorld.xz, swell30.y, level30) : vec2(0.);
  // Along the shore there is only as much foam as the waves can make there.
  float beat30 = smoothstep(0., .4, max(to30.z, to30.w));
  float shore30 = beat30 * smoothstep(.25, 1., chart30.g) * mix(.35, 1., uSea), grit30, foam30 = foamAt(vWorld.xz - wash_, uTime, broken30 + .7 * shore30, high30, away30, grit30);
  // The last of the water is a clear film that ends in tongues. Foam lies along it only where a wave has just run up.
  float wash30 = smoothstep(.15, .02, depth30 + .11 * crest30 + .24 * (grit30 - .5));
  if (depth30 < .1 && away30 < 160.) {
    float film30 = depth30 + .05 * (noise(vec3(q30 * 1.9, uTime * .15)) - .5);
    if (smoothstep(-.01, .07, film30) < turns(gl_FragCoord.xy)) discard;
  }
  if (wash30 > 0.) wash30 *= mix(.25, 1., smoothstep(.40, .66, noise(vec3(q30 * .16, uTime * .09)))) * mix(.8, 1., uSea);
  float break30 = beat30 * max(wash30, smoothstep(.12, .86, chart30.g) * (.72 + .28 * crest30));
  float fresh30 = smoothstep(.84, 1.33, break30 * .8 + .78 * grit30);
  foam30 = max(foam30, sqrt(fresh30) * (.4 + .55 * uSea));
  // Close by, foam is a net of bubbles that tears as it thins. Under it the water is pale with the air that was beaten into it.
  float beaten30 = foam30 * (1. - .7 * maw30), froth30 = 1.;
  if (foam30 > 0. && away30 < 70.) {
    vec2 run30 = q30 + .25 * vec2(sin(uTime * .5 + q30.y), cos(uTime * .4 + q30.x));
    float cell30 = min(abs(cloud(vec3(run30 * 2.6, uTime * .12)).r - .5), .75 * abs(cloud(vec3(run30 * 6.1 + 3., uTime * .2)).g - .5));
    float whole30 = smoothstep(25., 70., away30), close30 = smoothstep(26., 8., away30);
    // Thick foam is heaped up in bubbles of all sizes, and thin foam is a film between them.
    vec2 bubbles30 = close30 > 0. ? cloud(vec3(run30 * 15., uTime * .35)) * .6 + cloud(vec3(run30 * 37., uTime * .5)) * .4 : vec2(.5);
    float net30 = smoothstep(.05 + .30 * foam30, .16 * foam30, cell30 + close30 * .16 * (bubbles30.r - .5));
    foam30 *= mix(net30, 1., whole30);
    froth30 = mix(1., .52 + .75 * smoothstep(.25, .7, bubbles30.g) * (.6 + .5 * net30), close30);
    float heap30 = (.10 * foam30 + .035 * foam30 * bubbles30.g) * close30;
    vec3 a30 = dFdx(vWorld), b30 = dFdy(vWorld), p30 = cross(b30, bumpN), q_ = cross(bumpN, a30);
    float flat30 = dot(a30, p30);
    bumpN = normalize(abs(flat30) * bumpN - clamp(sign(flat30), -1., 1.) * (dFdx(heap30) * p30 + dFdy(heap30) * q_));
  }
  float shoal30 = smoothstep(2., 0., depth30);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.040, .120, .115), vec3(.105, .118, .082) * (.7 + .6 * grit30), smoothstep(.35, 1., shoal30)), shoal30 * .85);
  // The mud shows through where it is shallow.
  if (depth30 < 1.2 && near30 > 0.)
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.058, .047, .032) * (.75 + .5 * noise(vec3(vWorld.xz * 3.1, 2.))), exp(-max(depth30, 0.) * 4.5) * near30 * .85);
  foam30 *= 1. - .6 * smoothstep(80., 400., away30);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .25, .26), .55 * beaten30 * smoothstep(120., 40., away30));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.68, .74, .75) * (.5 + .8 * grit30) * froth30 * (1. - .3 * maw30), foam30 * .9);
  roughHere = mix(mix(.10, .32, smoothstep(40., 500., away30)), .8, foam30); wetHere = mix(.7, .15, high30) * (1. - foam30);
#elif KIND == 18 // concrete that the spray keeps wet. vCloth.x is how far along the path a spot is, and vCloth.y how far across.
  float level18 = smoothstep(.6, .9, flatN.y);
  float film18 = fbm(vec3(vCloth.x * .42, vCloth.y * 1.1, 1.)) + .22 * (noise(vec3(vCloth * 4.3, 6.)) - .5) - .05 * smoothstep(1.4, .2, abs(vCloth.y));
  film18 = smoothstep(.38, .52, film18);
  float bay18 = abs(fract(vCloth.x / 6.) - .5) * 6., seam18 = smoothstep(2.955, 2.975, bay18), form18 = abs(fract(vCloth.x / 1.5) - .5) * 1.5;
  vec3 dry18 = diffuseColor.rgb;
  diffuseColor.rgb *= mix(mix(1.15, 1., level18), .5, film18 * level18) * (1. - .8 * seam18 * level18) * (1. - .35 * smoothstep(.72, .745, form18) * (1. - level18));
  // A few yellow leaves have stuck to the wet floor along its edges.
  vec2 cell18 = vCloth * 4.2; float leaf18 = hash(vec3(floor(cell18), 5.)), spin18 = leaf18 * 700.;
  vec2 at18 = mat2(cos(spin18), sin(spin18), -sin(spin18), cos(spin18)) * (fract(cell18) - .5);
  float fallen18 = level18 * step(mix(.985, .84, smoothstep(1.5, 2.4, abs(vCloth.y))), leaf18) * smoothstep(.02, -.02, length(at18 * vec2(1., 2.1 + 2. * abs(at18.x))) - .27);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.42, .22, .03), vec3(.2, .11, .03), fract(leaf18 * 91.)), fallen18); film18 *= 1. - fallen18;
  if (level18 < 1.) {
    // The wall was cast in lifts of 1.8 m. Each left a rough joint, and holes where ties held the boards.
    float face18 = 1. - level18, fade18 = 1. - smoothstep(25., 70., away_), lift18 = vWorld.y / 1.8 + .012 * noise(vec3(vCloth.x * 1.4, 7., 7.));
    vec2 tie18 = vec2((fract(vCloth.x / 1.5 + .5) - .5) * 1.5, (fract(lift18) - .5) * 1.8);
    float run18 = noise(vec3(vCloth.x * 1.3, vWorld.y * .05, 12.)) * .6 + noise(vec3(vCloth.x * 5.2, vWorld.y * .16, 3.)) * .4;
    diffuseColor.rgb *= 1. - face18 * fade18 * (.5 * smoothstep(.035, .008, abs(abs(fract(lift18) - .5) - .5) * 1.8) + .75 * smoothstep(.045, .03, length(tie18)));
    diffuseColor.rgb *= mix(1., .8 + .4 * hash(vec3(floor(vCloth.x / 6.), floor(lift18), 2.)), face18);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .285, .25) * (.6 + dry18), .5 * face18 * smoothstep(.62, .72, run18) * smoothstep(-26., -15., vWorld.y)); // lime that has leached out
    // Algae follow the water down the wall in runs and tufts, and the tide leaves slime and barnacles at its foot.
    float tuft18 = noise(vWorld * vec3(3.1, 2.2, 3.1)) * .6 + noise(vWorld * vec3(11., 7., 11.)) * .4, high18 = vWorld.y + 5. * (run18 - .5);
    float weed18 = face18 * smoothstep(.53, .68, tuft18 * .34 + run18 * .56 + .3 * smoothstep(-15., -25.5, high18));
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.030, .040, .013), vec3(.082, .098, .024), smoothstep(.35, .75, tuft18)) * (.5 + dry18 * 2.6), weed18 * .85);
    float slime18 = face18 * smoothstep(-24.6, -25.6, vWorld.y + .8 * (tuft18 - .5)), shell18 = noise(vWorld * 17.);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.018, .020, .014), vec3(.21, .20, .17), smoothstep(.66, .78, shell18) * fade18), slime18 * .85);
    roughHere = mix(roughHere, .35, slime18);
    bumpN = normalize(bumpN + face18 * fade18 * max(weed18, slime18) * (vec3(tuft18, shell18, noise(vWorld * 9.)) - .5) * .9);
  }
  if (vCloth.x > 60. && vCloth.y < -2.9 && level18 < .5) {
    float mark = vWorld.y + 10.72 + .1 * noise(vWorld * 8.);
    diffuseColor.rgb *= mix(vec3(.29, .4, .28), vec3(1.), smoothstep(-.09, .04, mark));
  }
  roughHere = mix(roughHere, mix(.6, .13, film18), level18);
  // The low sun lies in the film of water.
  vec3 ray18 = normalize(vWorld - cameraPosition);
  float grazing18 = pow(1. - max(0., -dot(ray18, flatN)), 4.), towards18 = max(0., dot(normalize(ray18.xz), normalize(uSun.xz)));
  glowColor = uSunColor; glowing = level18 * film18 * grazing18 * towards18 * towards18 * 3. * min(1.6, tone.g * tone.g) * smoothstep(.38, .8, noise(vec3(vCloth.x * .5, vCloth.y * 1.1, 4.)) * .3 + noise(vec3(vCloth.x * 1.6, vCloth.y * 7., 2.)) * .35 + noise(vec3(vCloth.x * 6., vCloth.y * 26., 8.)) * .35) * sunThrough(vWorld, uSun);
#elif KIND == 20 // a hillside. vCloth.x says how open the spot is to the sky, and vCloth.y is half the woods on it, 1 on a far shore, or -1 on bare rock.
  #ifdef BANK // boxes know nothing of the land around them
    vec2 land20 = vec2(.72, .22);
  #else
    vec2 land20 = vCloth;
  #endif
  float drift20 = 0., far20 = step(.75, land20.y), steep20 = 1. - flatN.y + .28 * step(land20.y, -.5), broad20 = fbm(vSpot * .031 + 4.), tuft20 = noise(vSpot * vec3(.9, .5, .9)) * .6 + noise(vSpot * vec3(2.7, 1.2, 2.7)) * .4;
  float shore20 = smoothstep(-19., -25., vSpot.y + 5. * broad20) * step(vSpot.z, -470.);
  float rock20 = max(smoothstep(.30, .46, steep20 + (noise(vSpot * .2) - .5) * .4) * (1. - far20), shore20);
  vec3 stone20 = diffuseColor.rgb, green20 = vec3(0.);
  if (rock20 > .01) {
    stone20 *= mix(vec3(1.), vec3(1.12, .98, .80), smoothstep(.5, .75, broad20)) * (.7 + .6 * noise(vSpot * vec3(.16, .5, .16)));
    stone20 *= 1. - .7 * smoothstep(.08, .0, abs(noise(vSpot * vec3(.21, .07, .21) + 3.) - .5)) - .35 * smoothstep(.06, .0, abs(noise(vSpot * vec3(.5, .9, .5) + 8.) - .5));
    stone20 *= mix(1., .38, smoothstep(-25.2, -26.4, vSpot.y) * step(vSpot.z, -470.)); // the tide keeps it dark
  }
  if (far20 > .5) green20 = vec3(.045, .055, .028) * (.6 + 1.5 * smoothstep(.42, .6, fbm(vSpot * .02))); // on a far shore, woods are only a change of tone
  else if (rock20 < .99) {
    green20 = mix(vec3(.046, .056, .018), vec3(.115, .105, .042), smoothstep(.44, .68, broad20 + (tuft20 - .5) * .35)) * (.55 + .9 * tuft20);
    // Long grass bleaches in drifts, with short green turf between them.
    drift20 = driftAt(vSpot.xz) + .3 * (tuft20 - .5) - .6 * max(0., land20.y);
    green20 = mix(mix(green20, vec3(.070, .088, .024), .6), vec3(.150, .128, .045), smoothstep(.4, .75, drift20)) * (.62 + .76 * tuft20);
    green20 *= mix(1., .62, min(1., land20.y * 2.)); // shade under the trees
  }
  diffuseColor.rgb = mix(green20, stone20, rock20) * mix(.35, 1.15, land20.x);
  bumpN = normalize(mix(flatN + (vec3(tuft20, 0., broad20) - .5) * .7 * (1. - far20), bumpN, rock20));
  float close20 = 1. - smoothstep(9., 32., length(vViewPosition));
  if (close20 > 0.) {
    float grit = noise(vSpot * 94.), bed = noise(vSpot * 12.);
    // Roots and old blades between the tufts, and bare earth where the turf has worn through.
    vec3 thatch = mix(vec3(.088, .110, .030), vec3(.172, .142, .056), smoothstep(.4, .75, drift20 + .3 * (bed - .5)));
    vec3 earth = mix(vec3(.108, .072, .042), thatch, smoothstep(.02, .24, drift20 + .5 * (bed - .5)));
    // Dry leaves settle under the trees, catching light along their midribs.
    for (int i = 0; i < 2; i++) {
      vec2 fallen = vSpot.xz * (i > 0 ? 12.7 : 8.1) + float(i) * 3.7;
      float own = hash(vec3(floor(fallen), 7. + float(i))), turn = own * 86.;
      vec2 blade = fract(fallen) - .5 - .24 * (vec2(fract(own * 31.), fract(own * 53.)) - .5);
      blade = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * blade * (1. + .7 * fract(own * 17.));
      float outline = length(blade * vec2(1., 2. + 3.4 * abs(blade.x + .1))), litter = smoothstep(.34, .30, outline) * step(.86 - .56 * land20.y, fract(own * 7.));
      // Curled, so that one half catches the light, and browner the longer it has lain.
      vec3 dry = mix(vec3(.20, .105, .030), vec3(.060, .040, .022), smoothstep(.1, .75, fract(own * 91.))) * (blade.y > 0. ? 1.15 : .7) * (.8 + .4 * grit);
      earth = mix(earth * (1. - .4 * smoothstep(.46, .34, outline) * step(.86 - .56 * land20.y, fract(own * 7.))), dry, litter);
    }
    // Right by the feet, old blades lie matted over each other, and crumbs and pebbles lie loose in the bare earth.
    vec2 stir20 = vec2(0.);
    float feet20 = (1. - smoothstep(3.5, 9., away_)) * (1. - rock20);
    if (feet20 > 0.) {
      float grown = smoothstep(.02, .24, drift20 + .5 * (bed - .5));
      for (int i = 0; i < 3; i++) {
        float turn = float(i) * 1.13 + .4;
        vec2 lay = (mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * (vSpot.xz + .11 * sin(vSpot.zx * 4.1 + float(i) * 2.))) * vec2(8.5, 34.) + float(i) * 5.3;
        lay.x += .5 * hash(vec3(floor(lay.y), 3., float(i)));
        vec2 strand = fract(lay) - .5; float own = hash(vec3(floor(lay), 11. + float(i)));
        float bend20 = strand.y + (own - .5) * .4 + strand.x * (fract(own * 13.) - .5) * 1.1, straw = smoothstep(.2, .08, abs(bend20)) * smoothstep(.5, .3, abs(strand.x)) * step(.25, own) * feet20 * grown;
        earth *= 1. - .38 * smoothstep(.46, .2, abs(bend20)) * feet20 * grown;
        earth = mix(earth, mix(thatch * 1.6, vec3(.27, .215, .115), step(.6, fract(own * 29.)) * .8) * (.55 + .8 * fract(own * 7.)) * (1. - .5 * abs(strand.x)), straw);
      }
      for (int i = 0; i < 2; i++) {
        vec2 bits = vSpot.xz * (i > 0 ? 41. : 15.) + float(i) * 2.7; float own = hash(vec3(floor(bits), 23. + float(i)));
        vec2 off = fract(bits) - .5 - .3 * (vec2(fract(own * 17.), fract(own * 43.)) - .5);
        float wide = .08 + .3 * pow(fract(own * 71.), 2.), lump = smoothstep(wide, wide * .6, length(off * vec2(1., 1.2 + .5 * fract(own * 5.)))) * step(i > 0 ? .35 : .72, own) * feet20 * (1. - grown);
        earth *= 1. - .4 * smoothstep(wide * 1.7, wide, length(off + .06)) * step(i > 0 ? .35 : .72, own) * feet20 * (1. - grown);
        earth = mix(earth, (i > 0 ? vec3(.135, .088, .052) : vec3(.21, .195, .165)) * (.7 + .6 * fract(own * 9.)), lump);
        stir20 += off / wide * lump;
      }
    }
    vec3 soil = mix(earth * (.42 + 1.12 * grit), stone20 * (.86 + .28 * grit), rock20) * mix(.6, 1.15, land20.x);
    diffuseColor.rgb = mix(diffuseColor.rgb, soil, .74 * close20);
    // The ground lies in hummocks, darker in the dips between them. The screen tells which way they lean.
    vec3 right20 = dFdx(vSpot), up20 = dFdy(vSpot), r120 = cross(up20, flatN), r220 = cross(flatN, right20);
    float det20 = dot(right20, r120);
    vec3 lean20 = sign(det20) * (dFdx(tuft20) * r120 + dFdy(tuft20) * r220) / max(abs(det20), 1e-7);
    diffuseColor.rgb *= mix(1., .7 + .6 * tuft20, close20 * (1. - rock20));
    bumpN = normalize(bumpN - close20 * (1. - rock20) * clamp(lean20 * .22, -.6, .6) + close20 * (vec3(bed, grit, tuft20) - .5) * .5 + .7 * vec3(stir20.x, 0., stir20.y));
  }
#elif KIND == 21 // foliage seen from afar. Leaves gather in clumps with shade between them, and break up the edge.
  float clump21 = noise(vSpot * 1.15), spray21 = noise(vSpot * 3.1 + 5.), away21 = length(vViewPosition);
  float leaf21 = away21 > 220. ? .5 : mix(noise(vSpot * 6.5), .5, smoothstep(90., 220., away21)), tuft21 = clump21 * .36 + spray21 * .34 + leaf21 * .3;
  float edge21 = abs(dot(worldFlat, normalize(cameraPosition - vWorld)));
  if (away21 < 85.) {
    float detail21 = (noise(vSpot * 18.) - .5) * (1. - smoothstep(44., 85., away21));
    tuft21 += detail21 * .62;
    #ifndef NO_DISCARD
      if (tuft21 < .29 || edge21 < .36 + detail21 * .84) discard;
    #endif
  }
  #ifndef NO_DISCARD
    if (edge21 < (tuft21 - .3) * .95) discard;
  #endif
  float tree21 = fract(vOne * 23.);
  diffuseColor.rgb *= mix(vec3(.72, .9, .85), vec3(1.45, 1.22, .75), tree21 * tree21) * (.12 + 1.75 * tuft21) * mix(.32, 1.12, smoothstep(-.7, .75, flatN.y));
  bumpN = normalize(flatN + (vec3(spray21, leaf21, clump21) - .5) * 1.9);
#elif KIND == 40 // the leaves deep in a crown, seen in the gaps between those in front
  vec2 at40 = abs(flatN.y) > .6 ? vSpot.xz : vec2(along, vSpot.y);
  float tone40 = .22, sharp40 = 1. - smoothstep(.02, .07, fwidth(at40.x) + fwidth(at40.y));
  for (int k = 0; k < 3; k++) {
    vec2 q = at40 / .15 + float(k) * vec2(.37, .61), cell = floor(q); q = fract(q) - .5;
    float own = hash(vec3(cell, float(k) + vOne * 9.)), turn = own * 6.283;
    q = vec2(q.x * cos(turn) + q.y * sin(turn), q.y * cos(turn) - q.x * sin(turn));
    float blade = .23 * (1. - q.x * q.x * 4.6) - abs(q.y);
    tone40 = mix(tone40, (.7 + 2.4 * fract(own * 31.)) * (q.y > 0. ? 1. : .72) * (.75 + .25 * smoothstep(.0, .02, abs(q.y))), smoothstep(0., .03, blade) * step(.2, fract(own * 17.)));
  }
  #ifndef NO_DISCARD
    if (tone40 < .3 && sharp40 > .5 && abs(dot(worldFlat, normalize(cameraPosition - vWorld))) < .62) discard;
  #endif
  diffuseColor.rgb *= mix(1., tone40, sharp40) * mix(.7, 1.25, smoothstep(-.6, .8, flatN.y));
#elif KIND == 13 // dressed stone in courses, or flags on the ground. Each block has a tone of its own.
  vec2 at13 = abs(flatN.y) > .6 ? vSpot.zx : vec2(along, vSpot.y), size13 = abs(flatN.y) > .6 ? vec2(1.5, 1.05) : vec2(1.06, .5);
  float soft13 = max(fwidth(at13.x) + fwidth(at13.y), .004), row13 = floor(at13.y / size13.y);
  at13.x += size13.x * (.5 * mod(row13, 2.) + .22 * hash(vec3(row13, 2., 7.)));
  vec2 block13 = vec2(floor(at13.x / size13.x), row13), in13 = (fract(at13 / size13) - .5) * size13;
  float tone13 = hash(vec3(block13, 5.)), worn13 = noise(vSpot * 9.) * .5 + noise(vSpot * 27.) * .5;
  float gap13 = min(size13.x * .5 - abs(in13.x), size13.y * .5 - abs(in13.y)) - .012 * worn13;
  float seam13 = abs(flatN.y) > .6 ? .012 : .006, joint13 = smoothstep(seam13 + soft13, seam13, gap13) * min(1., 4.5 * seam13 / soft13), rim13 = smoothstep(.05, .01, gap13) * (1. - joint13);
  diffuseColor.rgb *= (.87 + .26 * tone13) * mix(vec3(.97, 1., 1.02), vec3(1.05, 1., .93), fract(tone13 * 13.)) * (.80 + .40 * worn13);
  diffuseColor.rgb *= mix(1., abs(flatN.y) > .6 ? .38 : .46, joint13) * (1. + .16 * rim13 * worn13);
  diffuseColor.rgb *= 1. - .35 * smoothstep(.66, .78, noise(vSpot * 5.) * .6 + worn13 * .4);
  bumpN = normalize(bumpN + (worn13 - .5) * .1);
  // No two flags lie quite level, so each gives back its own piece of a reflection.
  vec3 lean13 = abs(flatN.y) > .6 ? vec3(fract(tone13 * 7.) - .5, 0., fract(tone13 * 31.) - .5) * .045 + vec3(noise(vSpot * 3.1) - .5, 0., noise(vSpot * 3.1 + 9.) - .5) * .018 : vec3(0.);
  bumpN = normalize(bumpN + lean13);
  roughHere = mix(roughHere, roughHere * (.8 + .4 * tone13), .7);
#elif KIND == 14 // the back wall of a lit room, brightest by its lamp
  glowing *= (.28 + 1.25 * exp(-3.2 * length((vCloth - vec2(.5, .72)) * vec2(1., .8)))) * (.75 + .5 * noise(vSpot * vec3(5., 1.3, 5.)));
#elif KIND == 15 // sand that the tide has left in ripples
  float bend15 = fbm(vWorld * .35) * 9. + noise(vWorld * 1.7) * 1.6, wave15 = vWorld.z * 13. + vWorld.x * 3.5 + bend15 * 2.;
  float fade15 = smoothstep(55., 12., length(vViewPosition)) * smoothstep(.25, .6, noise(vWorld * .22 + 9.));
  // The current turns the ripples from bank to bank, two sets meet and fork, and in between the mud lies smooth.
  float turn15 = fbm(vec3(vWorld.xz * .11, 31.)), calm15 = fbm(vec3(vWorld.xz * .34, 37.));
  wave15 += (turn15 - .5) * 46. + 1.9 * sin(vWorld.x * 2.3 + bend15) * smoothstep(.46, .6, turn15);
  fade15 *= mix(.12, 1.25, smoothstep(.38, .58, calm15));
  bumpN = normalize(bumpN + vec3(.26, 0., .97) * cos(wave15) * .17 * fade15);
  diffuseColor.rgb *= (1. + .13 * sin(wave15) * fade15) * (.72 + .56 * fbm(vWorld * .9 + 5.));
  float near15 = smoothstep(12., 3., away_), grain15 = noise(vWorld * 90.), shell15 = hash(floor(vWorld * vec3(24., 0., 24.)) + 3.);
  diffuseColor.rgb *= 1. + near15 * (.7 * grain15 - .35);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.045), vec3(.42, .38, .32), fract(shell15 * 91.)), near15 * step(.985, shell15) * smoothstep(.4, .3, length(fract(vWorld.xz * 24.) - .5)));
  if (near15 > 0. && flatN.y > .5) {
    // Dark silt settles in the troughs. Pebbles lie in drifts, each with a wet hollow around it, and worms leave coils of sand.
    float trough15 = smoothstep(.2, -.9, sin(wave15)) * fade15, drift15 = smoothstep(.5, .68, fbm(vec3(vWorld.xz * .6, 17.)));
    diffuseColor.rgb *= mix(vec3(1.), vec3(.60, .62, .62), trough15 * (.5 + .5 * noise(vWorld * 7.)) * near15);
    for (int i = 0; i < 2; i++) {
      float size = i == 0 ? 3.1 : 9.; vec2 at = vWorld.xz * size + float(i) * 7.3, cell = floor(at); vec3 seed = vec3(cell, 40. + float(i));
      float pick = hash(seed), kind = fract(pick * 57.);
      if (pick > mix(.90, .42, drift15) + .06 * float(1 - i)) {
        vec2 d = fract(at) - .3 - .4 * vec2(fract(pick * 131.), fract(pick * 311.)); float turn = pick * 91.;
        d = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * d * vec2(1., 1.2 + kind); float r = length(d) + .05 * noise(vec3(d * 9., pick * 40.)), wide = .10 + .13 * fract(pick * 17.);
        bool coil = i == 1 && kind > .72;
        float on = smoothstep(wide, wide - .05, r) * near15;
        diffuseColor.rgb *= 1. - .5 * smoothstep(wide + .13, wide, r) * (1. - on) * near15;
        diffuseColor.rgb = mix(diffuseColor.rgb, coil ? diffuseColor.rgb * (.8 + .5 * sin(r * 90.)) : mix(vec3(.085, .088, .092), vec3(.27, .24, .20), kind) * (.75 + .5 * noise(vec3(d * 30., pick))), on);
        bumpN = normalize(mix(bumpN, normalize(vec3(0., 1., 0.) + vec3(d.x, 0., d.y) / wide * .9), on * .8));
      }
    }
  }
#elif KIND == 35 // broken stone, each piece with its own tint and tilt
  float near35 = smoothstep(290., 85., away_ / (uTile * .07)) * smoothstep(.5, .8, flatN.y);
  if (near35 > 0.) {
    vec2 at35 = vWorld.xz / (uTile * .07) + 1.1 * vec2(noise(vWorld * 19.), noise(vWorld * 19. + 5.)), cell35 = floor(at35), off35 = vec2(0.), stone35 = cell35; float first35 = 9., second35 = 9.;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
      vec2 c = cell35 + vec2(i, j), d = c + .15 + .7 * vec2(hash(vec3(c, 3.)), hash(vec3(c, 7.))) - at35;
      float far = max(abs(d.x * .8 + d.y * .6), abs(d.y * .8 - d.x * .6)) * .6 + length(d) * .5;
      if (far < first35) { second35 = first35; first35 = far; off35 = d; stone35 = c; } else second35 = min(second35, far);
    }
    float tint35 = hash(vec3(stone35, 11.)), gap35 = smoothstep(.02, .26, second35 - first35);
    vec2 tilt35 = vec2(hash(vec3(stone35, 13.)), hash(vec3(stone35, 17.))) - .5;
    bumpN = normalize(bumpN + vec3(tilt35.x * 1.5 - off35.x * .7, 0., tilt35.y * 1.5 - off35.y * .7) * near35);
    diffuseColor.rgb *= mix(vec3(1.), mix(vec3(1.), vec3(1.14, .98, .84), step(.8, fract(tint35 * 23.))) * (.62 + .9 * tint35) * (.12 + 1.05 * gap35), near35);
    // Where people walk, the stones have sunk into their own dust. Elsewhere they lie loose, and dark ones gather.
    float way35 = fbm(vec3(vWorld.xz * .23, 6.)) + .10 * (noise(vWorld * 7.) - .5), sunk35 = smoothstep(.50, .62, way35) * near35;
    vec3 dust35 = diffuse * (.62 + .30 * noise(vWorld * 90.) + .16 * noise(vWorld * 23.));
    diffuseColor.rgb = mix(diffuseColor.rgb * mix(1., .74, smoothstep(.46, .34, way35)), dust35, sunk35 * smoothstep(.95, .25, tint35 * gap35 + .25 * (1. - sunk35)));
    bumpN = normalize(mix(bumpN, flatN, .6 * sunk35));
  }
#elif KIND == 36 // turned earth: clods, crumbs, small stones and what the trees have dropped
  float near36 = smoothstep(16., 4., away_) * smoothstep(.5, .8, flatN.y), clod36 = fbm(vWorld * 6.);
  diffuseColor.rgb *= .5 + 1. * clod36;
  if (near36 > 0.) {
    vec3 a36 = vWorld * 13., b36 = vWorld * 41.;
    float crumb36 = noise(b36);
    bumpN = normalize(bumpN + near36 * (vec3(noise(a36) - .5, 0., noise(a36 + 9.) - .5) * 1.5 + vec3(crumb36 - .5, 0., noise(b36 + 9.) - .5) * 1.1));
    diffuseColor.rgb *= mix(1., .45 + 1.1 * crumb36, near36);
    for (int i = 0; i < 2; i++) {
      vec2 at36 = vWorld.xz / (i > 0 ? .19 : .11) + float(i) * 7.3, cell36 = floor(at36); float seed36 = hash(vec3(cell36, 5. + float(i))), turn36 = seed36 * 97.;
      vec2 d36 = fract(at36) - .3 - .4 * vec2(fract(seed36 * 13.), fract(seed36 * 29.)); d36 = mat2(cos(turn36), sin(turn36), -sin(turn36), cos(turn36)) * d36;
      float leaf36 = i > 0 ? step(seed36, .3) * smoothstep(.02, -.02, abs(d36.y) - .13 * (1. - d36.x * d36.x * 11.)) : step(seed36, .14) * smoothstep(.17, .14, length(d36 * vec2(1., 1.4)));
      vec3 tint36 = i > 0 ? mix(vec3(.17, .095, .025), vec3(.075, .062, .02), fract(seed36 * 53.)) * (.7 + .5 * smoothstep(.0, .03, abs(d36.y))) : vec3(.15, .135, .115) * (.6 + 2. * seed36 * 3.);
      diffuseColor.rgb = mix(diffuseColor.rgb, tint36, leaf36 * near36);
      bumpN = normalize(mix(bumpN, normalize(flatN + vec3(d36.x, 0., d36.y) * 1.2), leaf36 * near36 * .8));
    }
  }
#elif KIND == 25 // a house in the lower city
${HOUSE_WALL}
#elif KIND == 26
${SLATES}
#elif KIND == 42
${ROOFLIGHT}
#elif KIND == 32 // the skin of a train: dust from below, soot from above, and a film that rain has drawn into lines
  float high32 = vSpot.y, dust32 = fbm(vSpot * vec3(2.6, 1.1, .55)), film32 = noise(vec3(along * 9., vSpot.y * .5, 3.)) * .6 + noise(vec3(along * 31., vSpot.y * 1.3, 8.)) * .4;
  float low32 = smoothstep(1.75, .7, high32 + (dust32 - .5) * 1.3) * upright, top32 = smoothstep(.55, .95, flatN.y) * smoothstep(3., 3.4, high32);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.052, .040, .032), low32 * .72);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.030, .029, .028), top32 * smoothstep(.35, .7, dust32) * .6);
  diffuseColor.rgb *= 1. - .22 * smoothstep(.45, .75, film32) * upright;
  roughHere = mix(roughHere + .16 * smoothstep(.4, .7, dust32), .82, max(low32 * .8, top32 * .4)); metalHere *= 1. - .8 * low32;
#elif KIND == 39 // a ship's deck: caulked planks along the ship, with plugs over the bolts, and gray where the crew walks
  if (flatN.y > .7) {
    float soft39 = fwidth(vSpot.x) + fwidth(vSpot.z), near39 = smoothstep(.07, .012, soft39);
    float row39 = floor(vSpot.z / .15), in39 = fract(vSpot.z / .15) * .15, long39 = 5.4, run39 = vSpot.x + long39 * fract(row39 * .4 + .1 * hash(vec3(row39, 7., 1.)));
    float own39 = hash(vec3(row39, floor(run39 / long39), 4.)), end39 = fract(run39 / long39) * long39; end39 = min(end39, long39 - end39);
    float grain39 = noise(vec3(vSpot.x * 2.2 + own39 * 40., 3., vSpot.z * 62.)) * .6 + noise(vec3(vSpot.x * 9., own39 * 9., vSpot.z * 170.)) * .4 * near39 + .2 * (1. - near39);
    float wide39 = fbm(vec3(vSpot.xz * vec2(.22, .5), 21.)), spots39 = noise(vec3(vSpot.xz * 1.7, 5.));
    vec3 wood39 = mix(vec3(.118, .074, .045), vec3(.205, .142, .092), own39) * (.62 + .76 * grain39);
    // Feet and salt have bleached the ways along the ship. Beside them the oil still sits in the wood.
    float gray39 = smoothstep(.40, .64, wide39 + .10 * (own39 - .5) + .12 * (spots39 - .5));
    wood39 = mix(wood39, vec3(.172, .158, .138) * (.62 + .76 * grain39) * (.86 + .28 * own39), gray39 * .8);
    wood39 *= mix(1., .62, smoothstep(.62, .74, noise(vec3(vSpot.xz * vec2(.7, 1.3), 40.))));
    roughHere = mix(.58, .82, gray39);
    // A plug of end grain covers every bolt. They stand in pairs at the ends, and over each beam.
    float beam39 = mod(vSpot.x + .45, .9) - .45; vec2 plug39 = vec2(end39 < .3 ? end39 - .11 : beam39, abs(in39 - .075) - .034);
    float round39 = smoothstep(.013 + soft39, .013 - soft39, length(plug39)) * near39;
    wood39 *= mix(1., .6 + .5 * hash(vec3(row39, floor(vSpot.x / .9 + .5), 9.)), round39);
    // Pitch fills the seams. It has run over here and there, and cracked open elsewhere.
    float seam39 = min(min(in39, .15 - in39), end39), over39 = .0045 + .006 * smoothstep(.62, .8, noise(vec3(vSpot.x * 3.1, row39, 2.)));
    float pitch39 = smoothstep(over39 + soft39 * .7, over39 - soft39 * .4, seam39) * mix(.42, 1., near39);
    wood39 = mix(wood39, vec3(.016, .015, .015), pitch39); roughHere = mix(roughHere, .38, pitch39);
    diffuseColor.rgb = wood39;
    bumpN = normalize(flatN + (bumpN - flatN) * .5 + near39 * vec3(0., 0., 1.) * ((own39 - .5) * .05 + .5 * smoothstep(.018, .006, seam39) * sign(in39 - .075)));
  }
#elif KIND == 33 // cells under glass, with the leads between them
  vec2 at33 = vec2(vSpot.z, vSpot.x) / .152, cell33 = abs(fract(at33) - .5); float soft33 = fwidth(at33.x) + fwidth(at33.y);
  float gap33 = smoothstep(.47 - soft33, .47 + soft33, max(cell33.x, cell33.y)) + smoothstep(.86, .9, cell33.x + cell33.y), lead33 = smoothstep(.035 + soft33, .02, abs(cell33.y - .22)) * smoothstep(.5, .1, soft33);
  diffuseColor.rgb *= .75 + .5 * hash(vec3(floor(at33), 4.));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .33, .30), clamp(gap33 * .2 + lead33 * .22, 0., 1.));
  roughHere += .25 * smoothstep(.45, .75, fbm(vSpot * vec3(3., 3., 1.2)));
#endif

#ifdef CATCH // the rail Pom looks at catches the light
  glowColor = vec3(1., .55, .22); glowing += smoothstep(9., 0., distance(vWorld.xz, uCatch)) * uLure * .9;
#endif

// Where a wall meets the ground, rain splashes dirt up on it, moss holds on to the damp, and a dark joint is left.
#if !defined(OWN_SPACE) && !defined(HELD) && !defined(GLASS) && KIND != 7 && KIND != 8 && KIND != 15 && KIND != 17 && KIND != 19 && KIND != 20 && KIND != 21 && KIND != 30 && KIND != 31
  float wall_ = (1. - smoothstep(.3, .6, abs(flatN.y))) * smoothstep(60., 35., away_) * step(glowing, .01);
  #ifdef TRODDEN
  const float ledge_ = 0.;
  #else
  float ledge_ = smoothstep(.6, .9, flatN.y) * smoothstep(60., 35., away_) * step(glowing, .01);
  #endif
  if (ledge_ > 0. && vWorld.y < 0.) {
    // Low ledges, such as the plinth of a pier, hold what the wind and the wheels throw up.
    float over_ = overGround(vWorld);
    vec4 foot_ = wearAt(vWorld, wearDx, wearDz);
    float lies_ = ledge_ * smoothstep(1.3, .5, over_) * smoothstep(-.2, .1, over_) * smoothstep(.25, .62, noise(vSpot * 2.1) * .5 + noise(vSpot * 19.) * .25 + .5 * foot_.r);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.052, .047, .040) * (.5 + noise(vSpot * 53.)), lies_ * .82);
    roughHere = mix(roughHere, .95, lies_);
  }
  if (wall_ > 0.) {
    float over_ = overGround(vWorld + worldFlat * .45);
    if (over_ > -.3 && over_ < 1.5) {
      // What lies on the ground beside it climbs the wall. The map ends between the two cities, where the damp is even.
      vec3 beside_ = vWorld + worldFlat * .3;
      vec4 foot_ = charted(beside_) ? wearAt(beside_, wearDx, wearDz) : vec4(.45, 0., .4, 0.);
      float rag_ = noise(vSpot * 1.9 + 7.) * .6 + noise(vSpot * 8.3) * .4 - .5, high_ = max(0., over_);
      bool below_ = vWorld.y < 0.;
      float splash_ = smoothstep(1., .1, high_ / (.12 + .85 * foot_.r + .3 * foot_.b) + .9 * rag_) * smoothstep(0., .25, foot_.r + foot_.b);
      float moss_ = smoothstep(.7, .1, high_ / (.1 + .5 * foot_.b) + 1.2 * rag_) * smoothstep(.2, .5, foot_.b) * (1. - foot_.g);
      float crust_ = smoothstep(.16, .02, high_ - .22 * foot_.r * (1. + rag_) + .05) * smoothstep(.1, .5, foot_.r) * (1. - .7 * foot_.g);
      vec3 mud_ = below_ ? vec3(.058, .053, .046) : vec3(.27, .235, .165);
      diffuseColor.rgb *= mix(vec3(1.), below_ ? vec3(.46, .42, .35) : vec3(.66, .58, .46), splash_ * wall_ * .85);
      diffuseColor.rgb = mix(diffuseColor.rgb, below_ ? vec3(.034, .044, .017) : vec3(.080, .092, .034), moss_ * wall_ * .7);
      diffuseColor.rgb = mix(diffuseColor.rgb, mud_ * (.75 + .6 * rag_), crust_ * wall_ * .85);
      diffuseColor.rgb *= 1. - .55 * wall_ * foot_.a * step(vWorld.y, 0.) * smoothstep(.9, .1, high_ + .8 * rag_);
      #ifndef HANDLED
      // Where many pass close to a wall or a corner, their hands and shoulders leave it greasy and smooth: darker on pale walls, paler on dark ones.
      float rub_ = smoothstep(.32, .08, abs(over_ - 1.08 + .3 * rag_)) * smoothstep(.35, .7, foot_.g) * smoothstep(-.3, .05, rag_) * wall_;
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.150, .120, .090), diffuseColor.rgb * .45, smoothstep(.05, .11, dot(diffuseColor.rgb, vec3(.33)))), .75 * rub_); roughHere -= .35 * rub_;
      #endif
      float dirty_ = max(max(splash_ * .5, moss_), crust_) * wall_;
      #ifdef HANDLED
        // Boots scuff a door along its foot, and hands leave it dark and smooth around the latch.
        float kick_ = smoothstep(.42, .1, over_ + .5 * rag_) * smoothstep(-.12, .1, rag_ + .3 * foot_.g), hand_ = smoothstep(.34, .04, abs(over_ - 1.05)) * smoothstep(-.3, .2, rag_);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.105, .080, .056) * tone, kick_ * wall_ * .75);
        diffuseColor.rgb *= 1. - .38 * hand_ * wall_; roughHere -= .16 * hand_ * wall_;
      #endif
      roughHere = mix(roughHere, .95, dirty_); metalHere *= 1. - .8 * dirty_;
    }
  }
#endif

// Rain darkens, smooths, and stands in the low spots.
#if KIND != 8 && KIND != 17 && KIND != 30
  #if KIND == 44 || KIND == 43 && defined(COVER)
  float level = 0.; // blades and leaves are lit as if they lay flat, but no water stands on them
  #else
  float level = smoothstep(.75, .97, flatN.y);
  #endif
  #ifdef HELD
    diffuseColor.rgb *= mix(1., .78, wetness); roughHere = mix(roughHere, roughHere * .55, wetness);
  #else
  #if KIND == 0 || KIND == 15 || KIND == 20
    float tide = vWorld.y - ${WATER.toFixed(1)};
    if (tide < 1.55 && vWorld.z < -424.) {
      float stain = noise(vWorld * 3.) + .35 * noise(vWorld * 19.);
      float line = tide + .37 * stain - 1.04;
      diffuseColor.rgb *= mix(vec3(.32, .41, .27), vec3(1.), smoothstep(-.18, .04, line));
      diffuseColor.rgb += vec3(.09, .085, .067) * smoothstep(.09, .01, abs(line)) * stain;
      roughHere *= mix(.48, 1., smoothstep(-.46, 0., line));
    }
  #endif
  #if defined(TRODDEN) || KIND == 28
    float puddle = pool;
  #elif KIND == 18
    float puddle = level * film18 * .8;
  #elif KIND == 4 || KIND == 7 || KIND == 20 || KIND == 21 || KIND == 31
    float puddle = 0.;
  #elif KIND == 15
    // The ebb stands in wide pools, and in the troughs between the ripples around them.
    float puddle = away_ > 350. ? 0. : smoothstep(.972, .994, flatN.y) * smoothstep(.55, .62, fbm(vec3(vWorld.xz * .16, 2.)) - .055 * cos(wave15 + 1.2) * fade15);
  #else
    float puddle = 0.;
    if (level > 0. && wetness > .05 && away_ < 350.) {
      // Small puddles under an open sky and wide ones elsewhere. One kind fades into the other, since a pattern that changed its scale would race across the ground.
      float dry = (wetness - .5) * .1;
      if (uOpen < 1.) puddle = (1. - uOpen) * smoothstep(.50, .62, fbm(vec3(vWorld.xz * .21, 2.)) + dry);
      if (uOpen > 0.) puddle += uOpen * smoothstep(.50, .62, fbm(vec3(vWorld.xz * .8, 2.)) + dry - .085);
      puddle *= level;
    }
  #endif
    #if KIND == 0
    // Swimmers splash the stone around the pool. It dries from the outside in.
    if (level > 0. && uPoolGlass.y > 0. && abs(vWorld.y - uPoolGlass.x - 3.05) < .08) {
      vec2 far_ = max(max(uPool.xy + vec2(0., 1.25) - vWorld.xz, vWorld.xz - uPool.zw + vec2(0., 1.25)), 0.);
      float splash_ = smoothstep(.12, -.1, max(far_.x, far_.y) - 2.7 * noise(vec3(vWorld.xz * 1.1, 5.)) + .55 + .5 * noise(vec3(vWorld.xz * 5., 7.)));
      wetness = max(wetness, splash_ * .9); puddle = max(puddle, level * splash_ * smoothstep(.55, .7, noise(vec3(vWorld.xz * 2.1, 2.))));
    }
    #endif
    float damp = min(1., wetness) * mix(max(.55, min(1., uSoaked)), 1., level);
    diffuseColor.rgb *= mix(1., KIND == 31 ? .82 : .55, damp * (1. - metalHere) * step(KIND == 18 ? 0. : glowing, .01));
    roughHere = mix(roughHere, roughHere * (KIND == 31 ? .85 : .6), damp);
    standing = KIND == 4 || KIND == 7 || KIND == 20 || KIND == 21 || KIND == 31 ? 0. : max(pooled, puddle * smoothstep(.05, .6, wetness) * (1. - uOpen * smoothstep(300., 700., away_)));
    #if KIND == 13
      standing *= .5 * (1. - joint13) * (1. - .5 * rim13);
    #endif
    #if KIND == 39
      // A deck is cambered and drains, so only a film stays, and longer on the planks that have worn hollow.
      standing *= .08 + .34 * hash(vec3(floor(vSpot.z / .15), 3., 3.));
    #endif
    // A low sun over open ground draws long glints in standing water.
    roughHere = mix(roughHere, mix(.05, .36, uOpen), standing);
    bumpN = normalize(mix(bumpN, flatN, standing * .92));
    // Drops ring out where water stands.
    if (falling * standing > .02 && away_ < 40. && KIND != 31) {
      vec2 cell_ = vWorld.xz * 3.4; vec2 id_ = floor(cell_);
      float h_ = hash(vec3(id_, 4.)), beat_ = uTime * (1.1 + .65 * h_) + h_ * 11., age_ = fract(beat_), turn_ = floor(beat_);
      vec2 center_ = .24 + .52 * vec2(hash(vec3(id_, turn_ + 2.)), hash(vec3(id_, turn_ + 9.)));
      vec2 off_ = fract(cell_) - center_; float r_ = length(off_), wave_ = r_ - age_ * .44;
      float crest_ = sin(wave_ * 55.) * smoothstep(.075, .0, abs(wave_)) * (1. - age_);
      bumpN = normalize(bumpN + vec3(off_.x, 0., off_.y) / max(r_, 1e-3) * crest_ * .16 * falling * smoothstep(.04, .32, standing) * step(.32, hash(vec3(id_, turn_ + 5.))));
    }
    wetHere = KIND == 4 || KIND == 7 || KIND == 20 || KIND == 21 || KIND == 31 ? 0. : level * max(pooled * .8, min(1., wetness) * mix(mix(.12, .25, uOpen), 1., standing));
    #if defined(TRODDEN) || KIND == 28
      // Silt and moss drink the rain. They darken and get a soft gloss, but mirror nothing.
      wetHere *= 1. - .75 * dull * (1. - standing); roughHere = mix(roughHere, mix(.93, .62, damp), .85 * dull * (1. - standing));
    #endif
    #if KIND == 15
      wetHere *= mix(.05, 1., standing); roughHere = mix(max(roughHere, .62), roughHere, standing);
    #endif
    #if KIND == 13
      wetHere = level * min(1., wetness) * (.45 + .55 * tone13) * (1. - .8 * joint13); bumpN = normalize(bumpN + lean13);
    #elif KIND == 34
      roughHere = mix(roughHere, .46, damp * .9);
      wetHere = max(wetHere, damp * smoothstep(.05, .7, flatN.y) * .55);
    #endif
  #endif
#endif
`;

/** The nearest lamps light the scene through the same equations as everything else. */
const LAMPLIGHT = /* glsl */ `
vec3 toLamps_ = vWorld - uLampBounds.xyz;
if (uLampPower > 0. && dot(toLamps_, toLamps_) < uLampBounds.w) {
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 to = uLamp[i].xyz - vWorld; float d2 = dot(to, to), reach = uLamp[i].w;
    if (d2 > reach * reach) continue;
    float fall = 1. - d2 / (reach * reach);
    directLight.direction = normalize((viewMatrix * vec4(to, 0.)).xyz);
    directLight.color = uLampColor[i] * uLampPower * fall * fall * 26. / (d2 + 1.6);
    directLight.visible = true;
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    #if KIND == 34
      float through_ = .25 + .75 * max(0., -dot(geometryNormal, directLight.direction));
      reflectedLight.directDiffuse += pow(max(diffuseColor.rgb, vec3(.02)), vec3(.75)) * directLight.color * through_ * .9;
    #endif
  }
}
#ifdef WARM
  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1., .54, .18) * (vWarm * 2.4 * uLampPower);
#endif
#if !defined(HELD) && KIND != 7 && KIND != 17 && KIND != 19 && KIND != 20 && KIND != 21 && KIND != 30
if (vWorld.y < -12.) {
  vec2 cuv_ = vec2((vWorld.x + 136.) * .00367647, (vWorld.z + 472.) * .00154321);
  if (cuv_.x > 0. && cuv_.x < 1. && cuv_.y > 0. && cuv_.y < 1.) {
    vec4 cl_ = textureLod(uCityLight, cuv_, 0.);
    if (cl_.a > .005) {
      float cy_ = -24. + ((cl_.a * 255. - 2.) * .0948617);
      float vt_ = max(0., 1. - abs(vWorld.y - cy_) * .17);
      float face_ = .46 + .54 * smoothstep(-.6, .8, worldFlat.y);
      reflectedLight.directDiffuse += diffuseColor.rgb * cl_.rgb * (2.6 * uLampPower * vt_ * vt_ * face_);
    }
  }
}
#endif
`;

/** The light of the sky, on its way from one weather to the next. */
const TWO_SKIES = `
uniform samplerCube uNextLight; uniform float uBlend;
vec4 skies(samplerCube now, vec3 d, float blur) {
  vec4 light = uBlend < 1. ? textureLod(now, d, blur) : vec4(0.);
  return uBlend > 0. ? mix(light, textureLod(uNextLight, d, blur), uBlend) : light;
}
${THREE.ShaderChunk.envmap_physical_pars_fragment.replaceAll("textureLod( envMap,", "skies( envMap,")}`;

/** Leaves are so rough that what they mirror is the even light around them, which is known already. */
const SKY_ON_LEAVES = THREE.ShaderChunk.lights_fragment_maps.replace("vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );", `
#if KIND == 7 || KIND == 21
  vec3 iblRadiance = irradiance * RECIPROCAL_PI;
#else
  vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
#endif`);
const SKY_SHARE = /* glsl */ `
float open_ = skyOpen(vWorld.y);
#ifndef HELD
  if (uPoolGlass.y > 0. && vWorld.y < uPoolGlass.x) { vec2 in_ = min(vWorld.xz - uPool.xy, uPool.zw - vWorld.xz); open_ *= 1. - .3 * smoothstep(-2., 5., min(in_.x + 3., in_.y)); }
#endif
#ifndef HELD
  open_ *= mix(.55, 1., smoothstep(-1., .6, worldFlat.y)); // undersides see little of the sky
#endif
irradiance *= open_ * uFill; radiance *= open_ * open_;
float shut_ = 0.;
#if KIND != 7 && KIND != 19 && KIND != 20 && KIND != 21 && KIND != 30 // what grows, and the sea, lie open
  float near_ = smoothstep(170., 110., away_);
  if (near_ > 0.) { shut_ = sheltered(vWorld + worldFlat * .6); shut_ *= shut_ * near_ * (1. - smoothstep(0., 3., hall_)); }
#endif
irradiance *= 1. - .8 * shut_; radiance *= 1. - .92 * shut_;
#if !defined(HELD) && KIND != 17 && KIND != 30
{
  // Below the steam, keep shadows in a cool slate-teal tone where brick and stone stay legible, leaving the solar city above untouched.
  float underSky_ = smoothstep(STEAM + 2., STEAM - 12., vWorld.y);
  if (underSky_ > 0.) {
    float skyDir_ = .48 + .52 * smoothstep(-.8, .9, worldFlat.y);
    vec3 coolShadow_ = vec3(.14, .23, .31) * skyDir_ * (1. - .34 * shut_) * mix(1., .42, uOpen);
    irradiance = max(irradiance, coolShadow_ * underSky_);
    radiance = max(radiance, coolShadow_ * .28 * underSky_);
  }
}
#endif
#if !defined(HELD) && KIND != 7 && KIND != 21
  // Inside a hall only what faces the opening mirrors the sky, and the city outside hides most of that.
  if (hall_ > 0.) {
    vec3 ray_ = reflect(normalize(vWorld - cameraPosition), worldFlat);
    float leaves_ = dot(ray_.xz, uHallOut.xy);
    float free_ = leaves_ <= 0. ? 0. : smoothstep(uHall.w, uHall.w - 4., vWorld.y - uHall.y + ray_.y * hall_ / leaves_);
    float deep_ = smoothstep(0., 3., hall_);
    irradiance *= mix(1., .55, deep_);
    radiance *= mix(1., mix(.08, .26, free_), deep_);
    wetHere *= mix(1., .6, deep_); // the painter lays the sky on what is wet
  }
#endif
#if KIND == 17 || KIND == 30
  // The backs of the waves hide most of the pale sky near the horizon, and each glint of the sun stays small.
  radiance = mix(radiance, vec3(dot(radiance, vec3(.33))) * vec3(.68, .98, 1.), .6) * .72;
  #if KIND == 30
    irradiance *= 1. + .3 * foam30; // foam scatters light from all around
    radiance *= mix(1., .55, high30) * (1. - .6 * maw30); // steep waves lean away from the pale sky
  #endif
  // The gold lies in a path below the sun.
  float under17 = pow(max(0., dot(normalize(vWorld.xz - cameraPosition.xz), normalize(uSun.xz))), 70.);
  reflectedLight.directSpecular *= mix(.12, 1.8, under17) * vec3(4.4, 2.7, .85) / (1. + 2.6 * dot(reflectedLight.directSpecular, vec3(.33)));
#elif KIND == 18
  reflectedLight.directSpecular /= 1. + 1.4 * dot(reflectedLight.directSpecular, vec3(.33));
#endif
#if KIND == 21
  // Leaves at the edge of a crown glow when the sun stands behind them.
  float behind_ = dot(normalize(vWorld - cameraPosition), uSun);
  if (behind_ > .35) reflectedLight.directDiffuse += diffuseColor.rgb * uSunColor * sunThrough(vWorld, uSun) * pow(behind_, 4.) * smoothstep(-.3, .8, worldFlat.y) * .3;
#endif
#ifndef HELD
  if (uPoolGlass.y > 0. && wetHere > .02 && vWorld.y < uPoolGlass.x) {
    // Under the pool, wet ground still mirrors the sky at the ends of the street, where the ray gets out before it meets the glass.
    vec3 ray_ = reflect(normalize(vWorld - cameraPosition), worldFlat);
    vec2 out_ = vWorld.xz + ray_.xz * (uPoolGlass.x - vWorld.y) / max(ray_.y, .02);
    // A ray that leans to the side meets a wall first.
    vec2 ends_ = vWorld.xz + ray_.xz * (mix(uPool.y, uPool.w, step(0., ray_.z)) - vWorld.z) / ray_.z;
    float free_ = smoothstep(-1., 3., min(ends_.x - uPool.x, uPool.z - ends_.x));
    vec2 edge_ = min(vWorld.xz - uPool.xy, uPool.zw - vWorld.xz);
    free_ *= smoothstep(0., 1.5, min(edge_.x + 1.5, edge_.y));
    radiance *= mix(1., .4 / (open_ * open_), smoothstep(-2., 9., max(uPool.y - out_.y, out_.y - uPool.w)) * free_);
  }
#endif
#ifndef HELD
  reflectedLight.directDiffuse += diffuseColor.rgb * throughPool(vWorld, worldFlat, wetHere);
#endif
// Under an open sky, wet sand and stone send light back up. Little of it gets into the crowns of trees. The sun's own glints stay as soft as in a haze.
irradiance = mix(irradiance, (irradiance + dot(irradiance, vec3(.33)) * vec3(1.14, 1.22, .86)) * (KIND == 21 ? .8 : 1.5), uOpen);
reflectedLight.directSpecular *= mix(vec3(1.), vec3(1., .82, .5), uOpen) / (1. + uOpen * dot(reflectedLight.directSpecular, vec3(.33)) * .9);
#if !defined(HELD) && KIND != 17 && KIND != 18 && KIND != 30
  // A low sun lays one narrow column of gold on wet ground.
  float below_ = pow(max(0., dot(normalize(vWorld.xz - cameraPosition.xz), normalize(uSun.xz))), 200.);
  reflectedLight.directSpecular *= mix(vec3(1.), vec3(mix(.05, .15, below_)), uOpen * smoothstep(.6, .9, worldFlat.y));
#endif
#if KIND == 3
  // The sun comes through the glass as color.
  float through = pow(max(0., dot(normalize(vWorld - cameraPosition), uSun)), 3.) * .8 + .2;
  reflectedLight.directDiffuse += diffuseColor.rgb * (1. - bar) * through * 2.2 * sunThrough(vWorld, uSun) * uSunColor;
#elif KIND == 34
  // Daylight warms the underside of a canvas awning.
  reflectedLight.directDiffuse += pow(max(diffuseColor.rgb, vec3(.02)), vec3(.8)) * uSunColor * sunThrough(vWorld, uSun) * (.18 + .55 * max(0., -dot(worldFlat, uSun))) * .32;
#endif
#ifdef FLAPS
  // Sun on the far side shines through the cloth, less where a fold lies double.
  float thin = .55 + .45 * abs(normal.z);
  reflectedLight.directDiffuse += pow(diffuseColor.rgb, vec3(.8)) * thin * uSunColor * sunThrough(vWorld, uSun) * max(0., -dot(inverseTransformDirection(normal, viewMatrix), uSun)) * .42;
#endif
`;

const vec4s = () => Array.from({ length: LAMPS }, () => new THREE.Vector4(0, 0, 0, 0.001));
export const shared = {
  uTime: { value: 0 },
  uSun: { value: new THREE.Vector3(0, 1, 0) },
  uSunColor: { value: new THREE.Vector3() },
  uSteam: { value: 0 },
  /** How far the weather has come on its way to the next, and the light of that next sky. */
  uBlend: { value: 0 },
  uNextLight: { value: null as THREE.Texture | null },
  uLight: { value: null as THREE.Texture | null },
  uHaze: { value: 0 },
  uOpen: { value: 0 },
  uRift: { value: new THREE.Vector4(0, 0, 0, 1) },
  uWet: { value: 0 },
  uFill: { value: 1 },
  uAwake: { value: 1 },
  uWindows: { value: new THREE.Vector3(1, 1, 1) },
  uRain: { value: 0 },
  uLamp: { value: vec4s() },
  uLampColor: { value: Array.from({ length: LAMPS }, () => new THREE.Vector3()) },
  uLampBounds: { value: new THREE.Vector4(0, 0, 0, 1e12) },
  uLampPower: { value: 1 },
  uPom: { value: new THREE.Vector3() },
  /** Where the left palm touches the world, and how firmly. */
  uPalm: { value: new THREE.Vector4() },
  /** Where Pom would catch, and how surely. */
  uCatch: { value: new THREE.Vector2() },
  uLure: { value: 0 },
  uArmsLens: { value: new THREE.Matrix4() },
  /** A pool with a glass floor: where it lies on the map (x and z from, then to), and then how high its glass is, how bright its light, and how far stray glints go. */
  uPool: { value: new THREE.Vector4() },
  uPoolGlass: { value: new THREE.Vector3() },
  uRipples: { value: null as THREE.Texture | null },
  uNoise: { value: noiseGrid() },
  /** A hall with one open end: the middle of the opening at the floor, and how high it is. Then the way out (x and z), half its width, and how deep it goes. */
  uHall: { value: new THREE.Vector4() },
  uHallOut: { value: new THREE.Vector4() },
  /** What `look/sea.ts` reads: its noise, the chart of the estuary, how the swell and the current run there, and how high the sea and which way the tide goes in this weather. */
  uClouds: { value: null as THREE.Texture | null },
  uChart: { value: null as THREE.Texture | null },
  uWaves: { value: null as THREE.Texture | null },
  uDrift: { value: null as THREE.Texture | null },
  uSea: { value: 0 },
  uTide: { value: 0 },
  /** How high the topmost solid thing is, all over the city. See `roofs.ts`. */
  uRoofs: { value: null as THREE.Texture | null },
  uFloors: { value: null as THREE.Texture | null },
  /** Where silt lies, feet and wheels go, water stands and work leaves its traces. See `wear.ts`. */
  uWear: { value: null as THREE.Texture | null },
  /** Baked 2D map of warm window, shopfront and lamp pools across the lower city. See `city-light.ts`. */
  uCityLight: { value: null as THREE.Texture | null },
};

/** Unpacks pictures beside the game, so that the graphics card takes them as they are. It reads them from the bottom up. */
const loader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none" });
const textures = new Map<string, THREE.Texture>();
const loading: Promise<unknown>[] = [];
export function texture(name: string, colors: boolean) {
  const known = textures.get(name);
  if (known) return known;
  let done = () => {};
  loading.push(new Promise<void>((ready) => (done = ready)));
  const made = new THREE.Texture();
  loader.load(`./textures/${name}.avif`, (picture) => {
    made.image = picture;
    made.needsUpdate = true;
    done();
  }, undefined, () => {
    console.error(`Texture ${name} is missing`);
    done();
  });
  // The graphics card has its own copy.
  made.onUpdate = () => (made.image as ImageBitmap).close();
  made.wrapS = made.wrapT = THREE.RepeatWrapping;
  made.anisotropy = 8;
  made.colorSpace = colors ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  textures.set(name, made);
  return made;
}
export const texturesLoaded = () => Promise.all(loading);

const KINDS = { room: 1, facade: 2, petal: 3, pitch: 4, harlequin: 6, leaf: 7, pool: 8, hall: 9, net: 10, mark: 11, stucco: 12, blocks: 13, parlor: 14, sand: 15, lamplit: 16, swell: 17, wet: 18, citrusLeaf: 19, amberGlass: 19, slope: 20, canopy: 21, house: 25, slates: 26, paved: 27, formed: 28, wires: 29, sea: 30, baked: 31, coach: 32, cells: 33, canvas: 34, stones: 35, earth: 36, rill: 37, felt: 38, deck: 39, thicket: 40, leads: 41, rooflight: 42, blade: 43, grass: 44 };
/** The kinds that read the texture coordinates of the model. */
const LAID_OUT = new Set<string>(["baked", "harlequin", "petal", "leaf", "hall", "mark", "lamplit", "slope", "parlor", "wet", "swell", "citrusLeaf", "amberGlass", "leads", "felt", "rooflight", "blade", "grass"]);
/** Kinds that are drawn after the rest: those with holes, and the hillsides, which the city and the woods hide most of. */
const LATE = new Set(["leaf", "net", "wires", "mark", "swell", "sea", "canopy", "slope", "rill"]);
/** Pom's face is glazed, though the model calls it cream like cloth. */
const HELD_NAMES: Record<string, string> = { cream: "mask", ceramic: "mask" };

/** Layer for alpha-cutout foliage drawn with a cheap depth prepass followed by an equal-depth color pass. */
export const FOLIAGE_LAYER = 5;
/** Layer for hillsides, far canopies, sea and transparent world meshes drawn after solid buildings and close foliage. */
export const LATE_LAYER = 6;

const DEPTH_VERTEX = /* glsl */ `
invariant gl_Position;
#if KIND == 7
out vec2 vCloth;
#endif
#if defined(MERGED) || defined(USE_INSTANCING)
flat out float vOne;
#endif
#ifdef MERGED
in float aOne;
#endif
#if KIND == 21
out vec3 vWorld, vNormal;
#endif
out vec3 vViewPosition;
void main() {
  vec3 transformed = vec3(position);
  #ifdef COVER
    transformed *= 1. - smoothstep(COVER * .6, COVER, distance(cameraPosition, instanceMatrix[3].xyz));
  #endif
  vec4 mvPosition = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
  #endif
  #if defined(MERGED) || defined(USE_INSTANCING)
    vOne = 0.;
  #endif
  #ifdef MERGED
    vOne = aOne;
  #endif
  #ifdef USE_INSTANCING
    vOne = fract(dot(instanceMatrix[3].xyz, vec3(.317, .731, .173)));
  #endif
  #if KIND == 7
    vCloth = uv;
  #endif
  #if KIND == 21
    vWorld = (modelMatrix * mvPosition).xyz;
    vec3 objectNormal = vec3(normal);
    #ifdef USE_INSTANCING
      mat3 m = mat3(instanceMatrix);
      objectNormal /= vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]));
      objectNormal = m * objectNormal;
    #endif
    vNormal = normalize(normalMatrix * objectNormal);
  #endif
  mvPosition = modelViewMatrix * mvPosition;
  vViewPosition = -mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
}
`;
const DEPTH_FRAGMENT = /* glsl */ `
precision highp float;
layout(location = 0) out vec4 c;
layout(location = 1) out highp vec4 outData;
#if KIND == 7
in vec2 vCloth;
#endif
#if defined(MERGED) || defined(USE_INSTANCING)
flat in float vOne;
#else
const float vOne = 0.;
#endif
#if KIND == 21
in vec3 vWorld, vNormal;
#endif
in vec3 vViewPosition;
${AIR}
vec3 inverseTransformDirection(in vec3 dir, in mat4 matrix) { return normalize((vec4(dir, 0.) * matrix).xyz); }
void main() {
  #if defined(SPROUT) || defined(CROWN)
    float farPlant = smoothstep(27., 44., length(vViewPosition));
    float fleck = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .005837))));
    #ifdef SPROUT
      if (fleck < farPlant) discard;
    #else
      if (fleck >= farPlant) discard;
    #endif
  #endif
  #if KIND == 7
${LEAVES}    if (!stem7 && (row7 < 0. || row7 >= 4. || abs(v7) > width7)) discard;
  #elif KIND == 21
    float away21 = length(vViewPosition);
    vec3 worldFlat = normalize(inverseTransformDirection(normalize(vNormal) * (FRONT_ ? 1. : -1.), viewMatrix));
    float clump21 = noise(vWorld * 1.15), spray21 = noise(vWorld * 3.1 + 5.);
    float leaf21 = away21 > 220. ? .5 : mix(noise(vWorld * 6.5), .5, smoothstep(90., 220., away21));
    float tuft21 = clump21 * .36 + spray21 * .34 + leaf21 * .3;
    float edge21 = abs(dot(worldFlat, normalize(cameraPosition - vWorld)));
    if (away21 < 85.) {
      float detail21 = (noise(vWorld * 18.) - .5) * (1. - smoothstep(44., 85., away21));
      tuft21 += detail21 * .62;
      if (tuft21 < .29 || edge21 < .36 + detail21 * .84) discard;
    }
    if (edge21 < (tuft21 - .3) * .95) discard;
  #endif
  c = vec4(0.);
  outData = vec4(0.);
}
`;
const depthPaints = new Map<string, THREE.ShaderMaterial>();
function depthPaint(kind: number, side: THREE.Side, options: Options) {
  const defines: Record<string, string | number> = {
    KIND: kind,
    ...(options.sprout && { SPROUT: "" }),
    ...(options.crown && { CROWN: "" }),
    ...(options.cover && { COVER: options.cover.toFixed(1) }),
    ...(options.merged && { MERGED: "" }),
  };
  const key = `${side} ${JSON.stringify(defines)}`;
  if (!depthPaints.has(key)) {
    const made = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: DEPTH_VERTEX, fragmentShader: DEPTH_FRAGMENT,
      uniforms: { uNoise: shared.uNoise }, defines, side, colorWrite: false, depthWrite: true, depthTest: true,
    });
    made.userData = { late: 1 };
    depthPaints.set(key, made);
  }
  return depthPaints.get(key)!;
}

type Options = { crown?: boolean; sprout?: boolean; cover?: number; held?: boolean; line?: boolean; grain?: number; flaps?: boolean; catch?: boolean; rides?: boolean; own?: boolean; merged?: boolean; dug?: boolean; warm?: boolean; bones?: THREE.DataTexture };
export function paint(name: string, options: Options = {}) {
  const surface = SURFACES[(options.held && HELD_NAMES[name]) || name];
  if (!surface) throw new Error(`No surface called ${name}`);
  const { color, map, tile = 1, rough = 0.8, metal = 0, bump = 1, rust = 0, stain = 0, glow = 0, soaked = 0, laid, trodden } = surface;
  const kind = options.sprout && surface.kind === "canopy" ? "leaf" : surface.kind;
  const side = kind === "slope" || kind === "canopy" ? THREE.FrontSide : THREE.DoubleSide;
  const prepass = !options.held && !options.own && !options.flaps && !options.bones && !!options.sprout;
  const material = new THREE.MeshStandardMaterial({
    name, color, roughness: rough, metalness: metal, side,
    ...(prepass && { depthFunc: THREE.EqualDepth, depthWrite: false }),
  });
  Object.assign(material.defines!, {
    KIND: kind ? KINDS[kind] : 0,
    THING: options.held ? 4 : options.line ? 3 : options.rides ? 2 : 1,
    ...(prepass && { NO_DISCARD: "" }),
    ...(map && kind !== "mark" && kind !== "baked" && { MAPPED: "" }),
    ...(laid && { LAID: "" }),
    ...(trodden && { TRODDEN: "" }),
    ...(rust && { RUSTS: "" }),
    ...(map && ["ashlar", "boards", "brick", "concrete", "render", "peeling", "slabs", "paving"].includes(map) && { MASONRY: "" }),
    ...(map === "cliff" && { ROCKY: "" }),
    ...((name === "glazed" || (kind && LAID_OUT.has(kind)) || laid) && { USE_UV_: "" }),
    ...((options.held || options.rides || options.flaps || options.own || options.bones) && { OWN_SPACE: "" }),
    ...(kind === "amberGlass" && { GLASS: "" }),
    ...(options.held && { HELD: "" }),
    ...(options.flaps && { FLAPS: "" }),
    ...(options.catch && { CATCH: "" }),
    ...(surface.bloom && { BLOOM: "" }),
    ...(name === "trunk" && { BARK: "" }),
    ...(name === "glazed" && { LAGGING: "" }),
    ...(name.startsWith("door_") && { HANDLED: "" }),
    ...(name === "hillside" && { BANK: "" }),
    ...(options.sprout && { SPROUT: "" }),
    ...(options.crown && { CROWN: "" }),
    ...(options.cover && { COVER: options.cover.toFixed(1) }),
    ...(options.dug && { DUG: "" }),
    ...(options.merged && { MERGED: "" }),
    ...(options.warm && { WARM: "" }),
    ...(options.bones && { POSED: "" }),
  });
  const own = {
    uMap: { value: map ? texture(map, true) : null },
    uRelief: { value: map && kind !== "mark" ? texture(`${map}-relief`, false) : null },
    uRustMap: { value: rust ? texture("rust", true) : kind === "baked" ? texture(`${map}-metal`, false) : null },
    uBones: { value: options.bones ?? null },
    uTile: { value: tile },
    uBump: { value: bump },
    uRust: { value: rust },
    uStain: { value: stain },
    uSoaked: { value: soaked },
    // Lamps in a train are seen from close by, so they burn lower.
    uGlow: { value: options.rides ? glow * 0.3 : glow },
    uLayer: { value: 0 },
  };
  material.userData = { uLayer: own.uLayer, late: Number(!!kind && LATE.has(kind)), kind, ...(prepass && { depth: depthPaint(kind ? KINDS[kind] : 0, side, options) }) };
  // Marks lie flat on what they are painted on.
  if (kind === "mark") Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, own);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace("#include <skinnormal_vertex>", `#include <skinnormal_vertex>\n${VERTEX_NORMAL}`).replace("#include <skinning_vertex>", `#include <skinning_vertex>\n${VERTEX_MOVE}`).replace("#include <shadowmap_vertex>", `#include <shadowmap_vertex>\n${VERTEX_TAIL}`);
    const lights = THREE.ShaderChunk.lights_fragment_begin.replace("getSunLightInfo( sunLight, directLight );", "getSunLightInfo( sunLight, directLight );\n #if KIND == 7 || KIND == 21\n float hall_ = 0.;\n directLight.color *= sunThrough(vWorld, uSun) * sunHere;\n #else\n float hall_ = insideHall(vWorld);\n directLight.color *= sunThrough(vWorld, uSun) * sunHere * (1. - .85 * smoothstep(3., 11., hall_));\n #endif");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform vec3 uSunColor;\n${FRAGMENT_HEAD}`)
      .replace("#include <envmap_physical_pars_fragment>", TWO_SKIES)
      .replace("#include <map_fragment>", COLOR)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(roughHere, .04, 1.);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metalHere;")
      // The bump is worked out in the space of the texture and added to the smooth normal.
      .replace("#include <normal_fragment_maps>", BUMP)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = glowColor * glowing;")
      .replace("#include <lights_fragment_begin>", `${lights}\n${LAMPLIGHT}`)
      .replace("#include <lights_fragment_maps>", `${SKY_ON_LEAVES}\n${SKY_SHARE}`)
      .replace("#include <dithering_fragment>", "outData = vec4(oct(inverseTransformDirection(normal, viewMatrix)), wetHere, KIND == 30 ? 1.25 : float(THING));");
  };
  material.customProgramCacheKey = () => JSON.stringify(material.defines);
  return material;
}

const BUMP = /* glsl */ `
#ifdef OWN_SPACE
  // Carry the change in the normal over from the model's own space.
  vec3 change = bumpN - flatN;
  vec3 a_ = dFdx(vSpot), b_ = dFdy(vSpot), p_ = dFdx(-vViewPosition), q_ = dFdy(-vViewPosition);
  float aa = dot(a_, a_), bb = dot(b_, b_), ab = dot(a_, b_), det_ = max(KIND == 31 ? 1e-20 : 1e-12, aa * bb - ab * ab);
  vec2 k_ = vec2(dot(change, a_), dot(change, b_));
  vec2 s_ = vec2(bb * k_.x - ab * k_.y, aa * k_.y - ab * k_.x) / det_;
  normal = normalize(normal + p_ * s_.x + q_ * s_.y);
#else
  normal = normalize(normal + (viewMatrix * vec4(bumpN - flatN, 0.)).xyz);
#endif
`;

/** Depth pass for an instanced crowd that shares a bone-matrix table, so its shadows move with it. */
export function posedDepth(bones: THREE.DataTexture) {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: shared.uTime, uBones: { value: bones } });
    shader.vertexShader = `uniform float uTime;\n${POSED_HEAD}${shader.vertexShader.replace("#include <skinning_vertex>", "#include <skinning_vertex>\ntransformed = (posedMatrix() * vec4(transformed, 1.)).xyz;")}`;
  };
  material.customProgramCacheKey = () => "posed-depth";
  return material;
}

/** Repaints every mesh in a loaded model. */
export function repaint(root: THREE.Object3D, options: Options = {}) {
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.material = paint((node.material as THREE.Material).name, { own: true, ...options });
    node.frustumCulled = false;
    node.receiveShadow = true;
  });
  return root;
}
