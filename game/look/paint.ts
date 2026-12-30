// Turns the table of surfaces into materials. They are three's standard material with textures laid on from three sides,
// weathering, and the light of the steam city.
import * as THREE from "three";
import { AIR, LAMPS, noiseGrid } from "./air";
import { WEAR, UNDERFOOT } from "./wear";
import { MIRROR } from "./mirror";
import { DRIFT, GROUND_COVER } from "./meadow";
import { FLOORS, ROOFS } from "./roofs";
import { SEA, POOL, RILL_BASIN_AND_SEA } from "./sea";
import { SAIL_MIRRORS, SAIL_PANES } from "./glass";
import { HOUSE_HEAD, HOUSE_VERTEX, HOUSE_WALL, FELT, LEADS, ROOF_GLASS, ROOFLIGHT, SLATES } from "./houses";
import { BAKED, SIGN, RIVETED, HARLEQUIN, NETS_AND_MARKS, COACH_DECK_AND_CELLS } from "./surface";
import { WINDOWS, HALL, LAMPLIT, PARLOR } from "./rooms";
import { IMPOSTOR, LEAVES, ORCHARD, SPRIGS, CANOPY } from "./foliage";
import { STUCCO, PAVING_AND_CONCRETE, WET_CONCRETE, SHUTTERED, BLOCKS } from "./stone";
import { HILLSIDE, HILLSIDE_HEAD, SAND_STONES_AND_EARTH } from "./ground";
import { SURFACES } from "./surfaces";
import { packedTexture } from "../preload";
import { TUNNEL_ENDS, WATER } from "../world/level";

/** Poses an instanced crowd that shares one table of bone matrices. */
export const POSED_HEAD = /* glsl */ `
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
#if KIND == KIND_SEA
${SEA}
#endif
out vec3 vWorld;
#ifdef OWN_SPACE
out vec3 vSpot; out vec3 vSpotNormal;
#endif
#ifdef USE_UV_
out vec2 vCloth;
#endif
#if defined(MERGED) || defined(USE_INSTANCING) || defined(FLANGE)
flat out float vOne;
#endif
#ifdef WARM
in float aWarm; out float vWarm;
#endif
#ifdef FAN_ROCK
in float aSoot; out float vSoot;
#endif
#if KIND == KIND_CITRUS_LEAF
out vec3 vCrown;
#endif
uniform float uTime, uLayer; uniform mat4 uArmsLens;
#ifdef MERGED // many copies in one mesh, each with the number that an instance would have worked out
in float aOne;
#endif
#ifdef POSED // an instanced crowd that shares one table of bone matrices
${POSED_HEAD}
#endif
#if KIND == KIND_HOUSE
${HOUSE_VERTEX.head}
#endif
#ifdef IMPOSTOR
${IMPOSTOR.vertexHead}
#endif
`;
const VERTEX_NORMAL = /* glsl */ `
#ifdef POSED
  mat4 pose_ = posedMatrix();
  objectNormal = normalize(mat3(pose_) * objectNormal);
#endif
`;
const VERTEX_MOVE = /* glsl */ `
#ifdef IMPOSTOR
${IMPOSTOR.vertexMove}
#endif
#ifdef COVER
  transformed *= 1. - smoothstep(COVER * .6, COVER, distance(cameraPosition, instanceMatrix[3].xyz));
#endif
#ifdef POSED
  transformed = (pose_ * vec4(transformed, 1.)).xyz;
#endif
#if KIND == KIND_SEA
  vec2 spot30 = (modelMatrix * vec4(transformed, 1.)).xz;
  transformed.y = STILL + seaAt(spot30, uTime, runs(fromShaft(spot30), chart(spot30).r));
#endif
#if defined(BARK) && !defined(SPROUT) // a trunk thinner than a pixel would break into pieces, and leave its crown in the air
  #ifdef USE_INSTANCING
    transformed += normal * max(0., .0008 * distance(cameraPosition, instanceMatrix[3].xyz) - .1) / length(instanceMatrix[1].xyz);
  #else
    transformed += normal * max(0., .0008 * distance(cameraPosition, (modelMatrix * vec4(transformed, 1.)).xyz) - .1);
  #endif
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
#if defined(MERGED) || defined(USE_INSTANCING) || defined(FLANGE)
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
#if KIND == KIND_CITRUS_LEAF // from the middle of the crown, turned with the tree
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
#ifdef FAN_ROCK
  vSoot = aSoot;
#endif
#if KIND == KIND_HOUSE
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
#ifdef IMPOSTOR // these come from the picture, pixel by pixel
vec3 vWorld; float vOne;
${IMPOSTOR.fragmentHead}
#else
in vec3 vWorld;
#endif
#ifdef OWN_SPACE
in vec3 vSpot; in vec3 vSpotNormal;
#else
#define vSpot vWorld
#endif
#ifdef USE_UV_
in vec2 vCloth;
#endif
#if defined(MERGED) || defined(USE_INSTANCING) || defined(FLANGE)
flat in float vOne;
#elif !defined(IMPOSTOR)
const float vOne = 0.; // three tells only the vertex shader about instances, so they end up here too
#endif
#ifdef WARM
in float vWarm;
#endif
#ifdef FAN_ROCK
in float vSoot;
#endif
#if KIND == KIND_CITRUS_LEAF
in vec3 vCrown;
#endif
uniform sampler2D uMap, uRelief, uRustMap, uCityLight, uWear, uPores;
/** A roof of the lower city, in felt or lead. */
const bool ROOFED = KIND == KIND_FELT || KIND == KIND_LEADS;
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
#if KIND == KIND_SEA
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
  #if KIND != KIND_LEAF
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
#if KIND == KIND_HOUSE
${HOUSE_HEAD}
#endif
#if KIND == KIND_SLOPE
${HILLSIDE_HEAD}
#endif
`;

const digits = (...all: number[]) => all.map((n) => n.toFixed(3)).join(", ");
const COLOR = /* glsl */ `
#ifdef IMPOSTOR
${IMPOSTOR.find}
#endif
#if (defined(SPROUT) || defined(CROWN)) && !defined(NO_DISCARD)
  float farPlant = smoothstep(27., 44., length(vViewPosition));
  float fleck = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .005837))));
  #ifdef SPROUT
    if (fleck < farPlant) discard;
  #else
    if (fleck >= farPlant) discard;
  #endif
#endif
#ifdef DUG // the land makes way for the mouths of the tunnels, and for the niches behind their walls
  ${TUNNEL_ENDS.map(({ at, out }) => `{ vec3 p = vWorld - vec3(${digits(at.x, at.y, at.z)}); float a = dot(p.xz, vec2(${digits(out.x, out.z)}));
    if (abs(a) < 9. && p.y > -.5 && length(vec2(dot(p.xz, vec2(${digits(-out.z, out.x)})), max(0., p.y - 4.5))) < (a < 0. && p.y < 3. ? 4.4 : 3.6)) discard; }`).join("\n  ")}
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
float lift = 0., sunHere = 1., glowing = uGlow, wetHere = 0., standing = 0., pooled = 0., leading = 0.;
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
#if defined(ROCKY) || defined(CONCRETE)
  #define FACING(v) (w3.y > max(w3.x, w3.z) ? (v).xz : w3.x > w3.z ? (v).zy : (v).xy)
  #define TILT(v) (w3.y > max(w3.x, w3.z) ? vec3((v).x, 0., (v).y) : w3.x > w3.z ? vec3(0., (v).yx) : vec3(v, 0.))
#endif
#ifdef CONCRETE
  float detail = 1. - smoothstep(1.2, 3.5, away_);
  // Vary the spacing a little so the same pores don't line up across a tread.
  vec3 fine = vSpot / .3 + .035 * sin(vSpot * vec3(15., 13., 17.));
  vec3 dx = dFdx(fine), dy = dFdy(fine);
  if (detail > 0.) {
    vec4 pores = textureGrad(uPores, FACING(fine), FACING(dx), FACING(dy)) - .5;
    vec2 tilt = pores.rg * .65 * detail;
    bumpN = normalize(bumpN + TILT(tilt));
    roughHere += pores.b * .35 * detail;
    diffuseColor.rgb *= 1. + pores.a * detail;
  }
#endif
#ifdef ROCKY
  // Close by, the stone shows its cracks and grain again at a seventh of the size, with lichen on its faces and moss on top.
  float rocky_ = 1. - smoothstep(10., 28., away_);
  #if KIND == KIND_SLOPE
    rocky_ *= step(.2, 1. - flatN.y); // gentle slopes are grown over
  #endif
  vec3 fine_ = vSpot / (uTile * .14) + .37, fineX_ = dFdx(fine_), fineY_ = dFdy(fine_);
  if (rocky_ > 0.) {
    vec3 crack_ = textureGrad(uMap, FACING(fine_), FACING(fineX_), FACING(fineY_)).rgb * 4.;
    vec2 cut_ = (textureGrad(uRelief, FACING(fine_), FACING(fineX_), FACING(fineY_)).rg * 2. - 1.) * uBump * rocky_ * .6;
    float speck_ = noise(vSpot * 31.) - .5, spread_ = noise(vSpot * 2.7);
    vec3 close_ = max(tone, vec3(.5)) / max(tone, vec3(.02)) * (.3 + .8 * max(crack_, vec3(.12)));
    close_ *= mix(vec3(1.), vec3(1.5, 1.52, 1.22), smoothstep(.6, .66, noise(vSpot * 5.3) + .22 * speck_));
    close_ *= mix(vec3(1.), vec3(.62, .84, .34), smoothstep(.62, .86, flatN.y + .7 * (spread_ - .5) + .2 * speck_));
    diffuseColor.rgb *= mix(vec3(1.), close_, rocky_);
    bumpN = normalize(bumpN + TILT(cut_));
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
#if KIND == KIND_LEAF || KIND == KIND_CANOPY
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
#if KIND != KIND_LEAF && KIND != KIND_SLOPE && KIND != KIND_CANOPY && KIND != KIND_BAKED
  #if !defined(TRODDEN) && KIND != KIND_FORMED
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
#ifdef FLANGE
  {
    // The model says where on the flange this is: x counts bolts from the lowest point, and y runs across the ring, from the pipe over the rim to the gap.
    // Bolts start at 100 and the drops of lime at 200. No two flanges are kept alike: each has a number of its own.
    float own_ = fract(vOne * 5.7 + floor(vCloth.y) * .618), odd_ = floor(fract(own_ * 13.) * 8.) - 4.;
    bool lost_ = own_ < .35, new_ = own_ > .65;
    float grit_ = noise(vSpot * 43.);
    vec3 rust_ = vec3(.120, .050, .020) * (.35 + 1.3 * grit_);
    if (vCloth.x > 150.) {
      diffuseColor.rgb = mix(rust_, vec3(.36, .33, .27), smoothstep(.35, .65, noise(vSpot * 19.)));
      roughHere = .6; metalHere = 0.;
    } else if (vCloth.x > 50.) {
      bool this_ = floor(vCloth.x) - 100. == odd_;
      if (this_ && lost_) discard;
      float old_ = .8 * smoothstep(.52, .80, .55 * hash(vec3(floor(vCloth.x), own_ * 91., 3.)) + .55 * noise(vSpot * 21.));
      diffuseColor.rgb = mix(vec3(.125, .122, .118) * tone, rust_, old_); roughHere = mix(.42, .85, old_); metalHere = mix(.6, 0., old_);
      if (this_ && new_) { diffuseColor.rgb = vec3(.40, .41, .41) * tone; roughHere = .34; metalHere = .8; }
    } else {
      float across_ = (fract(vCloth.y) - .02) / .96, edge_ = min(abs(across_ - .45), abs(across_ - .75));
      // Paint lets go along the edges first, and shows its red primer around each chip.
      float chip_ = noise(vSpot * 11.) * .4 + noise(vSpot * 34.) * .35 + grit_ * .25 + .26 * smoothstep(.13, .02, edge_), soft_ = max(.012, fwidth(chip_));
      float keeps_ = mix(.34, .58, fract(own_ * 7.));
      float primer_ = smoothstep(keeps_ + .02 + soft_, keeps_ + .02 - soft_, chip_), paint_ = smoothstep(keeps_ + soft_, keeps_ - soft_, chip_);
      diffuseColor.rgb *= .6 + .6 * noise(vSpot * 5. + 9.);
      diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(.085, .030, .018), primer_), vec3(.020, .058, .062) * tone, paint_);
      roughHere = mix(mix(roughHere, .8, primer_), .45, paint_); metalHere *= 1. - max(primer_, paint_);
      // Rust creeps out from under the bolts, and a lost one leaves its hole.
      float off_ = across_ < .4 ? length(vec2((fract(vCloth.x) - .5) * .3, (across_ - .2925) * .4)) : 1.;
      float thread_ = noise(vec3(along * 31., vSpot.y * 2.3, 5.)) * .6 + noise(vec3(along * 73., vSpot.y * 5., 8.)) * .4;
      float weep_ = smoothstep(.062, .038, off_ + .03 * (grit_ - .5)) * .6;
      // Water gathers at the lowest point of the ring and leaves it there.
      float drip_ = smoothstep(1.9, .2, abs(vCloth.x) + 1.2 * (thread_ - .5)) * smoothstep(.25, .62, thread_ + .25 * fract(own_ * 3.7));
      diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(.030, .020, .014), weep_), rust_, drip_ * .9);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .33, .27), .8 * smoothstep(.5, .1, abs(vCloth.x)) * smoothstep(.45, .62, thread_));
      roughHere = mix(roughHere, .85, max(weep_, drip_)); metalHere *= 1. - max(weep_, drip_);
      if (lost_ && floor(vCloth.x) == odd_) { float hole_ = smoothstep(.026, .021, off_); diffuseColor.rgb *= 1. - .96 * hole_; metalHere *= 1. - hole_; roughHere = mix(roughHere, .95, hole_); }
    }
  }
#endif
  #endif
  float upright = 1. - smoothstep(.3, .7, abs(flatN.y));
  float weathering = 0.;
  if ((KIND == KIND_HOUSE || upright * uStain > 0.) && away_ < 160.) {
    #ifdef MASONRY
    // Damp spreads through the wall in patches. Only the joints and fittings laid out on it leave runs.
    // The noise is turned away from the walls, which would otherwise cut its grid straight and show the patches as squares.
    vec3 turned = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64) * vSpot;
    weathering = noise(turned * .38) * .48 + noise(turned * 1.2) * .32 + .09;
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
${SIGN}

#if KIND == KIND_FELT
${FELT}
#elif KIND == KIND_LEADS
${LEADS}
#endif
${UNDERFOOT}

${BAKED}
${WINDOWS}
${ORCHARD}
${POOL}
${HARLEQUIN}
${SPRIGS}
${GROUND_COVER}
${HALL}
${NETS_AND_MARKS}
${STUCCO}
${LAMPLIT}
${PAVING_AND_CONCRETE}
${RILL_BASIN_AND_SEA}
${WET_CONCRETE}
${SHUTTERED}
${RIVETED}
${HILLSIDE}
${CANOPY}
${BLOCKS}
${PARLOR}
${SAND_STONES_AND_EARTH}
#elif KIND == KIND_HOUSE // a house in the lower city
${HOUSE_WALL}
#elif KIND == KIND_SLATES
${SLATES}
#elif KIND == KIND_ROOFLIGHT
${ROOFLIGHT}
#elif KIND == KIND_ROOF_GLASS
${ROOF_GLASS}
${COACH_DECK_AND_CELLS}
#endif

#ifdef CATCH // the rail Pom looks at catches the light
  glowColor = vec3(1., .55, .22); glowing += smoothstep(9., 0., distance(vWorld.xz, uCatch)) * uLure * .9;
#endif

// Where a wall meets the ground, rain splashes dirt up on it, moss holds on to the damp, and a dark joint is left.
#if !defined(OWN_SPACE) && !defined(HELD) && !defined(GLASS) && KIND != KIND_LEAF && KIND != KIND_POOL && KIND != KIND_SAND && KIND != KIND_SWELL && KIND != KIND_CITRUS_LEAF && KIND != KIND_SLOPE && KIND != KIND_CANOPY && KIND != KIND_SEA && KIND != KIND_BAKED && KIND != KIND_ROOF_GLASS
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
#if KIND != KIND_POOL && KIND != KIND_SWELL && KIND != KIND_SEA && KIND != KIND_ROOF_GLASS
  #if KIND == KIND_GRASS || KIND == KIND_BLADE && defined(COVER)
  float level = 0.; // blades and leaves are lit as if they lay flat, but no water stands on them
  #else
  float level = smoothstep(.75, .97, flatN.y);
  #endif
  #ifdef HELD
    diffuseColor.rgb *= mix(1., .78, wetness); roughHere = mix(roughHere, roughHere * .55, wetness);
  #else
  #if KIND == 0 || KIND == KIND_SAND || KIND == KIND_SLOPE
    float tide = vWorld.y - ${WATER.toFixed(1)};
    if (tide < 1.55 && vWorld.z < -424.) {
      float stain = noise(vWorld * 3.) + .35 * noise(vWorld * 19.);
      float line = tide + .37 * stain - 1.04;
      diffuseColor.rgb *= mix(vec3(.32, .41, .27), vec3(1.), smoothstep(-.18, .04, line));
      diffuseColor.rgb += vec3(.09, .085, .067) * smoothstep(.09, .01, abs(line)) * stain;
      roughHere *= mix(.48, 1., smoothstep(-.46, 0., line));
    }
  #endif
  #if defined(TRODDEN) || KIND == KIND_FORMED
    float puddle = pool;
  #elif KIND == KIND_WET
    float puddle = level * film18 * .8;
  #elif KIND == KIND_MIRROR || KIND == KIND_LEAF || KIND == KIND_SLOPE || KIND == KIND_CANOPY || KIND == KIND_BAKED
    float puddle = 0.;
  #elif KIND == KIND_SAND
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
    diffuseColor.rgb *= mix(1., KIND == KIND_BAKED ? .82 : .55, damp * (1. - metalHere) * step(KIND == KIND_WET ? 0. : glowing, .01));
    roughHere = mix(roughHere, roughHere * (KIND == KIND_BAKED ? .85 : .6), damp);
    standing = KIND == KIND_MIRROR || KIND == KIND_LEAF || KIND == KIND_SLOPE || KIND == KIND_CANOPY || KIND == KIND_BAKED ? 0. : max(pooled, puddle * smoothstep(.05, .6, wetness) * (1. - uOpen * smoothstep(300., 700., away_)));
    #if KIND == KIND_BLOCKS
      #ifndef PALE_STONE
      standing *= .5;
      #endif
      standing *= (1. - joint13) * (1. - .5 * rim13);
    #endif
    #if KIND == KIND_STAGE
      // Rain falls through the gaps between the boards.
      standing *= .15;
    #endif
    #if KIND == KIND_DECK
      // A deck is cambered and drains, so only a film stays, and longer on the planks that have worn hollow.
      standing *= .08 + .34 * hash(vec3(floor(vSpot.z / .15), 3., 3.));
    #endif
    // A low sun over open ground draws long glints in standing water.
    roughHere = mix(roughHere, mix(.05, .36, uOpen), standing);
    bumpN = normalize(mix(bumpN, flatN, standing * .92));
    // Drops ring out where water stands.
    if (falling * standing > .02 && away_ < 40. && KIND != KIND_BAKED) {
      vec2 cell_ = vWorld.xz * 3.4; vec2 id_ = floor(cell_);
      float h_ = hash(vec3(id_, 4.)), beat_ = uTime * (1.1 + .65 * h_) + h_ * 11., age_ = fract(beat_), turn_ = floor(beat_);
      vec2 center_ = .24 + .52 * vec2(hash(vec3(id_, turn_ + 2.)), hash(vec3(id_, turn_ + 9.)));
      vec2 off_ = fract(cell_) - center_; float r_ = length(off_), wave_ = r_ - age_ * .44;
      float crest_ = sin(wave_ * 55.) * smoothstep(.075, .0, abs(wave_)) * (1. - age_);
      bumpN = normalize(bumpN + vec3(off_.x, 0., off_.y) / max(r_, 1e-3) * crest_ * .16 * falling * smoothstep(.04, .32, standing) * step(.32, hash(vec3(id_, turn_ + 5.))));
    }
    wetHere = KIND == KIND_MIRROR || KIND == KIND_LEAF || KIND == KIND_SLOPE || KIND == KIND_CANOPY || KIND == KIND_BAKED ? 0. : level * max(pooled * .8, min(1., wetness) * mix(mix(.12, .25, uOpen), 1., standing));
    #if defined(TRODDEN) || KIND == KIND_FORMED
      // Silt and moss drink the rain. They darken and get a soft gloss, but mirror nothing.
      wetHere *= 1. - .75 * dull * (1. - standing); roughHere = mix(roughHere, mix(.93, .62, damp), .85 * dull * (1. - standing));
    #endif
    #if KIND == KIND_SAND
      wetHere *= mix(.05, 1., standing); roughHere = mix(max(roughHere, .62), roughHere, standing);
    #endif
    #if KIND == KIND_BLOCKS
      wetHere = level * min(1., wetness) * (.45 + .55 * tone13) * (1. - .8 * joint13); bumpN = normalize(bumpN + lean13);
    #elif KIND == KIND_CANVAS
      roughHere = mix(roughHere, .46, damp * .9);
      wetHere = max(wetHere, damp * smoothstep(.05, .7, flatN.y) * .55);
    #endif
  #endif
#endif
${SAIL_PANES}`;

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
    #if KIND == KIND_CANVAS
      float through_ = .25 + .75 * max(0., -dot(geometryNormal, directLight.direction));
      reflectedLight.directDiffuse += pow(max(diffuseColor.rgb, vec3(.02)), vec3(.75)) * directLight.color * through_ * .9;
    #endif
  }
}
#ifdef WARM
  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1., .54, .18) * (vWarm * 2.4 * uLampPower);
#endif
#if !defined(HELD) && KIND != KIND_LEAF && KIND != KIND_SWELL && KIND != KIND_CITRUS_LEAF && KIND != KIND_SLOPE && KIND != KIND_CANOPY && KIND != KIND_SEA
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
#if KIND == KIND_LEAF || KIND == KIND_CANOPY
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
#if KIND == KIND_ROOF_GLASS
  vec3 glassSky_ = radiance;
#endif
irradiance *= open_ * uFill; radiance *= open_ * open_;
float shut_ = 0.;
#if KIND != KIND_LEAF && KIND != KIND_CITRUS_LEAF && KIND != KIND_SLOPE && KIND != KIND_CANOPY && KIND != KIND_SEA // what grows, and the sea, lie open
  float near_ = smoothstep(170., 110., away_);
  if (near_ > 0.) { shut_ = sheltered(vWorld + worldFlat * .6); shut_ *= shut_ * near_ * (1. - smoothstep(0., 3., hall_)); }
#endif
irradiance *= 1. - .8 * shut_; radiance *= 1. - .92 * shut_;
#if KIND == KIND_ROOF_GLASS
  radiance = glassSky_ * mix(.55, 1., open_);
${MIRROR}#endif
#if !defined(HELD) && KIND != KIND_SWELL && KIND != KIND_SEA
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
#if !defined(HELD) && KIND != KIND_LEAF && KIND != KIND_CANOPY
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
#if KIND == KIND_SWELL || KIND == KIND_SEA
  // The backs of the waves hide most of the pale sky near the horizon, and each glint of the sun stays small.
  radiance = mix(radiance, vec3(dot(radiance, vec3(.33))) * vec3(.68, .98, 1.), .6) * .72;
  #if KIND == KIND_SEA
    irradiance *= 1. + .3 * foam30; // foam scatters light from all around
    radiance *= mix(1., .55, high30) * (1. - .6 * maw30); // steep waves lean away from the pale sky
  #endif
  // The gold lies in a path below the sun.
  float under17 = pow(max(0., dot(normalize(vWorld.xz - cameraPosition.xz), normalize(uSun.xz))), 70.);
  reflectedLight.directSpecular *= mix(.12, 1.8, under17) * vec3(4.4, 2.7, .85) / (1. + 2.6 * dot(reflectedLight.directSpecular, vec3(.33)));
#elif KIND == KIND_WET
  reflectedLight.directSpecular /= 1. + 1.4 * dot(reflectedLight.directSpecular, vec3(.33));
#endif
#if KIND == KIND_CANOPY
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
irradiance = mix(irradiance, (irradiance + dot(irradiance, vec3(.33)) * vec3(1.14, 1.22, .86)) * (KIND == KIND_CANOPY ? .8 : 1.5), uOpen);
reflectedLight.directSpecular *= mix(vec3(1.), vec3(1., .82, .5), uOpen) / (1. + uOpen * dot(reflectedLight.directSpecular, vec3(.33)) * .9);
#if !defined(HELD) && !defined(SAIL) && KIND != KIND_SWELL && KIND != KIND_WET && KIND != KIND_SEA
  // A low sun lays one narrow column of gold on wet ground.
  float below_ = pow(max(0., dot(normalize(vWorld.xz - cameraPosition.xz), normalize(uSun.xz))), 200.);
  reflectedLight.directSpecular *= mix(vec3(1.), vec3(mix(.05, .15, below_)), uOpen * smoothstep(.6, .9, worldFlat.y));
#endif
#if KIND == KIND_PETAL
  // The sun comes through the glass as color.
  float through = pow(max(0., dot(normalize(vWorld - cameraPosition), uSun)), 3.) * .8 + .2;
  reflectedLight.directDiffuse += diffuseColor.rgb * (1. - bar) * through * 2.2 * sunThrough(vWorld, uSun) * uSunColor;
#elif KIND == KIND_CANVAS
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
  packedTexture(name).then((packed) => {
    if (packed) {
      made.image = packed;
      made.needsUpdate = true;
      done();
      return;
    }
    loader.load(`./textures/${name}.avif`, (picture) => {
      made.image = picture;
      made.needsUpdate = true;
      done();
    }, undefined, () => {
      console.error(`Texture ${name} is missing`);
      done();
    });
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

const KINDS = { room: 1, facade: 2, petal: 3, mirror: 4, harlequin: 6, leaf: 7, pool: 8, hall: 9, net: 10, mark: 11, stucco: 12, blocks: 13, parlor: 14, sand: 15, lamplit: 16, swell: 17, wet: 18, citrusLeaf: 19, amberGlass: 19, slope: 20, canopy: 21, house: 25, slates: 26, paved: 27, formed: 28, wires: 29, sea: 30, baked: 31, coach: 32, cells: 33, canvas: 34, stones: 35, earth: 36, rill: 37, felt: 38, deck: 39, thicket: 40, leads: 41, rooflight: 42, blade: 43, grass: 44, roofGlass: 45, stage: 46, panes: 47, shuttered: 48, riveted: 49 };
/** Every kind by name for the shaders, such as KIND_SEA. Citrus leaves and amber glass share a number, so they are shaded alike. */
const KIND_NAMES = Object.fromEntries(Object.entries(KINDS).map(([name, n]) => [`KIND_${name.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase()}`, n]));
/** The kinds that read the texture coordinates of the model. */
const LAID_OUT = new Set<string>(["baked", "harlequin", "petal", "leaf", "hall", "mark", "lamplit", "slope", "parlor", "wet", "swell", "citrusLeaf", "amberGlass", "leads", "felt", "rooflight", "roofGlass", "blade", "grass", "shuttered", "riveted"]);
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
#if KIND == KIND_LEAF
out vec2 vCloth;
#endif
#if defined(MERGED) || defined(USE_INSTANCING)
flat out float vOne;
#endif
#ifdef MERGED
in float aOne;
#endif
#if KIND == KIND_CANOPY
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
  #if KIND == KIND_LEAF
    vCloth = uv;
  #endif
  #if KIND == KIND_CANOPY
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
#if KIND == KIND_LEAF
in vec2 vCloth;
#endif
#if defined(MERGED) || defined(USE_INSTANCING)
flat in float vOne;
#else
const float vOne = 0.;
#endif
#if KIND == KIND_CANOPY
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
  #if KIND == KIND_LEAF
${LEAVES}    if (!stem7 && (row7 < 0. || row7 >= 4. || abs(v7) > width7)) discard;
  #elif KIND == KIND_CANOPY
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
    ...KIND_NAMES,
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

/** Draws every surface in the same matte gray, so that only form, light and shadow show. Set it before the world is built. */
export const gray = { on: false };
const GRAY = /* glsl */ `
diffuseColor.rgb = vec3(.2); bumpN = flatN; roughHere = .9; metalHere = glowing = wetHere = 0.; leading = 1.;`;

type Options = { crown?: boolean; sprout?: boolean; cover?: number; held?: boolean; line?: boolean; grain?: number; flaps?: boolean; catch?: boolean; rides?: boolean; own?: boolean; merged?: boolean; dug?: boolean; warm?: boolean; bones?: THREE.DataTexture; frontSide?: boolean; unique?: boolean; impostor?: { name: string; uniforms: Record<string, THREE.IUniform> } };
const paints = new Map<string, THREE.MeshStandardMaterial>();

export function paint(name: string, options: Options = {}) {
  const { bones, impostor, ...flags } = options;
  const key = options.held || options.unique ? undefined : JSON.stringify([name, gray.on, bones?.id, impostor?.name, Object.entries(flags).filter(([, value]) => value).sort()]);
  const known = key && paints.get(key);
  if (known) return known;

  const surface = SURFACES[(options.held && HELD_NAMES[name]) || name];
  if (!surface) throw new Error(`No surface called ${name}`);
  const { color, map, tile = 1, rough = 0.8, metal = 0, bump = 1, rust = 0, stain = 0, glow = 0, soaked = 0, laid, trodden, sign } = surface;
  const kind = (options.sprout || impostor) && surface.kind === "canopy" ? "leaf" : surface.kind;
  const side = options.frontSide || kind === "slope" || kind === "canopy" ? THREE.FrontSide : THREE.DoubleSide;
  const prepass = !options.held && !options.own && !options.flaps && !options.bones && !!options.sprout;
  const material = new THREE.MeshStandardMaterial({
    name, color, roughness: rough, metalness: metal, side,
    ...(options.frontSide && { shadowSide: THREE.DoubleSide }),
    ...(prepass && { depthFunc: THREE.EqualDepth, depthWrite: false }),
  });
  Object.assign(material.defines!, {
    ...KIND_NAMES,
    KIND: kind ? KINDS[kind] : 0,
    THING: options.held ? 4 : options.line ? 3 : options.rides ? 2 : 1,
    ...(prepass && { NO_DISCARD: "" }),
    ...(map && kind !== "mark" && kind !== "baked" && { MAPPED: "" }),
    ...(laid && { LAID: "" }),
    ...(sign && { SIGN: "" }),
    ...(trodden && { TRODDEN: "" }),
    ...(trodden === "pale" && { PALE_STONE: "" }),
    ...(rust && { RUSTS: "" }),
    ...(map && ["ashlar", "boards", "brick", "concrete", "render", "peeling", "slabs", "paving"].includes(map) && { MASONRY: "" }),
    ...(map === "cliff" && { ROCKY: "" }),
    ...(map === "concrete" && { CONCRETE: "" }),
    ...((name === "glazed" || name === "flange" || (kind && LAID_OUT.has(kind)) || laid || sign) && { USE_UV_: "" }),
    ...((options.held || options.rides || options.flaps || options.own || options.bones) && { OWN_SPACE: "" }),
    ...(kind === "amberGlass" && { GLASS: "" }),
    ...(surface.sail && { SAIL: "" }),
    ...(options.held && { HELD: "" }),
    ...(options.flaps && { FLAPS: "" }),
    ...(options.catch && { CATCH: "" }),
    ...(surface.bloom && { BLOOM: "" }),
    ...(name === "trunk" && { BARK: "" }),
    ...(name === "stage_lip" && { CROSSED: "" }),
    ...(name === "glazed" && { LAGGING: "" }),
    ...(name === "flange" && { FLANGE: "" }),
    ...(name.startsWith("door_") && { HANDLED: "" }),
    ...(name === "hillside" && { BANK: "" }),
    ...(name === "fan_rock" && { FAN_ROCK: "" }),
    ...(options.sprout && { SPROUT: "" }),
    ...(options.crown && { CROWN: "" }),
    ...(options.cover && { COVER: options.cover.toFixed(1) }),
    ...(options.dug && { DUG: "" }),
    ...(options.merged && { MERGED: "" }),
    ...(options.warm && { WARM: "" }),
    ...(options.bones && { POSED: "" }),
    ...(impostor && { IMPOSTOR: "", CROWN: "" }),
  });
  const own = {
    uMap: { value: map ? texture(map, true) : null },
    uPores: { value: map === "concrete" ? texture("pores", false) : null },
    uRelief: { value: map && kind !== "mark" ? texture(`${map}-relief`, false) : null },
    uRustMap: { value: rust ? texture("rust", true) : kind === "baked" ? texture(`${map}-metal`, false) : sign ? texture(sign, true) : null },
    uBones: { value: options.bones ?? null },
    uTile: { value: tile },
    uBump: { value: bump },
    uRust: { value: rust },
    uStain: { value: stain },
    uSoaked: { value: soaked },
    // Lamps in a train are seen from close by, so they burn lower.
    uGlow: { value: options.rides ? glow * 0.3 : glow },
    uLayer: { value: 0 },
    ...impostor?.uniforms,
  };
  material.userData = { uLayer: own.uLayer, late: Number(!!impostor || (!!kind && LATE.has(kind))), kind, ...(prepass && { depth: depthPaint(kind ? KINDS[kind] : 0, side, options) }) };
  // Marks and signs lie flat on what they are painted on.
  if (kind === "mark" || sign) Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, own);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace("#include <skinnormal_vertex>", `#include <skinnormal_vertex>\n${VERTEX_NORMAL}`).replace("#include <skinning_vertex>", `#include <skinning_vertex>\n${VERTEX_MOVE}`).replace("#include <shadowmap_vertex>", `#include <shadowmap_vertex>\n${VERTEX_TAIL}`);
    const lights = THREE.ShaderChunk.lights_fragment_begin.replace("getSunLightInfo( sunLight, directLight );", "getSunLightInfo( sunLight, directLight );\n #if KIND == KIND_LEAF || KIND == KIND_CANOPY\n float hall_ = 0.;\n directLight.color *= sunThrough(vWorld, uSun) * sunHere;\n #else\n float hall_ = insideHall(vWorld);\n directLight.color *= sunThrough(vWorld, uSun) * sunHere * (1. - .85 * smoothstep(3., 11., hall_));\n #endif");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform vec3 uSunColor;\n${FRAGMENT_HEAD}`)
      .replace("#include <envmap_physical_pars_fragment>", TWO_SKIES)
      .replace("#include <map_fragment>", gray.on ? COLOR + GRAY : COLOR)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(roughHere, .04, 1.);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metalHere;")
      // The bump is worked out in the space of the texture and added to the smooth normal.
      .replace("#include <normal_fragment_maps>", BUMP)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = glowColor * glowing;")
      .replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>\n${SAIL_MIRRORS}`)
      .replace("#include <lights_fragment_begin>", `${lights}\n${LAMPLIGHT}`)
      .replace("#include <lights_fragment_maps>", `${SKY_ON_LEAVES}\n${SKY_SHARE}`)
      .replace("#include <dithering_fragment>", "outData = vec4(oct(inverseTransformDirection(normal, viewMatrix)), wetHere, KIND == KIND_SEA ? 1.25 : float(THING));");
    if (impostor) shader.fragmentShader = shader.fragmentShader.replace("varying vec3 vViewPosition;", "vec3 vViewPosition;").replace("#include <normal_pars_fragment>", "vec3 vNormal;")
      .replace("#include <shadowmap_pars_fragment>", THREE.ShaderChunk.shadowmap_pars_fragment.replace("varying vec4 vSunShadowWorldPosition;", "vec4 vSunShadowWorldPosition;").replace("varying vec3 vSunShadowWorldNormal;", "vec3 vSunShadowWorldNormal;"));
  };
  const programKey = JSON.stringify(material.defines);
  material.customProgramCacheKey = () => programKey;
  if (key) paints.set(key, material);
  return material;
}

const BUMP = /* glsl */ `
#ifdef OWN_SPACE
  // Carry the change in the normal over from the model's own space.
  vec3 change = bumpN - flatN;
  vec3 a_ = dFdx(vSpot), b_ = dFdy(vSpot), p_ = dFdx(-vViewPosition), q_ = dFdy(-vViewPosition);
  float aa = dot(a_, a_), bb = dot(b_, b_), ab = dot(a_, b_), det_ = max(KIND == KIND_BAKED ? 1e-20 : 1e-12, aa * bb - ab * ab);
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
