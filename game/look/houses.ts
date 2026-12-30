// How the houses of the lower city are painted: windows with depth and a reason to be lit, and slates that catch the light.
// `paint.ts` puts these into its materials, and `world/houses.ts` decides which wall gets which front.

/** What stands on a wall. The numbers are what the shader knows them by. */
export const FRONTS = { blind: 0, homes: 1, warehouse: 2, workshop: 3, store: 4, gable: 5, sawLight: 6, dormer: 7 } as const;
/** The width of a bay in each kind of front, and how high its ground floor is. Piers between the bays stand by the same numbers. */
export const BAYS: Record<number, { wide: number; ground: number }> = {
  [FRONTS.blind]: { wide: 4.5, ground: 4 },
  [FRONTS.homes]: { wide: 2.7, ground: 4 },
  [FRONTS.warehouse]: { wide: 3.4, ground: 4 },
  [FRONTS.workshop]: { wide: 5, ground: 7.2 },
  [FRONTS.store]: { wide: 4.5, ground: 4 },
};
/** How far the outer bays stay from the corners. */
export const CORNER = 0.9;
export const baysIn = (front: number, wide: number) => Math.max(1, Math.floor((wide - 2 * CORNER) / BAYS[front].wide + 0.3));

const lookup = (key: "wide" | "ground") => Object.entries(BAYS).map(([front, bay]) => `style == ${front} ? ${bay[key].toFixed(2)} : `).join("") + "3.";

export const HOUSE_VERTEX = { head: "in float aClosed; flat out int vClosed; in vec4 aFace, aHouse; out vec4 vFace; flat out vec4 vHouse;", tail: "vClosed = int(aClosed); vFace = aFace; vHouse = aHouse;" };

export const HOUSE_HEAD = /* glsl */ `
/** Meters along the wall and up from its foot, then its width and height. */
in vec4 vFace;
/** Which front it is, a number of its own, the color of its bricks, and how many of its rooms are awake. */
flat in vec4 vHouse;
// One bit per ground-floor bay. Leave the wall intact behind a door or raised paving.
flat in int vClosed;

/** Distance to the edge of an opening: half its width, its bottom, where its sides end, and how flat the arch over it is. */
float opening(vec2 p, vec4 o) {
  float middle = o.z - o.w;
  return p.y > o.z ? (o.w > 50. ? p.y - o.z : length(p - vec2(0., middle)) - length(vec2(o.x, o.w))) : max(abs(p.x) - o.x, o.y - p.y);
}
vec3 bricks(float t) {
  return t < .5 ? vec3(.040, .026, .022) : t < 1.5 ? vec3(.092, .041, .031) : t < 2.5 ? vec3(.051, .039, .042) : t < 3.5 ? vec3(.045, .047, .050) : t < 4.5 ? vec3(.095, .066, .040) : vec3(.42, .32, .21);
}
/** How deep in a room the line of sight meets the wall at one of its ends. */
float toEnd(float at, float slant, vec2 ends) {
  return abs(slant) < .001 ? 1e3 : max(0., (at - (slant > 0. ? ends.x : ends.y)) / slant);
}
/** Whether the thing at a spot has room between the end walls. One stands in every \`apart\` meters, and reaches \`half_\` to each side. */
float standing(float x, float apart, float shift, float half_, vec2 ends) {
  float middle = (floor(x / apart + shift) + .5 - shift) * apart;
  return step(ends.x + half_, middle) * step(middle, ends.y - half_);
}
/** A workshop behind the glass, from its floor up to \`top\`: brick at the back, lamps under the ceiling, a shaft with belts, and machines. \`ends\` says where the walls at the two ends of the house stand. Smaller things than \`soft\` blur. */
float workshopGlow(vec2 at, vec2 slant, vec2 ends, float seed, float top, float soft) {
  float s = soft + .015, deep = 5.5;
  bool below = at.y - slant.y * deep < 0., above = at.y - slant.y * deep > top;
  if (below) deep = at.y / slant.y;
  if (above) deep = (at.y - top) / slant.y;
  // From a sharp angle the wall at the end of the house comes before the one at the back.
  float end = toEnd(at.x, slant.x, ends);
  bool beside = end < deep;
  if (beside) { deep = end; below = above = false; }
  vec2 hit = at - slant * deep;
  float bay = fract(hit.x / 3.1 + seed) - .5;
  // Each lamp stands three meters in, so what lies nearer or deeper gets less of it.
  float light = .13 + 1.15 * exp(-.85 * length(vec3(bay * 3.1, hit.y - top + 1.2, (deep - 3.) * .8)));
  float made = 1.;
  if (below) made = .5 * (.8 + .3 * hash(vec3(floor(hit.x / .3), 3., seed))) * (1. - .5 * smoothstep(s, .0, abs(fract(hit.x / .3) - .5) * .3 - .135 + s));
  else if (above) made = mix(.34, .8, smoothstep(.12, .16, abs(fract(deep / .9) - .5)));
  else {
    // Pilasters between the bays, and shelves with stock on them. The end walls have them too, further from the lamps.
    float run = beside ? deep : hit.x, part_ = fract(run / 3.1 + seed) - .5;
    float shelf = fract(hit.y / .62), stock = hash(vec3(floor(run / .27), floor(hit.y / .62), seed * 31.));
    made = .8 + .25 * noise(vec3(vec2(run, hit.y) * vec2(4., 12.), seed));
    if (abs(part_) < .3 && hit.y < top - 1.7) made *= shelf < .08 + s ? .35 : shelf < .2 + .62 * stock ? .3 + .6 * fract(stock * 9.) : 1.;
    made *= mix(1., .55, smoothstep(.40, .42, abs(part_)));
    if (beside) made *= .6;
  }
  float glow = 1.1 * pow(light, 1.5) * made;
  // The lamps themselves: a cord, a tin shade and the bulb under it.
  vec2 lamp = at - slant * 3.; float hung = standing(lamp.x, 3.1, seed, .3, ends); lamp = vec2((fract(lamp.x / 3.1 + seed) - .5) * 3.1, lamp.y - top + 1.15);
  float shade = smoothstep(s, -s, max(abs(lamp.x) - .04 - .9 * max(0., .22 - lamp.y), abs(lamp.y - .1) - .12)), cord = smoothstep(.012 + s, .012, abs(lamp.x)) * step(.2, lamp.y);
  glow = mix(glow, .08, hung * max(shade, cord * .7)) + hung * (2.6 * smoothstep(.09 + s, .05, length(lamp + vec2(0., .05))) + .5 * exp(-4.5 * length(lamp + vec2(0., .08))));
  // A shaft runs along the room under the ceiling, and a belt goes down from it to every machine.
  vec2 near = at - slant * 1.9; float along = near.x / 2.7 + seed * 40., own = hash(vec3(floor(along), seed * 50., 1.)), x = (fract(along) - .5) * 2.7;
  float shaft = top - .75, wheel = .34 + .3 * own, hub = 1.5 + .5 * own;
  float stands = standing(near.x, 2.7, seed * 40., 1.1, ends);
  float dark = smoothstep(s, -s, max(abs(x) - .09, abs(near.y - shaft) - .24));
  dark = max(dark, .8 * smoothstep(.022 + s, .022, abs(abs(x) - mix(wheel * .92, .2, (near.y - hub) / (shaft - hub)))) * step(hub, near.y) * step(near.y, shaft));
  // The machine: a flywheel with spokes and a cast bed with a head at one end. Light catches their upper edges.
  vec2 round = vec2(x, near.y - hub); float r = length(round);
  float spokes = smoothstep(.03 + s, .03 - s, abs(sin(atan(round.y, round.x) * 2.5 + own * 6.)) * r * .4) * step(r, wheel);
  float body = min(max(abs(x) - 1.05, near.y - hub + .22), max(abs(x - .72) - .2 - .1 * own, near.y - hub - .2 - .3 * own));
  float cast_ = max(max(smoothstep(.05 + s, .05 - s, abs(r - wheel)), smoothstep(.09 + s, .09, r)), max(spokes, smoothstep(s, -s, body)));
  float rim = smoothstep(.05, .0, abs(body)) * .3 + smoothstep(.03, .0, abs(r - wheel - .03)) * .3 * step(0., round.y);
  float rod = smoothstep(.035 + s, .035 - s, abs(near.y - shaft)) * step(ends.x, near.x) * step(near.x, ends.y);
  return mix(glow, .05 + rim * light, max(max(dark * stands, rod) * .85, cast_ * stands));
}
`;

export const HOUSE_WALL = /* glsl */ `
{
  int style = int(vHouse.x + .5);
  float seed = vHouse.y, awake = vHouse.w * uAwake;
  vec3 out_ = normalize(cameraPosition - vWorld), right = normalize(cross(vec3(0., 1., 0.), flatN));
  vec2 f = vFace.xy, slant = vec2(dot(out_, right), out_.y) / max(.28, dot(out_, flatN));
  float wide = vFace.z, high = vFace.w, soft = max(.012, max(fwidth(f.x), fwidth(f.y)) * .8);
  float side = floor(right.x + .5) + 3. * floor(right.z + .5);
  // The wall itself: sooty bricks, darker towards the ground where the damp climbs, on a base of dressed stone.
  float soot = patches;
  // The picture of the bricks comes back every 1.6 m. Here every brick gets a tone of its own, and each sixth course shows the short ends, some burnt dark in the kiln.
  vec2 laid_ = vec2(along, vSpot.y) / uTile; float course_ = floor(laid_.y * 14. + .1), odd_ = mod(course_, 2.), show_ = smoothstep(.09, .03, soft);
  float ends_ = step(5., mod(course_, 6.)), cell_ = (laid_.x - .09 - .1 * odd_) * mix(5., 10., ends_);
  float each_ = hash(vec3(floor(cell_), course_, seed * 61. + side)), mortar_ = smoothstep(-.02, .10, tone.g - tone.r + .04) * show_;
  vec3 laidTone = tone * mix(1., mix(.68, 1.30, each_) * mix(1., mix(.45, 1., step(.42, fract(each_ * 7.))), ends_), show_ * (1. - mortar_));
  // Damp from the ground and leaks from the gutter eat the lime out of the joints. Where that got bad they were filled again, brick by brick, with pale new mortar.
  vec2 block_ = vec2(floor(cell_) / mix(5., 10., ends_), course_ / 14.) * uTile;
  float eaten_ = noise(vec3(block_ * vec2(.42, .55), seed * 90.)) * .7 + noise(vec3(block_ * 1.7, seed * 40.)) * .3 - .03 + .15 * smoothstep(4., 1., f.y) + .13 * smoothstep(3., .5, high - f.y);
  float filled_ = smoothstep(.635, .655, eaten_), hollow_ = smoothstep(.40, .56, eaten_) * (1. - filled_);
  laidTone = mix(laidTone, mix(vec3(1.), vec3(1.75, 1.66, 1.48), filled_) * mix(1., .38, hollow_) * laidTone, mortar_);
  vec3 brick = bricks(vHouse.z) * laidTone * mix(.85, 1.75, soot) * mix(.7, 1., smoothstep(0., 6., f.y));
  // Rain blackens pale bricks. On dark ones it leaves a dull gray film.
  float washed = smoothstep(.5, .8, weathering);
  brick = dot(bricks(vHouse.z), vec3(.33)) > .05 ? brick * mix(vec3(1.), vec3(.5, .49, .47), washed * .7) : mix(brick, vec3(.105, .102, .096) * laidTone, washed * .5);
  // Stone, paint and iron have a grain of their own. \`bricked\` says how much of the brick pattern shows at a spot.
  float grain_ = soft < .06 ? noise(vSpot * 8.) * .45 + noise(vSpot * 24.) * .3 + noise(vSpot * 67.) * .25 : .5, bricked = 1.;
  vec3 stone = vec3(.115, .112, .103) * mix(.7, 1.4, soot) * (.62 + .76 * grain_);
  float bay = ${lookup("wide")}, base = ${lookup("ground")};
  float plinth = style == 3 ? 1.1 : style == 1 && fract(seed * 5.) < .6 ? base : 1.4;
  if (style > 4) plinth = -1.;
  vec2 block = vec2(f.x + step(1., mod(f.y / .55, 2.)) * .6, f.y), joint = abs(fract(block / vec2(1.2, .55)) - .5) * vec2(1.2, .55);
  float joints = smoothstep(.035 + soft, .01, min(.6 - joint.x, .275 - joint.y)) * smoothstep(.3, .05, soft);
  float footed_ = step(f.y, plinth); vec2 inBlock_ = fract(block / vec2(1.2, .55)) - .5, edge_ = vec2(.6, .275) - abs(inBlock_) * vec2(1.2, .55);
  vec3 wall = mix(brick, stone * mix(.8, 1.2, hash(vec3(floor(block / vec2(1.2, .55)), seed * 23.))) * (1. - .55 * joints), footed_);
  bricked -= footed_;
  // Each block is dressed to a sloping edge, and rougher in the middle.
  vec2 dressed_ = footed_ * sign(inBlock_) * smoothstep(vec2(.07), vec2(.015), edge_) * .7 * smoothstep(.12, .03, soft);

  // Which bay and which floor this is, and what opening it has.
  float margin = style > 4 ? 0. : ${CORNER.toFixed(2)}, count = style > 4 ? 1. : max(1., floor((wide - 2. * margin) / bay + .3)), each = (wide - 2. * margin) / count;
  float column = clamp(floor((f.x - margin) / each), 0., count - 1.), x = f.x - margin - (column + .5) * each;
  bool ground = f.y < base && style < 5; float each0_ = each;
  float stair = floor(fract(seed * 23. + side * .37) * count);
  bool onStair = style == 1 && column == stair && mod(side + 4., 4.) < 2. && !ground && count > 2.;
  float rise = f.y - base - (onStair ? 1.6 : 0.), storey = ground ? 0. : 1. + floor(rise / 3.2), foot = ground ? 0. : base + (onStair ? 1.6 : 0.) + (storey - 1.) * 3.2;
  float tall = ground ? base : 3.2, y = f.y - foot;
  float h = hash(vec3(column + 7. * side, storey, seed * 77.)), hc = hash(vec3(column, 5. + side, seed * 31.));
  vec4 o = vec4(0., 9., 9., 99.); vec2 grid = vec2(.5, .62); float lit = 0., power = 1.; bool works = false, planks = false, sealed = style == 0;
  // Paired bays share a pier. Doors and stone surrounds fix the spacing at street level.
  if (!ground && style <= 4 && count > 1.) {
    float shift = (fract(seed * 17.) - .5) * .34 * each;
    float left = mod(column, 2.) * shift, rightEdge = column + 1. < count ? (1. - mod(column, 2.)) * shift : 0.;
    x -= .5 * (left + rightEdge);
    each += rightEdge - left;
    sealed = sealed || (style == 2 && h < .13);
  }
  float topStorey = 1. + floor((high - base - .5) / 3.2) - 1.;
  if (style == 1) {
    if (ground) { o = vec4(each * .5 - .42, .95, 2.75, 99.); grid = vec2(.75, 3.); lit = step(1. - awake * 1.4, h); planks = h < .3; }
    else {
      float slim = mix(.42, .56, fract(seed * 9.));
      o = vec4(slim, .8, storey >= topStorey ? 2.15 : 2.4, fract(seed * 7.) < .45 ? slim * .9 : 99.); grid = vec2(slim, .8);
      // Two or three rooms side by side make a home, and a home is awake or asleep.
      lit = step(1. - awake, hash(vec3(floor(column / 2. + fract(seed * 3. + storey * .37)), storey + 9. * side, seed * 55.)));
      if (hc < .1) o.x = 0.;
      if (onStair) { o = vec4(.36, .5, 2.3, .36); grid = vec2(.36, .55); lit = step(.35, fract(seed * 71.)); power = .5; }
    }
  } else if (style == 2) {
    o = vec4(.55, 1.05, 2.1, .6); grid = vec2(.37, .45); lit = step(1. - awake * .6, h);
    if (!ground && hc < .22) o.x = 0.;
  } else if (style == 3) {
    if (ground) { o = vec4(min(1.85, each * .5 - .6), 1.3, 4.3, .001); grid = vec2(.62, .7); works = true; lit = step(fract(seed * 13. + side * .29), .2 + awake * 3.); }
    else { o = vec4(each * .5 - .5, .75, 2.55, 99.); grid = vec2(.5, .6); lit = step(1. - awake, hash(vec3(storey, side, seed * 19.))); works = true; }
  } else if (style == 4) {
    if (!ground && storey >= topStorey) { o = vec4(each * .5 - .32, .7, 2.4, 99.); grid = vec2(.42, 1.7); lit = step(.55, hash(vec3(floor(column / 2.), side, seed * 47.))) ; works = true; power = .7; }
    // Halfway up a few arched windows light the stairs.
    else if (storey == max(1., floor(topStorey * .5))) {
      o = vec4(.72, .9, 1.95, .5); grid = vec2(.36, .45); lit = step(.45, h);
    }
    // The other floors only need air. Some of their small windows were bricked up when the walls grew warm.
    else if (!ground && count > 1.) { o = vec4(.42, 1.25, 2.05, .5); grid = vec2(.42, .4); sealed = h < .34; lit = step(1. - awake * .5, fract(h * 31.)); }
  } else if (style == 5) {
    x = f.x - wide * .5; y = f.y; foot = 0.; tall = high; h = fract(seed * 91. + side * .3);
    // Faded trade marks painted on either side of the loft window.
    vec2 stamp = vec2(abs(x) - wide * .26, y - high * .26) / min(1., high * .21);
    float rim = h < .5 ? length(stamp) : abs(stamp.x) + abs(stamp.y);
    float ink = min(abs(rim - .65) - .105, max(abs(stamp.x) - .29, abs(stamp.y) - .09));
    wall = mix(wall, mix(vec3(.44, .33, .18), vec3(.33, .05, .02), step(.6, seed)), .7 * soot * smoothstep(soft, -soft, ink));
    float r = clamp(high * .17, .45, .95);
    o = fract(seed * 17.) < .5 ? vec4(r, high * .4, high * .4, .001) : vec4(r * .75, high * .16, high * .16 + r * 1.5, r * .4);
    if (o.w < .01) o.y = high * .4 - .001;
    grid = vec2(.42, .42); lit = step(.62, h);
  } else if (style == 6) { x = f.x - wide * .5; y = f.y; o = vec4(wide * .5 - .12, .5, high - .16, 99.); grid = vec2(.62, .85); works = true; lit = step(.72 - awake * 2., fract(seed * 61.)); power = .8; }
  else if (style == 7) { x = f.x - wide * .5; y = f.y; o = vec4(wide * .5 - .17, .22, high - .3, 99.); grid = vec2(.45, .55); h = fract(seed * 61.); lit = step(1. - awake * 1.3, h); }
  // The bay in the middle is kept for what the wall tells about its past.
  else if (hc < .4 && !ground && column != floor((count - 1.) / 2.)) { o = vec4(1.1, .7, 2.2, 1.4); }
  if (ground && (vClosed & (1 << int(column))) != 0) o.x = 0.;
  if (style < 5 && foot + tall > high + .1) o.x = 0.;

  // Between its piers a plain wall is thinner, in tall panels under a row of small arches.
  if (style == 0 || style == 4) {
    float crest = high - (style == 4 ? 4.6 : 1.7), arches = abs(fract(x / .8 + .5) - .5) * .8;
    vec2 panel = vec2(each * .5 - .5 - abs(x), min(f.y - base - .35, crest + sqrt(max(0., .14 - arches * arches)) - .37 - f.y));
    float sunk = min(panel.x, panel.y), in_ = smoothstep(-soft, soft, sunk);
    wall *= mix(1.12, .74, in_) * (1. - .55 * in_ * smoothstep(.22 + soft, .0, sunk));
  }

  float hole = o.x < .05 ? 9. : opening(vec2(x, y), o);
  if (style == 5 && o.w < .01) hole = length(vec2(x, y - o.z)) - o.x;
  if (style < 5) {
    float own_ = hash(vec3(side + 11., seed * 83., 2.)), own2_ = fract(own_ * 57.), own3_ = fract(own_ * 311.);
    // A loading door below a window is gone, or a pipe between two bays. The hole is closed with brick from another load, toothed into the old courses.
    if (own_ < .6 && style > 0) {
      bool pipe_ = own2_ < .3;
      float bay_ = (wide - 2. * margin) / count, up_ = 1. + floor(own3_ * clamp(topStorey, 1., 4.));
      vec2 mid_ = vec2(margin + (floor(fract(own_ * 97.) * count) + (pipe_ ? 0. : .5)) * bay_, min(base + 3.2 * up_ - (pipe_ ? 1.6 : .1), high - 1.6));
      vec2 half_ = pipe_ ? vec2(.26, 2.9) : vec2(min(.8 + .35 * own3_, bay_ * .5 - .5), .95), in_ = abs(f - mid_) - half_;
      in_.x += .22 * floor(hash(vec3(floor(f.y / .15), sign(f.x - mid_.x), own_)) * 2.);
      float fixed_ = smoothstep(soft, -soft, max(in_.x, in_.y)) * step(plinth, f.y) * smoothstep(.2, .24, hole);
      wall = mix(wall, bricks(mod(floor(vHouse.z + .5) + 2., 5.)) * tone * mix(1.2, 1.8, soot), fixed_);
      wall = mix(wall, vec3(.15, .14, .125) * tone, .7 * fixed_ * smoothstep(.035 + soft, .012, -max(in_.x, in_.y)));
    }
    // The gutter has a leak. Below it a pale wall is black with soot, a dark one is white with lime from the mortar, and both are green where they never dry.
    if (own2_ < .5) {
      float at_ = f.x - margin - own3_ * (wide - 2. * margin), down_ = high - f.y, long_ = 5. + 9. * own_;
      float thread_ = noise(vec3(f.x * 7., f.y * .3, seed * 70.)), width_ = .38 + .07 * down_;
      float run_ = smoothstep(width_ * (.5 + thread_), width_ * .2, abs(at_)) * smoothstep(long_ * (.6 + .6 * thread_), long_ * .2, down_);
      wall = mix(wall, (dot(bricks(vHouse.z), vec3(.33)) > .06 ? vec3(.011, .011, .010) : vec3(.27, .26, .235) * smoothstep(.2, .75, noise(vec3(f.x * 23., f.y * .5, seed * 30.)) * .6 + thread_ * .5)) * tone, run_ * .8);
      roughHere -= .3 * run_ * smoothstep(.6, .3, thread_);
      wall = mix(wall, vec3(.040, .056, .022), run_ * .65 * smoothstep(.45, .7, thread_));
    }
    // Where a wall began to lean, rods through one of its floors pull it back. Iron plates outside hold their ends, and rust.
    if (style > 0 && count > 1. && fract(own_ * 173.) < .55) {
      vec2 at_ = vec2(f.x - margin - (column + .5 + .3 * (fract(own_ * 41.) - .5)) * each0_, f.y - base - 3.2 * floor(1. + fract(own_ * 613.) * max(1., topStorey - 1.)) - .12);
      if (abs(at_.x) < .5 && at_.y < .5 && at_.y > -2.2 && hash(vec3(column, own_, 8.)) < .75 && hole > .1) {
        float r_ = length(at_), plate_ = smoothstep(.21 + soft, .21 - soft, r_), nut_ = smoothstep(.05 + soft, .05 - soft, r_), web_ = smoothstep(.03 + soft, .02, min(abs(at_.x), abs(at_.y))) * plate_;
        float thread_ = noise(vec3(f.x * 19., f.y * .6, seed * 50.));
        float run_ = step(at_.y, 0.) * smoothstep(.20, .10, abs(at_.x)) * smoothstep(1.7 * thread_ + .3, .1, -at_.y) * smoothstep(.25, .6, thread_);
        wall = mix(wall, vec3(.075, .034, .016) * (.5 + grain_), .75 * run_ * (1. - plate_));
        wall *= 1. - .6 * smoothstep(.30, .20, length(at_ + vec2(0., .04))) * (1. - plate_);
        wall = mix(wall, mix(vec3(.022, .020, .020), vec3(.085, .040, .020), smoothstep(.45, .7, grain_)) * (1. + .5 * max(web_, nut_)), plate_);
        bricked *= 1. - plate_; dressed_ += plate_ * smoothstep(.09, .02, soft) * (at_ / max(r_, .01)) * (smoothstep(.16, .21, r_) + .5 * smoothstep(.03, .05, r_) * smoothstep(.08, .05, r_));
        roughHere = mix(roughHere, .6, plate_);
      }
    }
    // Smoke and steam from the workshops blacken the wall over their windows.
    if (ground && works && lit > .5) {
      float plume_ = noise(vec3(f.x * 2.1, f.y * .7, seed * 60.)) * .6 + noise(vec3(f.x * 7., f.y * 1.6, 4.)) * .4;
      wall = mix(wall, vec3(.012, .011, .011) * tone, .85 * smoothstep(1.5, .1, hole * (.55 + .9 * plume_)) * smoothstep(.0, .5, y - o.z - .7 * abs(x) + .5 * plume_));
    }
  }
  float inside = smoothstep(soft, -soft, hole);
  // Dressed stone around it, bright where rain runs off the sill, and a stain under that.
  // On the ground floor solid stones stand on the paint, up to where the arch springs. It stays behind them, or it would shine past their edges.
  bool framed_ = ground && !sealed && style < 4 && y < o.z;
  float band_ = framed_ ? .1 : .17, trim_ = style == 6 ? 0. : smoothstep(band_ + soft, band_ - soft, hole) * (style == 2 || sealed ? .35 : 1.);
  if (trim_ > 0. && o.x > .05) {
    // It is built of blocks, one long and one short up the sides, and wedges around an arch.
    float middle_ = o.w > 50. ? 99. : o.z - o.w, up_ = y > middle_ ? atan(y - middle_, abs(x)) * (o.x + .1) / .31 : (y - o.y) / .31, across_ = y > o.z && o.w > 50. ? x / .5 : up_;
    float gap_ = abs(fract(across_ + .5) - .5) * .31;
    wall = mix(wall, stone * 1.25 * mix(.82, 1.18, hash(vec3(floor(across_ + .5), sign(x), h * 31.))) * (1. - .5 * smoothstep(.014 + soft, .004, gap_) * smoothstep(.12, .03, soft)), trim_ * step(y, o.y + tall));
    bricked *= 1. - trim_ * step(y, o.y + tall);
  }
  float sill = 0.;
  if (o.x > .05 && style < 5) {
    sill = smoothstep(soft, -soft, max(abs(y - o.y + .08) - .065, abs(x) - o.x - .21)) * step(.1, o.y);
    wall = mix(wall, stone * 2.1, sill); bricked *= 1. - sill;
    // Rain leaves the sill at its two ends and carries the soot down in threads. Between them it only drips.
    float under_ = o.y - .17 - y, ends_ = exp(-9. * abs(abs(x) - o.x - .17)), thread_ = noise(vec3(f.x * 13., y * .5, seed * 40.)) * .6 + noise(vec3(f.x * 37., y * .9, seed * 9.)) * .4;
    float long_ = mix(.5, 2.1, ends_) * (.5 + thread_);
    wall *= 1. - (.35 + .35 * ends_) * step(0., under_) * smoothstep(long_, .0, under_) * smoothstep(.3, .62, thread_ + .35 * ends_) * smoothstep(o.x + .5, o.x + .2, abs(x));
  }
  diffuseColor.rgb = wall;
  // Warm spill from a lit window onto its stone sill, lintel and the brick around it.
  if (lit > .5 && o.x > .05 && !sealed && !planks && hole >= -soft) {
    vec3 warm_ = (works ? vec3(1., .44, .11) : vec3(1., .48, .15)) * power * uLampPower * uWindows;
    float edge_ = exp(-max(0., hole) * 2.8) * (.18 + .26 * smoothstep(o.z, o.y - .35, y));
    float catch_ = sill * .78 + trim_ * smoothstep(.28, 0., max(0., hole)) * .1 + edge_;
    glowColor = wall * warm_;
    glowing = catch_ * (1. - inside);
  }
  dressed_ += (1. - bricked) * .35 * (vec2(noise(vSpot * 21.), noise(vSpot * 21. + 7.)) - .5) * smoothstep(.05, .015, soft);
  bumpN = normalize(flatN + (bumpN - flatN) * bricked * (1. + .5 * hollow_ * mortar_) + right * dressed_.x + vec3(0., dressed_.y, 0.));
  if (hole < soft) {
    // Look into the opening: the brick beside it first, then the glass or the boards at its back.
    float deep = style == 6 ? .1 : sealed ? .1 : .26; vec2 q = vec2(x, y) - slant * deep;
    float back = opening(q, o); if (style == 5 && o.w < .01) back = length(q - vec2(0., o.z)) - o.x;
    float glass = smoothstep(soft, -soft, back), rimmed = smoothstep(-.075 - soft, -.075 + soft, back);
    vec2 bars = abs(fract(q / grid + .5) - .5) * grid;
    float bar = max(rimmed, (1. - smoothstep(.018, .018 + soft * 1.4, min(bars.x, bars.y))) * smoothstep(.16, .05, soft));
    float shade_ = mix(.35, 1., smoothstep(0., .5, o.z - q.y + .3));
    vec3 behind = brick * .8;
    vec3 glow_ = vec3(0.);
    if (sealed) behind = brick * .7 * shade_;
    else if (planks) {
      float plank = smoothstep(.015 + soft, 0., abs(fract(q.x / .24 + .5) - .5) * .24);
      vec3 dye = fract(seed * 29.) < .65 ? vec3(.040, .092, .076) : vec3(.098, .062, .038);
      // Paint that has flaked down to the gray wood, most of all low on the boards.
      float board_ = floor(q.x / .24 + .5), flaked_ = smoothstep(.56, .66, noise(vec3(q.x * 21., q.y * 3.1, h * 9.)) * .6 + noise(vec3(q.x * 60., q.y * 9., 3.)) * .3 + .16 * smoothstep(1.2, .0, q.y - o.y));
      behind = mix(dye * mix(.75, 1.2, hash(vec3(board_, h * 90., 4.))), vec3(.105, .092, .076) * (.6 + .8 * noise(vec3(q.x * 90., q.y * 5., 1.))), flaked_) * (1. - .6 * plank) * shade_;
      behind = mix(behind, dye * 2.2, smoothstep(.07, .05, abs(q.y - 1.1)));
      bumpN = normalize(mix(bumpN, flatN, inside * glass));
    } else {
      behind = mix(style == 6 ? vec3(.030, .036, .040) : vec3(.012, .015, .018), vec3(.030, .032, .033), bar);
      vec3 flame = works ? vec3(1., .40, .085) : mix(vec3(1., .34, .05), vec3(1., .46, .10), fract(h * 57.));
      // The room ends at the corners of the house, inside its walls. Dormers and roof lights have thin ones.
      float inset_ = style > 5 ? .1 : .3, bays_ = column * each + storey * 3.; vec2 ends = x - f.x + vec2(inset_, wide - inset_);
      float shine = lit < .5 ? 0. : works ? workshopGlow(q + vec2(bays_, 0.), slant, ends + bays_, fract(seed * 7. + column * .13), o.z + .55, soft) * 1.25 : dot(room(vec2(q.x, q.y - (o.y + o.z) * .5), slant * min(1., toEnd(q.x, slant.x, ends) / .5), fract(h * 57.)), vec3(.5, .5, 0.)) * (.55 + .75 * fract(h * 131.));
      // Behind a long roof light lie several shops. Some are dark, and each has lamps of its own.
      if (style == 6) {
        float shop = hash(vec3(floor((q.x - slant.x * 1.5) / 4.96 + seed * 7.), seed * 43., 2.));
        shine *= shop < .36 ? .07 : shop < .68 ? .5 : 1.5; flame = mix(flame, vec3(1., .56, .20), step(.55, fract(shop * 17.)));
      }
      // Some have a blind half down.
      if (!works && fract(h * 37.) > .62) shine *= mix(1., .35, step(mix(o.y, o.z, fract(h * 113.)), q.y));
      // Soot gathers along the bars and in the corners. No two panes are equally clean, and a broken one is boarded over.
      float pane = hash(vec3(floor(q / grid), h * 7.)), grime = smoothstep(.11, .0, min(bars.x, bars.y)) * (.4 + .6 * noise(vec3(q * 9., h * 5.))) * smoothstep(.12, .04, soft);
      shine *= (.82 + .3 * pane) * (1. - .55 * grime) * (works && pane > .965 ? .06 : 1.);
      glow_ = flame * shine * lit * power * (1. - .94 * bar) * glass;
      roughHere = mix(roughHere, mix(.09, .5, bar), inside * glass);
      bumpN = normalize(mix(bumpN, flatN + (pane - .5) * .05 * right, inside * glass));
    }
    vec3 reveal_ = wall * .55 * shade_;
    diffuseColor.rgb = mix(wall, mix(reveal_, behind, glass), inside);
    // Warm bounce onto the recessed brick reveal when the room is lit.
    vec3 revealGlow_ = vec3(0.);
    if (lit > .5 && !sealed && !planks) {
      vec3 warm_ = (works ? vec3(1., .44, .11) : vec3(1., .48, .15)) * power * uLampPower * uWindows;
      float low_ = .45 + .55 * smoothstep(o.z, o.y, y);
      revealGlow_ = wall * warm_ * low_ * .95 * (1. - glass);
    }
    glowColor = (glow_ * uWindows + revealGlow_) * inside;
    glowing = lit * inside * mix(.85, .95, glass);
  }
}
`;

/** Rows of slate, each with its own tone and tilt. Level roofs are laid with larger flags of the same stone. */
export const SLATES = /* glsl */ `
{
  bool level_ = abs(flatN.y) > .97;
  vec3 across = level_ ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), flatN)), up_ = cross(flatN, across);
  vec2 size = level_ ? vec2(1.25, .85) : vec2(.62, .46), s = vec2(dot(vSpot, across), dot(vSpot, up_));
  float soft = max(fwidth(s.x), fwidth(s.y)), show = smoothstep(size.y * .75, size.y * .15, soft), row = floor(s.y / size.y);
  s.x += size.x * (.5 * mod(row, 2.) + .22 * hash(vec3(row, 3., 1.)));
  vec2 k = floor(s / size), r = fract(s / size) * size;
  float h = hash(vec3(k, 7.)), h2 = fract(h * 57.);
  float gap = smoothstep(.02 + soft, .004, min(r.x, size.x - r.x)), lip = smoothstep(.03 + soft, .005, r.y), lit_ = smoothstep(.10 + soft, .04, r.y) - lip;
  vec3 slate = mix(vec3(.024, .030, .040), vec3(.054, .061, .072), h) * mix(1., .8 + .5 * h2, .6);
  // Broad stains, and moss where the water lingers. It starts in the joints and creeps out over the slates.
  slate *= mix(.65, 1.35, patches);
  float damp_ = smoothstep(.46, .66, 1. - patches), tuft = noise(vSpot * 7.) * .6 + noise(vSpot * 23.) * .4;
  float moss = damp_ * smoothstep(.62, .40, tuft + .55 * smoothstep(0., .16, min(min(r.x, size.x - r.x), min(r.y, size.y - r.y))) - .25 * damp_);
  diffuseColor.rgb = slate * mix(1., tone.g, .7) * (1. - show * .7 * max(gap, lip)) * (1. + show * 1.5 * lit_);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.030, .036, .010), vec3(.085, .090, .024), noise(vSpot * 31.)), moss * .85);
  bumpN = normalize(bumpN + show * (across * (h - .5) * .16 + up_ * ((h2 - .5) * .16 - lit_ * .5)));
  roughHere = mix(.26, .5, fract(h * 13.)) + roughTone * .5;
  // A few slates are worn as smooth as glass, and flash when the sun is low.
  float sleek = step(.86, fract(h * 91.)) * (1. - moss) * (1. - show * max(gap, lip));
  roughHere = mix(roughHere, .2, sleek); metalHere = mix(metalHere, .5, sleek); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .125, .13), sleek * .6);
  roughHere = mix(roughHere, .9, moss);
  // It rains so often here that water always lies on the level roofs.
  pooled = level_ ? smoothstep(.575, .62, patches + (h - .5) * .10) * (1. - show * .7 * lip) * (1. - moss) : 0.;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .35, .37), pooled * .45); metalHere = mix(metalHere, 1., pooled * .6);
}
`;

/** Roofing felt on a level roof: strips lapped over each other and brushed with tar. One unit of `vCloth` is a meter, across the strips and along them. */
export const FELT = /* glsl */ `
if (flatN.y > .7) {
  vec2 s = vCloth; float soft = fwidth(s.x) + fwidth(s.y), show = smoothstep(.35, .04, soft);
  float row = floor(s.x), x = s.x - row, long_ = 4.5 + 3.5 * hash(vec3(row, 2., 2.)), run = s.y + 8. * hash(vec3(row, 5., 3.));
  float piece = floor(run / long_), y = run - piece * long_, own = hash(vec3(row, piece, 6.)), age = fract(own * 37.);
  float fine = noise(vec3(s * 9., 2.)) * .5 + noise(vec3(s * 31., 5.)) * .5, grain = mix(.5, noise(vec3(s * 150., 7.)), show), wide = fbm(vec3(s * .42, 12.));
  // Every strip came from its own roll. Slate chips in the tar keep the sun off, and where the rain has washed them away it lies black and smooth.
  float bald = smoothstep(.50, .62, wide * .55 + noise(vec3(s.x * 2.3, s.y * .5, 4.)) * .35 + fine * .2 + .16 * (age - .5));
  vec3 chips = mix(vec3(.056, .060, .063), mix(vec3(.084, .073, .062), vec3(.086, .096, .098), fract(own * 91.)), age) * (.62 + .76 * grain) * (.8 + .4 * fine);
  diffuseColor.rgb = mix(chips, vec3(.022, .021, .021) * (.8 + .5 * fine), bald * .82);
  roughHere = mix(.86, .50, bald);
  // The lap was brushed with hot tar, which ran out in tongues, and the edge of the upper strip throws a line of shadow.
  float side = min(x, 1. - x), seam = min(side, min(y, long_ - y));
  float tongue = .055 + .075 * smoothstep(.45, .8, noise(vec3(s * vec2(3.1, 3.7), 13.))) * noise(vec3(s * 11., 3.));
  float brushed = smoothstep(tongue + soft, tongue - .012 - soft, seam), lap = smoothstep(.014 + soft, .002, min(x, y)) * show;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.016, .015, .015) * (.8 + .5 * fine), brushed * .85); roughHere = mix(roughHere, .40, brushed);
  diffuseColor.rgb *= 1. - .6 * lap;
  // Damp under the felt lifts it into blisters. The old ones have split.
  vec2 cell = floor(s * 1.4), at = fract(s * 1.4) - .5; float h = hash(vec3(cell, 21.)), up = step(.86, h) * smoothstep(.34, .0, length(at * vec2(1., .7 + .6 * fract(h * 17.))) + .08 * (fine - .5)) * (1. - brushed);
  float split_ = step(.95, h) * smoothstep(.02 + soft * 1.4, .0, abs(at.x + .1 * (fine - .5))) * smoothstep(.17, .1, abs(at.y)) * show;
  diffuseColor.rgb *= 1. - .8 * split_;
  bumpN = normalize(bumpN + skinned(flatN, s, vec2((noise(vec3(s * 2.2, 8.)) - .5) * .16 + .5 * lap * step(x, y), .5 * lap * step(y, x)) + at * up * 1.1) - flatN);
  // Rain stands longest against a lap, so moss starts there and creeps out over the chips.
  float moss = smoothstep(.59, .71, noise(vec3(s * vec2(1.1, .8), 31.)) * .6 + fine * .3 + .24 * smoothstep(.22, .02, seam));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.058, .075, .024) * (.5 + noise(vec3(s * 60., 9.))), moss * .85); roughHere = mix(roughHere, .95, moss);
  bumpN = normalize(bumpN + (fine - .5) * .4 * moss);
  // Silt starts in the laps.
  tone *= mix(1., .45, max(lap, .6 * brushed));
}
`;

/** Sheets of lead between the rolls, dressed down over each other every few meters. `vCloth` is in meters: along the ridge, and down from it. */
export const LEADS = /* glsl */ `
{
  vec2 s = vCloth; float soft = fwidth(s.x) + fwidth(s.y), show = smoothstep(.45, .05, soft);
  float bay = floor(s.x / 1.05), x = s.x - bay * 1.05, long_ = 2. + 1.1 * hash(vec3(bay, 2., 5.)), run = s.y + 3. * hash(vec3(bay, 7., 1.));
  float piece = floor(run / long_), y = run - piece * long_, own = hash(vec3(bay, piece, 3.)), age = fract(own * 37.);
  float grime = fbm(vec3(vWorld.xz * .5, 9.)), side = min(x, 1.05 - x);
  // Old lead is dull and dark. Rain draws a white bloom out of it that starts under each lap and runs down the slope. A sheet that was laid later is bright.
  float thread_ = noise(vec3(s.x * 6., s.y * 1.1, 3.)) * .5 + noise(vec3(s.x * 14., s.y * 3.7, 5.)) * .3 + noise(vec3(s * 23., 8.)) * .2;
  float bloom = smoothstep(.3, .86, thread_ * .38 + .5 * fbm(vec3(vWorld.xz * 1.6, 4.)) + .34 * exp(-y * 1.7) * age + .2 * (age - .5));
  float fresh = step(.93, own);
  vec3 lead = vec3(.054, .062, .073) * (.78 + .5 * own) * (.7 + .6 * grime);
  lead = mix(lead, vec3(.158, .166, .172), bloom * (.3 + .45 * age));
  lead = mix(lead, vec3(.17, .18, .195), fresh * .6);
  diffuseColor.rgb = lead * mix(1., tone.g, .8);
  roughHere = mix(.40, .68, bloom) - .1 * fresh + roughTone * .6; metalHere = mix(.42, .1, bloom);
  // The lap catches the light on its fold and throws a line of shadow below it. Dirt stays where the sheet turns up at a roll.
  float lap = smoothstep(.022 + soft, .0, abs(y - .012)) * show, fold = smoothstep(.05 + soft, .02, abs(y - long_ + .03)) * show, foot = smoothstep(.09, .02, side) * show;
  diffuseColor.rgb *= (1. - .72 * lap) * (1. + .45 * fold) * (1. - .5 * foot);
  // Sheets that split were mended with a patch, and the solder around it stayed bright.
  float split_ = step(.90, fract(own * 91.)) * (1. - fresh);
  vec2 patch_ = abs(vec2(x - .52, y - long_ * (.35 + .3 * age))) - vec2(.17 + .13 * age, .13 + .2 * fract(own * 13.));
  float rim = max(patch_.x, patch_.y), solder = split_ * smoothstep(.022 + soft, .008, abs(rim)) * show, on = split_ * smoothstep(soft, -soft, rim);
  diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(.105, .110, .118), on * .7), vec3(.23, .235, .24), solder * .8);
  roughHere = mix(roughHere, .34, max(on * .5, solder)); metalHere = mix(metalHere, .6, max(on * .5, solder));
  // It creeps in the sun and lies in shallow buckles.
  vec2 buckle = vec2(noise(vec3(s * vec2(2.6, 1.3), own * 40.)), noise(vec3(s * vec2(2.6, 1.3), 50. + own * 40.))) - .5;
  bumpN = normalize(bumpN + skinned(flatN, s, clamp(buckle * .2 + vec2((own - .5) * .05, .55 * fold - .5 * lap), -.6, .6)) - flatN);
  // Silt starts in the laps and beside the rolls.
  tone *= 1. - .6 * max(lap, foot);
}
`;

/** Glass that looks down into a room. One unit of `vCloth` is one pane, counted up from the curb. */
export const ROOFLIGHT = /* glsl */ `
{
  vec3 in_ = normalize(vWorld - cameraPosition);
  vec2 pane = floor(vCloth), q = vCloth - pane;
  // Find the pane's center on the map so a pane that straddles a 4 m grid line is never sliced into glass and tin.
  vec3 px_ = dFdx(vWorld), py_ = dFdy(vWorld);
  vec2 ux_ = dFdx(vCloth), uy_ = dFdy(vCloth);
  float det_ = ux_.x * uy_.y - ux_.y * uy_.x;
  vec3 mid_ = vWorld;
  if (abs(det_) > 1e-8) {
    vec2 off_ = vec2(.5) - q;
    mid_ = vWorld + ((uy_.y * off_.x - ux_.y * off_.y) * px_ + (-uy_.x * off_.x + ux_.x * off_.y) * py_) / det_;
  }
  float own = hash(vec3(pane, floor(mid_.x * .25) + floor(mid_.z * .25) * 7.)), soft = max(fwidth(vCloth.x), fwidth(vCloth.y));
  float steep = max(.12, -in_.y);
  // The floor lies 3.4 m down, with benches on it. Lamps hang halfway, and iron ties cross right under the glass.
  vec2 floor_ = vWorld.xz + in_.xz / steep * 3.4, hung = vWorld.xz + in_.xz / steep * 1.5, tie = vWorld.xz + in_.xz / steep * .7;
  float blur = .02 + fwidth(floor_.x) + fwidth(floor_.y), row = floor(floor_.x / 2.7), kind = hash(vec3(row, floor(floor_.y / 3.4 + .37 * row), 8.));
  // Some stand under a lamp, each a little out of line. Elsewhere the floor is empty and dark.
  vec2 at = vec2(floor_.x / 2.7 - row, fract(floor_.y / 3.4 + .37 * row)) * vec2(2.7, 3.4) - vec2(1.35 + .5 * (kind - .5), 1.7 + .8 * (fract(kind * 7.) - .5));
  // Most shops are built around one large thing: a dye vat, a hull on its stocks, cloth hung to dry, or a press. Nothing else stands there, and no lamp hangs over it.
  vec2 SHOP = vec2(5.4, 6.8), shop = floor_ / SHOP; float crew = hash(vec3(floor(shop), 12.)), trade = fract(crew * 61.), dye = fract(crew * 137.);
  vec2 size_ = trade < .25 ? vec2(1.6) : trade < .45 ? vec2(1.2, 3.) : trade < .65 ? vec2(2.2, 2.7) : trade < .85 ? vec2(2.1, 1.6) : vec2(-9.);
  vec2 mid = (fract(shop) - .5) * SHOP, tall = vWorld.xz + in_.xz / steep * 1.9 - (floor(shop) + .5) * SHOP;
  float clear_ = smoothstep(-.1, .5, max(abs(mid.x) - size_.x, abs(mid.y) - size_.y));
  float bench = clear_ * step(.3, kind) * smoothstep(blur, -blur, max(abs(at.x + .55) - .4, abs(at.y) - .5 - .6 * fract(kind * 13.)));
  // Walls part the hall into shops. In some the work is done for the day, in others every lamp burns, and a few have a hearth.
  vec2 wall_ = (.5 - abs(fract(shop) - .5)) * SHOP;
  float work = crew < .38 ? .07 : crew < .7 ? .75 : 1.7, hearth = step(.86, crew) * exp(-.45 * length(mid));
  // Work lies on the benches: boxes, tools and trays, each with a shadow beside it.
  vec2 g = vec2(at.x / .27, at.y / .36 + .5 * floor(at.x / .27)), id = floor(g), in2 = abs(fract(g) - .5); float thing = hash(vec3(id, kind * 90.)), sort_ = fract(thing * 47.);
  float item = step(.5, thing) * smoothstep(.08, -.02, max(in2.x - .16 - .26 * sort_, in2.y - .12 - .3 * fract(thing * 13.)));
  float lit = step(.3, kind) * (.35 + .9 * fract(kind * 29.)) * exp(-dot(at, at) * .85), front = smoothstep(.05 + blur, .02, abs(abs(at.x + .55) - .4)) * bench;
  // Flags of stone, swept along the benches and dirty at the joints.
  vec2 flag = abs(fract(floor_ / vec2(.9, .6) + vec2(.5 * mod(floor(floor_.y / .6), 2.), 0.)) - .5) * vec2(.9, .6);
  float stone = (.7 + .6 * hash(vec3(floor(floor_ / vec2(.9, .6) + vec2(.5 * mod(floor(floor_.y / .6), 2.), 0.)), 6.))) * (1. - .55 * smoothstep(.43, .45, max(flag.x, flag.y + .15)) * smoothstep(.15, .04, blur));
  vec3 room_ = (mix(vec3(1., .54, .21), vec3(1., .66, .36), step(fract(crew * 23.), .3)) * (.03 + lit * work) + vec3(1.6, .42, .07) * hearth) * mix(.15 * stone, mix(.30, mix(.05, 1.1, sort_ * sort_), item) + .35 * front, bench) * mix(1., .25, smoothstep(.14 + blur, .14 - blur, min(wall_.x, wall_.y)));
  if (trade < .85) {
    vec3 big = vec3(0.); float cover = 0., far = length(tall), thin = smoothstep(.2, .05, blur);
    if (trade < .25) { // hoops around the staves, and dye that turns slowly
      cover = smoothstep(1.5 + blur, 1.5 - blur, far);
      float swirl = noise(vec3(tall * 1.6 + vec2(sin(far * 2.4 + uTime * .2), cos(far * 2.4 + uTime * .2)), 5.));
      big = mix(mix(vec3(.05, .16, .24), vec3(.34, .05, .06), step(.5, dye)) * (.5 + 1.1 * swirl), vec3(.42, .27, .15), smoothstep(1.3 - blur, 1.3 + blur, far));
      // The dye stands lower than the rim, which shades it on one side. Froth gathers there, and a paddle lies across.
      float inside = smoothstep(1.3, 1.2, far), froth = smoothstep(.5, .75, noise(vec3(tall * 5., 2.)) + .5 * smoothstep(.7, 1.25, far) - .2) * inside;
      big = mix(big, vec3(.34, .27, .22), .55 * froth) * mix(1., .25 + .75 * smoothstep(1.25, .75, length(tall + vec2(.28, .2))), inside);
      big *= mix(.6 + .4 * step(.12, abs(fract(atan(tall.y, tall.x) * 5.1) - .5)), 1., inside) * (1. - .6 * smoothstep(.08, .02, abs(far - 1.28)));
      float paddle = abs(dot(tall, vec2(.86, .5)) - .3); big = mix(big, vec3(.30, .20, .11), smoothstep(.07 + blur, .07 - blur, paddle));
    } else if (trade < .45) { // ribs and a keel, with planks up one side
      float wide = 1.15 * (1. - pow(min(1., abs(tall.y) / 3.), 2.4)), rib = abs(fract(tall.y / .5) - .5) * .5;
      cover = smoothstep(-blur, blur, wide - abs(tall.x));
      float open_ = step(-.2, tall.x * sign(dye - .5)), wood = max(max(smoothstep(.17, .2, rib), smoothstep(.12, .09, abs(tall.x))), smoothstep(.16, .1, wide - abs(tall.x)));
      big = vec3(.40, .28, .16) * mix(.75 + .25 * noise(vec3(tall * vec2(9., 1.4), 3.)) - .35 * thin * smoothstep(.06, .02, abs(fract(tall.x / .24) - .5) * .24), mix(.10, 1., mix(.5, wood, thin)), open_);
      // The ribs curve down to the keel, so they darken inwards, and one side turns from the lamp.
      big *= mix(.38, 1., smoothstep(0., wide + .01, abs(tall.x))) * (.75 + .4 * tall.x) * (.7 + .6 * noise(vec3(tall * vec2(3., 11.), 7.)));
    } else if (trade < .65) { // each length has its own color, and sags in folds
      float strip = tall.x / .7, own_ = hash(vec3(floor(strip), floor(shop))), across = abs(fract(strip) - .5);
      cover = smoothstep(.44 + blur, .44 - blur, across) * smoothstep(blur, -blur, abs(tall.y) - 1.7 - .9 * own_) * step(abs(tall.x), 2.1);
      big = (own_ < .3 ? vec3(.44, .10, .07) : own_ < .55 ? vec3(.09, .20, .25) : own_ < .8 ? vec3(.50, .36, .13) : vec3(.50, .46, .38)) * .8;
      big *= (.35 + .95 * noise(vec3(tall * vec2(9., .7), own_ * 40.))) * (.72 + .28 * smoothstep(.44, .3, across)) * (.75 + .5 * noise(vec3(tall * 1.4, 6.)));
    } else { // three rollers in a frame, with a sheet running over them and a flywheel at the end
      float roll_ = tall.y / 1. + 1.5, round_ = sqrt(max(0., 1. - pow(2. * fract(roll_) - 1., 2.)));
      float wheel = length(vec2((tall.x - 1.8) * 4., tall.y)) - 1.2;
      cover = max(smoothstep(blur, -blur, abs(tall.x) - 1.5) * smoothstep(blur, -blur, abs(tall.y) - 1.5), smoothstep(blur, -blur, wheel));
      big = abs(tall.x) < 1.1 ? mix(vec3(.10, .11, .12), vec3(.52, .48, .40), step(1., roll_)) * (.2 + .9 * round_) : vec3(.07, .10, .09) * (1. + 1.5 * step(1.4, abs(tall.x)));
    }
    // It stands in a pool of light of its own, and shades the floor beside it.
    room_ *= mix(.45, 1., clear_);
    room_ = mix(room_, big * vec3(1., .66, .36) * (.02 + work * .8 * exp(-.3 * dot(tall - .8 * (dye - .5), tall - .8 * (dye - .5)))), cover);
  }
  // From above a lamp is the dark back of its shade, and the air under it glows.
  float under = floor(hung.x / 2.7), which = hash(vec3(under, floor(hung.y / 3.4 + .37 * under), 8.));
  vec2 lamp = vec2(hung.x / 2.7 - under, fract(hung.y / 3.4 + .37 * under)) * vec2(2.7, 3.4) - vec2(1.35 + .5 * (which - .5), 1.7 + .8 * (fract(which * 7.) - .5));
  vec2 over = abs((fract(hung / SHOP) - .5) * SHOP) - size_;
  float shade_ = length(lamp) + 9. * max(step(which, .3), step(max(over.x, over.y), .3));
  room_ = mix(room_ + vec3(1., .58, .22) * .3 * work * exp(-5. * max(0., shade_ - .2)), vec3(.035, .026, .018), smoothstep(.2 + blur, .2 - blur, shade_));
  vec2 tie_ = abs(fract(tie / vec2(1.9, 2.3)) - .5) * vec2(1.9, 2.3);
  room_ *= 1. - .9 * smoothstep(.045 + blur * .5, .045 - blur * .3, min(tie_.x, tie_.y));
  // Rain washes the soot down to the bottom of each pane, and moss sits on the curb. A few panes were broken, and are closed with tin.
  float dirt = noise(vec3(vCloth * vec2(3., 5.), 4.)) * .6 + noise(vec3(vCloth * vec2(11., 7.), 9.)) * .4;
  float edge = min(min(q.x, 1. - q.x), 1. - q.y), film = clamp(.06 + .3 * own * dirt + .8 * smoothstep(.42 * dirt + .06, .0, q.y) + .55 * smoothstep(.13 * dirt, .0, edge), 0., .94);
  float tin = step(.95, own);
  diffuseColor.rgb = mix(vec3(.008, .011, .013), vec3(.050, .048, .041), film * .7);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.045, .058, .02), smoothstep(.2, .02, vCloth.y + .25 * dirt - .06) * .8);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .125, .13) * (.6 + .6 * dirt), tin);
  roughHere = mix(mix(.07, .6, film), .5, tin);
  bumpN = normalize(bumpN + (own - .5) * vec3(.05, 0., .035));
  glowColor = room_ * uWindows; glowing = uGlow * (1. - .8 * film) * (1. - tin);
}
`;

/** Reflective glass for small roof lights on pitched houses, with soft grime at the edges and a faint warm glow when lit. */
export const ROOF_GLASS = /* glsl */ `
{
  float strip_ = clamp(floor(vCloth.x * 3.), 0., 2.);
  float px_ = fract(vCloth.x * 3.);
  float edge_ = min(min(px_, 1. - px_), min(vCloth.y, 1. - vCloth.y));
  float dirt_ = noise(vWorld * vec3(1.8, 1.8, 1.8) + 3.) * .6 + noise(vWorld * 6.5 + 9.) * .4;
  float streak_ = noise(vec3(vCloth.x * 16. + vWorld.x * .3, vCloth.y * 1.4, 5.));
  float grime_ = clamp(.06 + .18 * dirt_ * streak_ + .52 * smoothstep(.18 * dirt_ + .04, 0., min(vCloth.y, 1. - vCloth.y)) + .32 * smoothstep(.09 * dirt_ + .015, 0., edge_), 0., .82);
  float moss_ = smoothstep(.11 + .06 * dirt_, .01, min(vCloth.y, 1. - vCloth.y)) * smoothstep(.42, .68, dirt_) * .55;
  diffuseColor.rgb = mix(vec3(.014, .022, .030), vec3(.048, .046, .040), grime_ * .75);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.040, .054, .022), moss_);
  roughHere = mix(.055, .42, grime_);
  roughHere = mix(roughHere, .86, moss_);
  metalHere = mix(.16, 0., max(grime_, moss_));
  float tilt_ = hash(vec3(strip_, 2.3, 7.1)) - .5;
  float ripple_ = noise(vWorld * vec3(2.2, 1.6, 2.2) + 4.) - .5;
  vec3 across_ = normalize(cross(vec3(0., 1., 0.), flatN + vec3(.0001, 0., 0.)));
  vec3 up_ = normalize(cross(flatN, across_));
  bumpN = normalize(flatN + across_ * (tilt_ * .045 + ripple_ * .03) + up_ * (ripple_ * .02));
  wetHere = mix(.92, .12, max(grime_ * .9, moss_));
  float warm_ = smoothstep(0., .55, 1. - abs(vCloth.y - .5) * 2.) * (.6 + .4 * dirt_) * (1. - .65 * grime_);
  glowColor = vec3(1., .56, .22) * warm_ * mix(vec3(1.), min(uWindows, vec3(2.2)), .4);
  glowing = uGlow * uLampPower;
}
`;
