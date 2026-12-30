import * as THREE from "three";
import { AIR } from "../../look/air";
import { THICK_LAYER, view } from "../../look/drift";
import { paint, shared, texture } from "../../look/paint";
import { SEA as WAVES } from "../../look/sea";
import { HAZE, SKY } from "../../look/sky";
import { load } from "../../world/models";
import { seaShape } from "../../world/sea";
import type { Drawing } from "../place";
import { bearing, shaft } from "../../world/level";
import { woodsAt } from "../../world/hills";
import { FACE, HEADLAND, HUB_LAMPS, LAMPS, SEA, headland, inside, sootAt } from "./fan-works";

/** What the mist, the sea and the steel share. All of it is measured from the shaft, and positive z points out of the duct. */
const CHAMBER = /* glsl */ `
${WAVES}
uniform vec3 shaft; uniform mat3 basis; uniform float angle;
const vec3 gold = vec3(1., .43, -.15);
/** The yellow light sits in the mist behind the blades. */
const vec3 SOURCE = vec3(21.5, -7., -11.);

/** How much light gets past the turning blades to a point in front of them. \`soft\` blurs their edges by that many more meters. */
float beam(vec3 q, float soft) {
  vec2 at = mix(SOURCE.xy, q.xy, -SOURCE.z / (-SOURCE.z + max(0., q.z)));
  float r = length(at), blur = .3 + soft + max(0., q.z) * .13;
  float t = clamp((r - 3.75) / 25.95, 0., 1.);
  float a = atan(at.y, at.x) - angle - .36 * (t - .5);
  float off = (fract(a * .95493 + .5) - .5) * 1.0472 * r;
  float edge = abs(off) - (1.4 + 3.2 * sin(2.51327 * pow(t, .9)));
  return smoothstep(-blur, blur, edge) * smoothstep(3., 5., r);
}
/** Yellow light that arrives at a point. */
float glowAt(vec3 q) {
  vec3 to = q - SOURCE;
  return (q.z > 0. ? beam(q, 0.) : 1.) / (1. + dot(to, to) / 150.);
}
`;

const vertexShader = /* glsl */ `
${CHAMBER}
uniform float uTime;
out vec3 p, n, local;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  local = position;
  #ifdef WATER
    // The mean level climbs where the swell is squeezed into the duct.
    vec2 q = fromShaft(world.xz);
    world.y = STILL + seaAt(world.xz, uTime, runs(q, chart(world.xz).r)) + 2. * smoothstep(33., 12., q.y);
  #endif
  p = basis * (world.xyz - shaft);
  n = basis * mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const fragmentShader = /* glsl */ `
${AIR}
${CHAMBER}
in vec3 p, n, local;
layout(location = 0) out vec4 color;
layout(location = 1) out vec4 data;
uniform float polish, uFill;
uniform vec3 tone, uAirLight; uniform vec4 uLampAt[${LAMPS.length}];
uniform sampler2D paintMap, rustMap;
/** The middle of the mouth, and how many meters from it the fan still gilds the sea. */
const vec2 MOUTH = vec2(0., 34.); const float GILT = 170.;
#ifdef WATER
/** A slanted cut through the box of noise. It goes on for some thirty bumps before it comes near itself again, where a straight cut repeats after eight. */
const mat2x3 CUT = mat2x3(-.665, 0., .747, .567, -.652, .504); const vec3 ACROSS = vec3(.487, .758, .433);
float patches(vec2 xz, float level) {
  float size = exp2(level);
  return cloud(CUT * (xz * vec2(.6, 1.) + vec2(0., uTime * .25)) / size + ACROSS * uTime * .7 / sqrt(size) + level * 2.7).r;
}
/** Where the water glints, from 0 to 1, in patches about \`grain\` meters long. */
float glints(vec2 xz, float grain) {
  float level = max(-1., log2(grain)), low = floor(level), part = level - low;
  return .5 + (mix(patches(xz, low), patches(xz, low + 1.), part) - .5) * inversesqrt(part * part + (1. - part) * (1. - part));
}
#endif

void main() {
  vec3 N = normalize(n) * (gl_FrontFacing ? 1. : -1.);
  vec3 eye = basis * (cameraPosition - shaft), V = normalize(eye - p);
  float away = distance(eye, p);
  vec3 c = vec3(0.);
  float wet = 0.;
  // Dusk from the mouth, and what little light the walls throw back.
  float front = smoothstep(4., 33., p.z);
  vec3 dusk = mix(vec3(1.2, 1., .8) * dot(uAirLight, vec3(.33)), uAirLight, .35) * mix(.02, .26, front);
  vec3 warm = vec3(.032, .029, .031) * exp(-max(0., -p.z) * .012);

#ifdef WHITE
  c = vec3(2.1, 1.75, 1.05) * mix(1., .55, smoothstep(60., 160., -p.z));
#elif defined(LAMP)
  // A bright thread inside, and glass that glows amber around it.
  float core = pow(max(0., dot(N, V)), 2.5);
  c = mix(vec3(.9, .26, -.07), vec3(2.6, 1.0, -.16), core * core * core);
#elif defined(WATER)
  // How many meters of water one pixel covers, away from the eye. Anything smaller would flicker and form patterns. A derivative has to come before any discard.
  float covers = away * length(dFdx(V)) / max(.03, V.y);
  // Outside the duct lies the sea of the estuary. There this only adds the gold that the fan throws on it.
  float ours = inDuct(p.xz);
  #ifdef GILDED
    if (ours == 1. || length(p.xz - MOUTH) > GILT) discard;
  #else
    if (ours <= turns(gl_FragCoord.xy)) discard;
  #endif
  vec2 at = (transpose(basis) * p + shaft).xz;
  float high = runs(p.xz, chart(at).r), h = swell_(at, uTime).x + chop(at, uTime);
  float E = clamp(covers, .16, 2.);
  #define HEIGHT(xz) (seaAt(xz, uTime, high) + detail(xz, uTime, high))
  float level = HEIGHT(at);
  N = basis * normalize(vec3(level - HEIGHT(at + vec2(E, 0.)), E, level - HEIGHT(at + vec2(0., E))));
  N = normalize(mix(N, vec3(0., 1., 0.), smoothstep(18., 120., away) * .82));
  float inside = smoothstep(36., 24., p.z);
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  // Far away, glints and foam smaller than a pixel melt together.
  float blur = smoothstep(60., 150., away);
  float fresnel = .03 + .97 * pow(1. - max(0., dot(N, V)), 5.);
  // Water: nearly black, green where a crest is thin.
  c = vec3(.005, .008, .011) + vec3(.009, .015, .016) * smoothstep(.1, 1.3, h);
  c += fresnel * mix(uAirLight * mix(.36, .9, blur), vec3(.075, .066, .055), inside);
  float glint = glints(p.xz, mix(1.7, .9, inside) * covers);
  vec3 shine = vec3(0.);
  // What the surface mirrors of the mist: gold where the ray finds it between the blades.
  if (R.z < -.02) {
    vec3 hit = p + R * ((-7. - p.z) / R.z);
    if (p.z < -7.) hit = p + R * 6.;
    float d = length((hit.xy - SOURCE.xy) * vec2(.8, .7));
    float past = p.z > 0. ? beam(p + R * (-p.z / R.z), .05 * (1. - inside) * distance(p, hit)) : 1.;
    // Rough water draws the light out towards the eye, in fewer and fainter glints, but hardly to the sides.
    float kept = smoothstep(60., 16., length(hit.xy)) * smoothstep(GILT, 60., length(p.xz - MOUTH));
    // From the side, the rim of the mouth and the cliff hide it.
    float side = abs(p.x + R.x * max(0., (MOUTH.y - p.z) / R.z));
    kept = smoothstep(35., 25., side) * mix(kept * kept * smoothstep(38., 26., abs(hit.x)), step(length(hit.xy), 34.), inside); float few = .14 * (1. - kept);
    float shown = exp(-d * d / mix(620., 170., inside)) * mix(1.9, smoothstep(-9., 6., p.x), inside) * past * kept;
    shine = mix(vec3(1., .37, -.12), gold, inside) * shown * mix(.05 + fresnel, .008 + 1.3 * fresnel, inside) * mix(10., 6., inside) * smoothstep(.44 + few, .68 + few, glint) * mix(1., smoothstep(9., 26., away), inside);
    // From the harbor, the water in the mouth lies so flat to the eye that its glints would run together in one bright patch.
    shine /= 1. + .5 * inside * smoothstep(25., 60., away) * shine.r;
  }
  #ifdef GILDED
    c = shine;
  #else
    c += shine;
  #endif
  float lit = glowAt(p + vec3(0., 1., 0.));
  c += gold * lit * .16 * pow(max(0., dot(N, normalize(SOURCE - p))), 6.);
  // Foam lies on the crests, trails down their backs, and piles up along the walls.
  float shore = inside * smoothstep(5.5, .6, sqrt(max(0., 31.7 * 31.7 - p.y * p.y)) - abs(p.x));
  float rim = (1. - inside) * smoothstep(11., 2., p.z - 28. - 27. * smoothstep(33., 47., -p.x) + .33 * max(0., p.x - 46.)) * smoothstep(20., 30., abs(p.x) + 6.);
  float crest = smoothstep(mix(.0, -.1, inside), mix(.9, .75, inside), h) * .9 + .8 * max(shore, rim * ours * ours);
  float grit, foam = foamAt(at, uTime, crest, high, away, grit);
  #ifndef GILDED
  c = mix(c, vec3(.52, .52, .50) * (.45 + .75 * grit) * (mix(vec3(dot(uAirLight, vec3(.33))), uAirLight, .5) * mix(1.9, .5, inside) + vec3(.34, .31, .26) * inside) + gold * lit * .45 * (.4 + grit), foam * .9 * (1. - .75 * blur));
  #endif
  wet = (1. - inside) * .35 * (1. - foam);
  #ifdef GILDED
    color = vec4(max(vec3(0.), c * (1. - .9 * foam) * (1. - ours)), 0.); data = vec4(0.);
    return;
  #endif
#else
  float r = length(p.xy);
  vec3 lead = normalize(SOURCE - p);
  #ifdef CASING
    vec2 uv = vec2(atan(p.y, p.x) * 31.7, abs(N.z) > .7 ? r : p.z);
  #elif defined(ROTOR)
    // Scratches run the way the blade moves.
    float own_ = floor(atan(local.y, local.x) * .95493 + .5) * 1.0472;
    vec2 uv = mat2(cos(own_), -sin(own_), sin(own_), cos(own_)) * local.xy;
  #else
    vec2 uv = abs(N.x) > .7 ? local.zy : abs(N.y) > .7 ? local.xz : local.xy;
  #endif
  float fleck = texture(paintMap, uv / 3.1).r * 4., rust = texture(rustMap, uv / 4.7).r * 4.;
  float broad = cloud(vec3(uv * .12, 3.)).r, patchy = cloud(vec3(uv * .5, 9.)).g;
  float close_ = smoothstep(24., 6., away), scuff = texture(paintMap, uv / .9 + .3).r * 4.;
  float wear = (.55 + .3 * fleck + .5 * (broad - .5)) * mix(1., .35 + .65 * scuff, close_);
  rust *= mix(1., .6 + .4 * texture(rustMap, uv / 1.3).r * 4., close_);
  vec3 base = tone;
  float gloss = polish;
  // Out in the harbor the steel lies under the open sky.
  float open = smoothstep(30., 44., p.z) * (1. + uFill);
  #ifdef GRATE
    base = mix(base, vec3(.30, .32, .32), smoothstep(30., 44., p.z)); // zinc, which the sea air keeps free of soot
  #endif
  #ifdef PLATES
    // Big plates, each rolled and painted on its own, with a seam and rivets around it.
    vec2 size = vec2(8.3, 8.), cell = floor(uv / size + vec2(0., .06)), in_ = (fract(uv / size + vec2(0., .06)) - .5) * size;
    float own = hash(vec3(cell, 2.)), other = hash(vec3(cell, 7.));
    base = own < .36 ? vec3(.026, .023, .025) : own < .56 ? vec3(.042, .030, .036) : own < .82 ? vec3(.078, .069, .060) : vec3(.056, .048, .043);
    base *= .8 + .5 * other;
    vec2 off = size * .5 - abs(in_);
    float seam = min(off.x, off.y), keep = smoothstep(130., 40., away);
    base *= mix(1., mix(.28, 1., smoothstep(.03, .10, seam)), keep);
    base *= 1. + .5 * smoothstep(.34, .22, seam) * smoothstep(.1, .16, seam) * keep; // the lap catches light
    vec2 one = vec2((fract(in_.y / .8) - .5) * .8, off.x - .42), two = vec2((fract(in_.x / .83) - .5) * .83, off.y - .42);
    if (length(two) < length(one)) one = two;
    float studs = smoothstep(.085, .07, length(one)) * smoothstep(70., 25., away), under = smoothstep(.17, .08, length(one - vec2(0., .02))) * smoothstep(40., 15., away);
    base = mix(base * (1. - .5 * under), base * 1.3 + .008, studs);
    N = normalize(N + studs * 7. * (one.x * vec3(0., 0., 1.) + one.y * vec3(0., 1., 0.)));
    // Rust weeps from a few seams, and the rest of a plate stays calm.
    float drip = smoothstep(.60, .86, cloud(vec3(uv.x * .8, uv.y * .10, 5.)).r) * step(.45, other);
    base = mix(base, vec3(.060, .030, .016) * (.5 + .6 * rust), drip * .55);
  #endif
  #ifdef WALL
    // Rolled plates over each other, riveted along both sides of a joint, with a long seam at the height of a person and streaks that run down from it.
    vec2 face = abs(N.z) > .7 ? local.xy : abs(N.y) > .7 ? local.zx : local.zy;
    vec2 lap = vec2(abs(fract(face.x / 5.6 + .5) - .5) * 5.6, abs(fract(face.y / 2.7 + .32) - .5) * 2.7);
    float joint = min(lap.x, lap.y), run = texture(paintMap, vec2(face.x * .9, face.y * .22)).r * 4., grain_ = texture(paintMap, vec2(face.x * .35, face.y * .05) + .4).r * 4.;
    float fine = mix(1., texture(paintMap, face * 1.9 + .2).r * 4., .5 * close_);
    base *= (.55 + .45 * run) * (.6 + .4 * grain_) * (.7 + .6 * broad) * fine;
    base *= mix(.25, 1., smoothstep(.008, .03, joint)) * (1. + .7 * smoothstep(.07, .03, joint) * smoothstep(.01, .03, joint));
    vec2 one = lap.x < lap.y ? vec2(lap.x - .10, (fract(face.y / .225) - .5) * .225) : vec2((fract(face.x / .2333) - .5) * .2333, lap.y - .10);
    float stud = smoothstep(.030, .023, length(one)) * smoothstep(22., 8., away);
    base = mix(base * (1. - .5 * smoothstep(.07, .03, length(one + vec2(0., .012))) * smoothstep(22., 8., away)), base * 1.5 + .008, stud);
    N = normalize(N + stud * 12. * (abs(N.z) > .7 ? vec3(one, 0.) : abs(N.y) > .7 ? vec3(one.y, 0., one.x) : vec3(0., one.y, one.x)) + (vec3(fine, scuff, fine) - 1.) * .07 * close_);
    // Rust starts at a joint and runs down from there.
    float under_ = fract(-face.y / 2.7 - .32) * 2.7;
    base = mix(base, vec3(.070, .036, .018) * (.4 + .7 * rust), .6 * smoothstep(.54, .78, cloud(vec3(face.x * 2.4, face.y * .16, 2.)).r) * (.35 + .65 * exp(-under_ * 1.4)));
  #endif
  #if defined(ROTOR) && !defined(EDGE) && !defined(HUB)
    // Each blade is skinned with three rows of long sheets that follow its curve, lapped and riveted. A bare cap folds around the edge that meets the air.
    float t_ = clamp((r - 3.75) / 25.95, 0., 1.), half_ = 1.4 + 3.2 * sin(2.51327 * pow(t_, .9));
    float across = (fract((atan(local.y, local.x) - .36 * (t_ - .5)) * .95493 + .5) - .5) * 1.0472 * r, s_ = across / half_;
    float low_ = (s_ + .34) * half_, high_ = (s_ - .36) * half_, strake = step(0., low_) + step(0., high_), front_ = half_ - across;
    float along = r + 2.9 * strake + 1.3, sheet = floor(along / 8.6), own = hash(vec3(strake, sheet, 4.));
    float lengthwise = abs(low_) < abs(high_) ? low_ : high_, crosswise = (fract(along / 8.6 + .5) - .5) * 8.6;
    bool capped = front_ < .62;
    if (abs(front_ - .62) < abs(lengthwise)) lengthwise = .62 - front_;
    float seam = capped ? abs(lengthwise) : min(abs(lengthwise), abs(crosswise)), sharp = smoothstep(60., 18., away);
    float lap = capped || abs(lengthwise) < abs(crosswise) ? lengthwise : crosswise;
    float streak_ = texture(paintMap, vec2(across * .8, r * .09)).r * 4.;
    base = mix(vec3(.078, .067, .062), vec3(.094, .081, .071), own) * (.62 + .38 * streak_);
    // Rust runs outward from the laps, where the turning flings the water.
    float after = crosswise > 0. ? crosswise : crosswise + 8.6;
    base = mix(base, vec3(.095, .048, .026) * (.4 + .7 * rust), .7 * smoothstep(.50, .78, cloud(vec3(across * 1.1, r * .12, own * 9.)).r) * (.3 + .7 * exp(-after * .5)));
    // Spray and grit scour the front of the blade, most of all out where it moves fastest.
    float bare = capped ? .55 + .35 * fleck : smoothstep(2.6 * t_ + .7, .5, front_ + .9 * (fleck - 1.) + .7 * (streak_ - 1.)) * .75;
    base = mix(base, vec3(.24, .215, .185) * (.45 + .6 * scuff), clamp(bare, 0., 1.) * .8);
    base *= mix(1., .3, smoothstep(9.5, 4.5, r + 2.2 * (streak_ - 1.)));
    base *= mix(1., mix(.3, 1., smoothstep(.0, .035, abs(lap + .012))) * (1. + .55 * smoothstep(.07, .0, lap) * step(0., lap)) * (1. - .3 * smoothstep(-.22, 0., lap) * step(lap, 0.)), sharp);
    vec2 one = capped || abs(lengthwise) < abs(crosswise) ? vec2(seam - .11, (fract(r / .3) - .5) * .3) : vec2((fract(across / .3) - .5) * .3, seam - .11);
    float studded = step(0., capped ? 1. : lap);
    float stud = studded * smoothstep(.040, .031, length(one)) * smoothstep(26., 9., away);
    base = mix(base * (1. - .45 * studded * smoothstep(.085, .04, length(one)) * smoothstep(26., 9., away)), base * 1.6 + .010, stud);
    // The wind has pressed the middle of each sheet in, some more than others.
    float dent = .07 * own * crosswise / 4.3 * smoothstep(.0, .8, seam);
    N = normalize(N + (vec3(fleck, scuff, rust) - 1.) * .08 * close_ + stud * 9. * vec3(one, 0.) + dent * vec3(local.xy / max(r, 1.), 0.));
    gloss = mix(gloss, 1.8, clamp(bare, 0., 1.));
  #endif
  // Rust gathers where paint has let go, and more of it low down.
  float low = smoothstep(-6., -27., p.y);
  float gone = smoothstep(.64, .8, patchy * .7 + broad * .3 + .12 * low);
  base = mix(base, vec3(.056, .034, .021) * (.4 + .6 * rust), gone * .55);
  // The ring at the mouth has rusted brown all over.
  base = mix(base, vec3(.085, .052, .034) * (.4 + .6 * rust), .6 * smoothstep(31., 35., p.z));
  // The tide and the spray keep the foot of everything black and wet.
  float damp = max(smoothstep(-19.5, -25.5, p.y + 3. * (broad - .5)), .45 * smoothstep(.55, .75, broad));
  base *= mix(1., .42, damp); gloss = mix(gloss, 1.6, damp);
  base *= wear;
  #ifdef CASING
    // Relief from the paint, just enough to break up the shine.
    N = normalize(N + (vec3(fleck, rust, fleck) - 1.) * .05);
  #endif
  float near_ = glowAt(p);
  #ifdef CASING
    near_ *= mix(.16, .75, smoothstep(-34., -8., p.z) * smoothstep(-14., 4., p.y));
  #endif
  #ifdef WALL
    near_ *= .3;
  #endif
  float facing = max(0., dot(N, lead)), wrap = max(0., dot(N, lead) * .6 + .4);
  c = base * (dusk * (1.3 + .9 * N.z) + warm * (5.5 + 4. * N.y));
  c += base * gold * near_ * (8. * facing + 3. * wrap) * mix(1., .55, smoothstep(-6., -16., p.y) * smoothstep(20., 0., abs(p.z + 4.)));
  c += base * uAirLight * .5 * front * max(0., N.z);
  c += base * uAirLight * open * (.5 + .5 * N.y);
  // Shine: mist mirrored in wet steel, and the long gleam of dusk from the mouth.
  vec3 R = reflect(-V, N);
  float toMist = max(0., dot(R, lead));
  c += gold * near_ * gloss * (.05 * pow(toMist, 6.) + .16 * pow(toMist, 40.)) * (.4 + .8 * fleck);
  c += uAirLight * front * gloss * .06 * pow(max(0., R.z), 5.) * (.4 + .8 * fleck);
  // An edge with the light behind it burns.
  float rim = pow(1. - abs(dot(N, V)), 4.) * pow(max(0., dot(-V, normalize(SOURCE - eye))), 3.);
  #ifdef ROTOR
    // From the mouth the blades stand black against the mist. Close by, the eye gets used to the dark.
    c *= mix(.2, 1.5, smoothstep(34., 10., away));
    #ifdef EDGE
      c += gold * (.05 + 1.1 * smoothstep(-.35, .5, dot(N, normalize(vec3(SOURCE.xy, -9.) - p)))) * .55 * (.35 + .65 * rust);
    #endif
    c += gold * rim * .30 * wear;
  #else
    c += gold * rim * .10 * smoothstep(30., 0., p.z) * near_ * 6.;
  #endif
  #ifdef CASING
    // Long lamps at the shoulder of the tunnel light the ribs around them.
    float turn_ = atan(p.y, p.x + max(0., -p.z - 52.) * .3) - 2.62; turn_ -= 6.28318 * step(3.14159, abs(turn_)) * sign(turn_);
    c += base * vec3(1., .92, .82) * (.9 * exp(-turn_ * turn_ * 1.6) + .08) * smoothstep(-2., -14., p.z) * (.45 + 1.1 * abs(N.z)) * 1.5;
  #endif
  for (int i = 0; i < ${LAMPS.length}; i++) {
    vec3 to = uLampAt[i].xyz - p; float d2 = dot(to, to);
    if (d2 > 90.) continue;
    float fall = pow(1. - d2 / 90., 2.), at_ = max(0., dot(N, normalize(to)));
    c += uLampAt[i].w * vec3(1., .60, .24) * fall * smoothstep(.02, .12, d2) * (base * (6. * at_ + 1.) + gloss * .10 * pow(max(0., dot(R, normalize(to))), 24.) * fleck) / (.35 + d2);
  }
  #ifdef GRATE
    // Wet bars around dark holes. Light runs down them towards the eye.
    vec2 grid = abs(fract(local.xz * vec2(15., 15.)) - .5);
    float bars = smoothstep(.35, .43, max(grid.x, grid.y)), fade = smoothstep(.25, .8, max(fwidth(local.x), fwidth(local.z)) * 15.);
    bars = mix(bars, .22, fade);
    c *= mix(.06, .55, bars);
    vec3 up_ = normalize(vec3((fleck - 1.) * .10, 1., (rust - 1.) * .10));
    vec3 L = reflect(-V, up_), aim = normalize(vec3(mix(p.x, SOURCE.x, -.1), 1., -9.) - p);
    vec2 miss = vec2(atan(L.x, -L.z) - atan(aim.x, -aim.z), 0.);
    float streak = exp(-miss.x * miss.x * 110.) * smoothstep(-.1, .5, L.y + .3);
    // The zinc mirrors the sky, more the flatter it is seen.
    c += uAirLight * open * bars * (.05 + .5 * pow(1. - max(0., dot(up_, V)), 4.)) * (.4 + .6 * fleck) * step(.5, N.y);
    c += gold * streak * bars * (.5 + 1.8 * fleck * patchy) * smoothstep(31., 10., p.z) * smoothstep(26., 6., away) * step(.5, N.y);
    for (int i = 0; i < ${LAMPS.length}; i++) {
      vec3 to = uLampAt[i].xyz - p; if (dot(to, to) > 200.) continue;
      vec3 h_ = normalize(to) + V; vec2 s = h_.xz / h_.y - up_.xz;
      c += vec3(1., .46, .05) * exp(-dot(s, s) * 60.) * bars * fleck * .55 * step(.5, N.y);
    }
  #endif
#endif
  // The tunnel fades into gray damp air.
  float deep = max(0., -p.z);
  #ifndef WHITE
    c = mix(c, vec3(.040, .038, .039), (1. - exp(-deep * .012)) * .45);
  #endif
  color = vec4(c, 1.);
  N = N * basis;
  vec3 oct = N / dot(abs(N), vec3(1.));
  data = vec4(oct.z >= 0. ? oct.xy : (1. - abs(oct.yx)) * sign(oct.xy + .00001), wet, 1.);
}`;

/** Walks through the bore along every ray and gathers the light that hangs in it. */
const MIST_VERTEX = /* glsl */ `
out vec3 vAt; out float vDeep;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; vec4 v = viewMatrix * w; vDeep = -v.z; gl_Position = projectionMatrix * v; }`;
const MIST = /* glsl */ `
precision highp float; in vec3 vAt; in float vDeep; layout(location = 0) out vec4 c; layout(location = 1) out vec4 outShade;
uniform highp sampler2D uDepth; uniform sampler2D uData; uniform vec2 uPixel; uniform vec3 uEye, uAirLight; uniform float uIndoors;
${AIR}${SKY}${HAZE}
${CHAMBER}
const float R = 31.4, FAR_ = -44., NEAR_ = 40.;
/** Whether the eye is out in the harbor, from 0 to 1. */
float outside;
float body(vec3 q, out float spray, out float smoke) {
  // The bank behind the blades has two hearts: a large one by the right wall and one around the shaft.
  vec3 e = (q - SOURCE) / vec3(10., 16., 10.), f = (q - vec3(-4., 6., -13.)) / vec3(17., 13., 9.);
  float bank_ = max(exp(-dot(e, e) * 1.2), mix(.25, 1.3, outside) * exp(-dot(f, f) * 1.2));
  float low = smoothstep(-13., -27., q.y);
  float d = .0009 * smoothstep(38., 10., q.z) * (1. + 2. * low);
  spray = smoke = 0.;
  if (bank_ < .02 && low <= 0.) return d;
  // It is torn by the draft, down to wisps a meter across.
  vec3 s = q * vec3(.10, .085, .10) + vec3(.05, -.07, .10) * uTime;
  vec2 big = cloud(s * .7), mid = cloud(s * 2.2 + vec3(big.r, big.g, 0.) * 1.6), small = cloud(s * 6.4 + vec3(mid.g, mid.r, big.g) * 1.2);
  float torn = big.r * .40 + mid.r * .38 + small.r * .22;
  d += bank_ * mix(smoothstep(.44, .78, torn + bank_ * .05) * .18, smoothstep(.47, .64, torn + bank_ * .10) * .32, outside) * smoothstep(-1., -7., q.z);
  // Smoke that the light does not get through, drifting around the bank and past the edges of the blades.
  smoke = smoothstep(.49, .62, big.g * .40 + mid.g * .38 + small.g * .22) * smoothstep(.02, .3, bank_) * smoothstep(9., -1., q.z) * mix(.09, .20, outside);
  // Spray where the swell breaks against the walls.
  float wall = smoothstep(9., 1., sqrt(max(0., 990. - q.y * q.y)) - abs(q.x));
  spray = low * low * (.10 + wall) * smoothstep(.50, .64, mid.r * .42 + big.g * .28 + small.g * .30) * smoothstep(NEAR_, 27., q.z) * smoothstep(-60., -20., q.z) * .30;
  return d;
}
void main() {
  outShade = vec4(0.); // the shade under the mist stays as it is
  vec2 uv = gl_FragCoord.xy * uPixel * 2.; vec4 data = texture(uData, uv);
  if (data.w > 3.5) discard;
  float z = texture(uDepth, uv).r * 2. - 1.;
  float deep = data.w < .5 ? 3000. : 2. * .12 * 3000. / (3000.12 - z * 2999.88);
  vec3 ray = vAt - uEye; float long_ = length(ray); ray /= long_;
  float end = long_ * deep / vDeep;
  vec3 eye = basis * (uEye - shaft), dir = basis * ray;
  // Where the ray enters and leaves the bore.
  float a = dot(dir.xy, dir.xy), b = dot(eye.xy, dir.xy), k = dot(eye.xy, eye.xy) - R * R, h = b * b - a * k;
  if (h < 0.) discard;
  h = sqrt(h);
  float t0 = max(0., (-b - h) / a), t1 = min(end, (-b + h) / a);
  float z0 = (NEAR_ - eye.z) / dir.z, z1 = (FAR_ - eye.z) / dir.z;
  t0 = max(t0, min(z0, z1)); t1 = min(t1, max(z0, z1));
  if (t1 <= t0) discard;
  // Seen from the harbor, the damp air on the way turns the glow amber and fills the whole ring with it.
  outside = smoothstep(34., 62., eye.z);
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  // Steps of about two meters, and never more than thirty.
  int steps = clamp(int((t1 - t0) / 1.9), 6, 30);
  float step_ = (t1 - t0) / float(steps), clear_ = 1., reach = 0.; vec3 light = vec3(0.);
  for (int i = 0; i < steps; i++) {
    float t = t0 + (float(i) + jitter) * step_; vec3 q = eye + dir * t;
    float spray, smoke, d = body(q, spray, smoke);
    if (d + spray + smoke < .0004) continue;
    d += .020 * outside * smoothstep(3., -6., q.z); spray *= 1. + 1.6 * outside;
    float glow = glowAt(q);
    vec3 e = q - SOURCE; float heart = exp(-dot(e, e) / 140.);
    // Billows shade themselves: it is darker where there is more mist on the way to the light.
    vec3 on = q + normalize(SOURCE - q) * 2.6, s_ = on * vec3(.10, .085, .10) + vec3(.05, -.07, .10) * uTime;
    float ahead = d > .004 ? cloud(s_ * 2.2).r : 0.;
    if (d > .004 && outside < 1.) ahead = mix(ahead * .55 + cloud(s_ * 6.4 + .3).r * .45, ahead, outside);
    float veil = d > .004 ? exp(-mix(5.2, 4.5, outside) * smoothstep(.36, .68, ahead)) : .6;
    vec3 f_ = q - vec3(-4., 6., -13.); heart = max(heart, mix(.3, 1.2, outside) * exp(-dot(f_, f_) / 190.));
    float hot = mix(.56, 1., outside) * (glow * 1.2 + heart * mix(1.9, 4.4, outside)) * (.06 + 1.2 * mix(veil * veil * 2.2, veil, outside));
    hot *= 1.25;
    vec3 lit = mix(mix(vec3(.90, .36, .04), vec3(1., .36, -.04), outside), mix(vec3(1., .35, -.10), gold, outside), smoothstep(.1, 1.9, hot)) * hot + vec3(.02, .017, .013) + uAirLight * .12 * smoothstep(0., 34., q.z);
    vec3 white = gold * glow * .5 + vec3(.055, .050, .042) + uAirLight * .55 * smoothstep(0., 30., q.z);
    float total = d + spray + smoke, through = exp(-total * step_);
    light += clear_ * (1. - through) * (lit * d + white * spray + (mix(vec3(.32, .13, .02), gold * .06, outside) * glow + mix(vec3(.050, .034, .020), vec3(.036, .032, .029), outside)) * smoke) / total;
    reach += clear_ * (1. - through) * t;
    clear_ *= through;
    if (clear_ < .02) break;
  }
  light *= mix(vec3(1.), vec3(1.1, .86, light.b < 0. ? 1.5 : .85), outside);
  // Bright yellow stays yellow instead of bleaching.
  light /= 1. + .6 * max(0., light.r - .9);
  // The haze on the way to it covers it like the rest of the city.
  float much = 1. - clear_, dist = reach / max(much, 1e-4), y = uEye.y + ray.y * dist;
  light = mix(light, hazeAt(ray, y, uEye.y) * (1. - .9 * uIndoors) * much, hazed(dist, y, uEye.y));
  c = vec4(light, much);
}`;

export async function drawFanWorks(): Promise<Drawing> {
  const world = new THREE.Group();
  world.position.copy(shaft);
  world.rotation.y = bearing;
  const angle = { value: 0 };
  const chamber = {
    basis: { value: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationY(-bearing)) },
    shaft: { value: shaft }, angle, uNoise: shared.uNoise, uClouds: shared.uClouds, uChart: shared.uChart, uWaves: shared.uWaves, uDrift: shared.uDrift, uSea: shared.uSea, uTide: shared.uTide,
  };
  const material = (tone: string, polish: number, ...kinds: string[]) => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader, fragmentShader, side: THREE.DoubleSide, defines: Object.fromEntries(kinds.map((kind) => [kind, 1])),
    uniforms: {
      ...chamber, uTime: shared.uTime, uFill: shared.uFill, uAirLight: view.uAirLight, polish: { value: polish }, tone: { value: new THREE.Color(tone) },
      uLampAt: { value: LAMPS.map((spot) => new THREE.Vector4(...spot, HUB_LAMPS.includes(spot) ? 6 : 1)) },
      paintMap: { value: texture("paint", true) }, rustMap: { value: texture("rust", true) },
    },
  });
  const materials: Record<string, THREE.Material> = {
    fan_plate: material("#3a3536", 0.35, "CASING", "PLATES"), fan_rib: material("#4d4541", 0.4, "CASING"), fan_wall: material("#484543", 0.8, "WALL"), fan_stone: material("#4a4640", 0.5),
    steel: material("#352d27", 0.8), frame: material("#2a2627", 0.6), brass: material("#2c2119", 1.7), zinc: material("#6b645a", 1),
    grating: material("#3b3430", 1, "GRATE"), glaze: material("#8b8272", 1.6), ceramic: material("#fff", 1, "WHITE"), lamp: material("#fff", 1, "LAMP"),
    bolt: material("#4a423b", 1.5), red: material("#4f130c", 1.1), rope: material("#7d6d52", 0.1),
    fan_tool: material("#3f332b", 1.1), fan_can: material("#2f1812", 0.5), fan_rag: material("#3d352b", 0.1), fan_oil: material("#0c0a09", 2.6),
  };
  const [blade, hub, edge] = [material("#2b2125", 0.5, "ROTOR"), material("#352c2a", 0.8, "ROTOR", "HUB"), material("#54402a", 0.8, "ROTOR", "EDGE")];
  const turning: Record<string, THREE.Material> = { steel: blade, frame: hub, brass: edge };
  const [rotor, ...parts] = await Promise.all(["rotor", "duct", "walks"].map((part) => load(`fan-works-${part}`)));
  for (const part of [rotor, ...parts]) {
    part.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const { name } = node.material as THREE.Material;
      node.material = (part === rotor && turning[name]) || materials[name];
    });
    world.add(part);
  }
  const waves = new THREE.Mesh(new THREE.PlaneGeometry(74, 118, 164, 262).rotateX(-Math.PI / 2), material("#000", 1, "WATER"));
  waves.position.set(0, SEA, -16);
  waves.frustumCulled = false;
  world.add(waves);
  // The gold lies on the same waves as the sea, so it needs their exact shape.
  const gild = new THREE.Mesh(seaShape(), material("#000", 1, "WATER", "GILDED"));
  Object.assign(gild.material, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 });
  gild.frustumCulled = false;
  const gull = await load("bird");
  const birds = [[-7, -17, -2], [-9, -15, -5], [-12, -19, 2], [15, -9, 3], [17, -10, 4], [13, -6, 4]].map(([x, y, z]) => {
    const body = gull.clone();
    body.traverse((node) => {
      if (node instanceof THREE.Mesh) node.material = x < 0 ? materials.glaze : materials.frame;
    });
    body.scale.setScalar(x < 0 ? 0.8 : 0.6);
    world.add(body);
    return { body, x, y, z };
  });

  const outside = new THREE.Group();
  outside.add(world, gild, drawHeadland());
  const mist = new THREE.Mesh(
    new THREE.CylinderGeometry(31.6, 31.6, 118, 48).rotateX(Math.PI / 2).translate(0, 0, -19),
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: MIST_VERTEX, fragmentShader: MIST, uniforms: { ...shared, ...view, ...chamber },
      side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: true,
      // The picture of the steam holds how clear the air is, not how thick. The mist lies behind that steam.
      blending: THREE.CustomBlending, blendSrc: THREE.DstAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    }),
  );
  mist.layers.set(THICK_LAYER);
  mist.position.copy(shaft);
  mist.rotation.y = bearing;
  return {
    world: outside,
    air: mist,
    update(time, eye) {
      gild.position.set(eye.x, 0, eye.z);
      for (const { body, x, y, z } of birds) {
        const a = (time - 1) * 0.57 + x;
        body.position.set(x + 1.2 * Math.sin(a), y + 0.53 * Math.sin(a * 1.9), z + 1.8 * Math.cos(a));
        body.rotation.set(0.25, a, 0.36 * Math.sin(a));
      }
      rotor.rotation.z = angle.value = TURN - (time - 2) * 0.057;
    },
  };
}
/** How far the fan has turned at the moment of the paintings. */
const TURN = -0.035;

/** The cliff around the mouth and the land over it, drawn as one surface that fades smoothly from the hillside into sooty coastal rock. */
function drawHeadland() {
  const { from, to, step, rows } = HEADLAND;
  const columns = Math.round((to - from) / step) + 1;
  const points: THREE.Vector3[] = [];
  const locals: THREE.Vector3[] = [];
  const position: number[] = [];
  const uv: number[] = [];
  const soot: number[] = [];
  const index: number[] = [];
  const radius: number[] = [];
  const outside: boolean[] = [];
  const unspin = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < columns; i++) for (let row = 0; row < rows; row++) {
    const spot = headland(from + i * step, row);
    const here = spot.clone().sub(shaft).applyAxisAngle(unspin, -bearing);
    const r = Math.hypot(here.x, here.y);
    radius.push(row <= FACE ? r : 99);
    outside.push(inside(spot.x, spot.z) < 0);
    // Points around the hole are drawn in to its edge, under the ring.
    if (row <= FACE && r < 32.4 && r > 29.5) spot.add(new THREE.Vector3((here.x / r) * (32.4 - r), (here.y / r) * (32.4 - r), 0).applyAxisAngle(unspin, bearing));
    points.push(spot);
    locals.push(here);
    position.push(spot.x, spot.y, spot.z);
  }
  const heightOf = (i: number, row: number) => points[i * rows + row].y;
  for (let i = 0; i < columns; i++) for (let row = 0; row < rows; row++) {
    const idx = i * rows + row;
    const spot = points[idx];
    const here = locals[idx];
    // Openness to the sky, matching hills.draw.ts so gullies darken and spurs catch light.
    let sum = 0, count = 0;
    for (const reach of [2, 5]) for (const [di, dr] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const ni = i + di * reach, nr = row + dr * reach;
      if (ni < 0 || ni >= columns || nr < 0 || nr >= rows) continue;
      sum += (heightOf(ni, nr) - spot.y) / (reach * 3.2);
      count++;
    }
    const open = count ? THREE.MathUtils.clamp(0.62 - (sum / count) * 1.5, 0, 1) : 0.62;
    const s = sootAt(here, spot);
    const cliffFace = row <= FACE ? THREE.MathUtils.smoothstep(FACE - row, 0, 10) : 0;
    const ridge = row >= FACE - 2 ? THREE.MathUtils.smoothstep(row, FACE - 3, FACE + 1) : 0;
    const woods = Math.max(woodsAt(spot.x, spot.z) * (1 - cliffFace * 0.72), ridge * 0.35) * (1 - s * 0.6) / 2;
    uv.push(open, woods);
    soot.push(s);
  }
  for (let i = 0; i + 1 < columns; i++) for (let row = 0; row + 1 < rows; row++) {
    const at = i * rows + row;
    const corners = [at, at + 1, at + rows, at + rows + 1];
    if (corners.some((corner) => radius[corner] <= 29.5)) continue;
    // Beyond the join the valley already has its own hills, descending to the sea.
    if (corners.every((corner) => outside[corner])) continue;
    index.push(at, at + rows, at + 1, at + 1, at + rows, at + rows + 1);
  }
  const land = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
    .setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
    .setAttribute("aSoot", new THREE.Float32BufferAttribute(soot, 1))
    .setIndex(index);
  land.computeVertexNormals();
  const mesh = new THREE.Mesh(land, paint("fan_rock"));
  mesh.receiveShadow = true;
  return mesh;
}
