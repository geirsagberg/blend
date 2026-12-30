export const STUCCO = /* glsl */ `#elif KIND == 12
  float tint12 = fract(vOne * 7.) * 5.;
  diffuseColor.rgb *= tint12 < 1.5 ? vec3(1.08, 1.03, .95) : tint12 < 2.5 ? vec3(1.18, .92, .62) : tint12 < 3.3 ? vec3(1.10, .74, .62) : tint12 < 4. ? vec3(.74, .92, .84) : vec3(.8);`;

export const PAVING_AND_CONCRETE = /* glsl */ `#elif KIND == 27 // stone floors, where a low sun falls in long streaks between the shadows of leaves and rails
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
  }`;

export const WET_CONCRETE = /* glsl */ `#elif KIND == 18 // concrete that the spray keeps wet. vCloth.x is how far along the path a spot is, and vCloth.y how far across.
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
  glowColor = uSunColor; glowing = level18 * film18 * grazing18 * towards18 * towards18 * 3. * min(1.6, tone.g * tone.g) * smoothstep(.38, .8, noise(vec3(vCloth.x * .5, vCloth.y * 1.1, 4.)) * .3 + noise(vec3(vCloth.x * 1.6, vCloth.y * 7., 2.)) * .35 + noise(vec3(vCloth.x * 6., vCloth.y * 26., 8.)) * .35) * sunThrough(vWorld, uSun);`;

export const BLOCKS = /* glsl */ `#elif KIND == 13 // dressed stone in courses, or flags on the ground. Each block has a tone of its own.
  #ifdef PALE_STONE
  const vec2 FLAG = vec2(1.02, .64); const float JOINT = .52;
  #else
  const vec2 FLAG = vec2(1.5, 1.05); const float JOINT = .38;
  #endif
  vec2 at13 = abs(flatN.y) > .6 ? vSpot.zx : vec2(along, vSpot.y), size13 = abs(flatN.y) > .6 ? FLAG : vec2(1.06, .5);
  float soft13 = max(fwidth(at13.x) + fwidth(at13.y), .004), row13 = floor(at13.y / size13.y);
  at13.x += size13.x * (.5 * mod(row13, 2.) + .22 * hash(vec3(row13, 2., 7.)));
  vec2 block13 = vec2(floor(at13.x / size13.x), row13), in13 = (fract(at13 / size13) - .5) * size13;
  float tone13 = hash(vec3(block13, 5.)), worn13 = noise(vSpot * 9.) * .5 + noise(vSpot * 27.) * .5;
  float gap13 = min(size13.x * .5 - abs(in13.x), size13.y * .5 - abs(in13.y)) - .012 * worn13;
  #ifdef PALE_STONE
  // Limestone is full of pits, and the edges of the flags have crumbled.
  float near13 = smoothstep(.05, .008, soft13), pits13 = noise(vSpot * 70.) * .6 + noise(vSpot * 160.) * .4;
  gap13 -= (.016 * noise(vSpot * 14.) + .007 * noise(vSpot * 60.) - .008) * near13;
  diffuseColor.rgb *= mix(1., (.80 + .40 * pits13) * (1. - .35 * smoothstep(.70, .82, pits13)), near13) * (.86 + .28 * noise(vSpot * 2.3));
  bumpN = normalize(bumpN + vec3(pits13 - .5, 0., noise(vSpot * 70. + 9.) - .5) * .3 * near13 * step(.6, abs(flatN.y)));
  #endif
  float seam13 = abs(flatN.y) > .6 ? FLAG.x * .008 : .006, joint13 = smoothstep(seam13 + soft13, seam13, gap13) * min(1., 4.5 * seam13 / soft13), rim13 = smoothstep(.05, .01, gap13) * (1. - joint13);
  diffuseColor.rgb *= (.87 + .26 * tone13) * mix(vec3(.97, 1., 1.02), vec3(1.05, 1., .93), fract(tone13 * 13.)) * (.80 + .40 * worn13);
  diffuseColor.rgb *= mix(1., abs(flatN.y) > .6 ? JOINT : .46, joint13) * (1. + .16 * rim13 * worn13);
  diffuseColor.rgb *= 1. - .35 * smoothstep(.66, .78, noise(vSpot * 5.) * .6 + worn13 * .4);
  bumpN = normalize(bumpN + (worn13 - .5) * .1);
  // No two flags lie quite level, so each gives back its own piece of a reflection.
  vec3 lean13 = abs(flatN.y) > .6 ? vec3(fract(tone13 * 7.) - .5, 0., fract(tone13 * 31.) - .5) * .045 + vec3(noise(vSpot * 3.1) - .5, 0., noise(vSpot * 3.1 + 9.) - .5) * .018 : vec3(0.);
  bumpN = normalize(bumpN + lean13);
  roughHere = mix(roughHere, roughHere * (.8 + .4 * tone13), .7);`;

export const SHUTTERED = /* glsl */ `#elif KIND == 48 // concrete cast against boards, for the piers and arches under the decks. \`arches.draw.ts\` says in vCloth where on it a spot is.
  bool under48 = vCloth.y < -.5;
  // Upright boards stand on every wall. Under a curve narrower ones follow it, and across is what changes from one to the next.
  vec2 at48 = under48 ? vec2(-vCloth.y, vCloth.x) : vec2(along, vWorld.y);
  float wide48 = under48 ? .118 : .152, blur48 = fwidth(at48.x), near48 = smoothstep(wide48 * .55, wide48 * .12, blur48), face48 = under48 ? 1. : upright;
  float row48 = floor(at48.x / wide48), in48 = (fract(at48.x / wide48) - .5) * wide48, seam48 = wide48 * .5 - abs(in48);
  // On a wall the form was lifted and cast again every 4 m. Under a curve the boards were as long as they came.
  float long48 = under48 ? 2.6 : 4., run48 = under48 ? at48.y + 1.3 * mod(row48, 2.) : at48.y + 2., cast48 = floor(run48 / long48), end48 = (fract(run48 / long48) - .5) * long48; end48 = long48 * .5 - abs(end48);
  float own48 = hash(vec3(row48, cast48, 9. + floor(vWorld.x * .05 + vWorld.z * .05))), pour48 = hash(vec3(cast48, 4., 2.));
  float grain48 = noise(vec3(at48.x * 58., at48.y * 1.6, own48 * 40.)) * .6 + noise(vec3(at48.x * 150., at48.y * 5., own48 * 40.)) * .4;
  diffuseColor.rgb *= mix(1., mix(.80, 1.17, own48), face48 * mix(.35, 1., near48)) * mix(1., .93 + .14 * pour48, under48 ? 0. : face48);
  diffuseColor.rgb *= 1. + (grain48 - .5) * .34 * near48 * face48;
  // A fin of grout stands in most seams, with a dark line beside it.
  float gap48 = .0035 + blur48 * .6, line48 = smoothstep(gap48 + .003, gap48 * .4, seam48) * min(1., .0075 / max(blur48, .0075));
  diffuseColor.rgb *= 1. - .40 * line48 * face48;
  float soft48 = fwidth(at48.y), joint48 = smoothstep(.026 + soft48, .008, end48 + (under48 ? 0. : .010 * (noise(vec3(along * 2.3, cast48, 6.)) - .5))) * min(1., .05 / max(soft48, .05));
  diffuseColor.rgb *= 1. - joint48 * face48 * (under48 ? .34 * near48 : .68);
  float hole48 = 1.;
  if (vCloth.y > 1500.) diffuseColor.rgb *= .30; // dirt in the corner along the raised band
  else if (vCloth.y > 500.) diffuseColor.rgb *= 1.10 * (1. - .4 * smoothstep(.02 + fwidth(vCloth.x), .005, abs(fract(vCloth.x / 2.6 + .5) - .5) * 2.6)); // the band was cast in lengths
  else if (!under48 && upright > .5) {
    // Ties held the forms together, in rows. The band along an arch and the caps have none.
    vec2 tie48 = vec2((fract(vCloth.x / 1.4) - .5) * 1.4, (fract(vWorld.y / 2. + .5) - .5) * 2. + .02), id48 = vec2(floor(vCloth.x / 1.4), floor(vWorld.y / 2. + .5));
    float has48 = smoothstep(.70, .78, vCloth.y), odd48 = hash(vec3(id48, floor(vWorld.x * .11) + 13. * floor(vWorld.z * .11)));
    float round48 = length(tie48), big48 = max(blur48, soft48), seen48 = min(1., .075 / max(big48, .075));
    float rim48 = smoothstep(.078 + big48, .055, round48) * has48 * seen48; hole48 = 1. - smoothstep(.050 + big48 * .7, .036, round48) * has48;
    diffuseColor.rgb *= 1. + .16 * rim48;
    diffuseColor.rgb *= mix(1., .16, (1. - hole48) * seen48);
    // Water draws a thin stain of rust out of most of them.
    float down48 = -tie48.y, far48 = .35 + 1.1 * fract(odd48 * 7.), wander48 = tie48.x + .03 * (noise(vec3(vWorld.y * 1.9, odd48 * 40., 3.)) - .5);
    float weep48 = step(0., down48) * smoothstep(far48, .0, down48) * smoothstep(.045 + .03 * down48 + big48, .004, abs(wander48)) * step(.30, odd48) * has48 * min(1., .08 / max(big48, .08));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.110, .058, .032), weep48 * mix(.45, .85, fract(odd48 * 23.)));
  }
  // Rain runs down from the deck in streaks, and salt blooms along the joints and wherever damp dries out of the curve.
  float thread48 = noise(vec3(along * 3.1, vWorld.y * .07, 21.)) * .55 + noise(vec3(along * 11., vWorld.y * .16, 5.)) * .45;
  float streak48 = smoothstep(.52, .76, thread48) * upright;
  diffuseColor.rgb *= mix(vec3(1.), vec3(.58, .55, .50), streak48 * .6);
  float bloom48 = fbm(vWorld * vec3(.55, .8, .55) + 31.), damp48 = under48 ? .06 : .16 * smoothstep(.75, .0, abs(end48 - .15)) - .02;
  float salt48 = smoothstep(.60, .76, bloom48 + damp48 + .22 * (thread48 - .5)) * (.55 + .45 * grain48) * step(-22., vWorld.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40, .385, .345), salt48 * .52);
  roughHere = mix(roughHere, .95, salt48);
  if (near48 > 0.) {
    // Each board stood a little higher or lower than the next, and left its grain.
    float step48 = (hash(vec3(row48 + sign(in48), cast48, 9. + floor(vWorld.x * .05 + vWorld.z * .05))) - own48) * smoothstep(.020, .002, seam48) * sign(in48);
    vec2 bend48 = vec2(step48 * .55 + (grain48 - .5) * .30, 0.) * near48 * face48;
    if (under48) bumpN = normalize(bumpN + skinned(flatN, vec2(-vCloth.y, vCloth.x), bend48) - flatN);
    else bumpN = normalize(bumpN + (abs(flatN.x) > abs(flatN.z) ? vec3(0., 0., bend48.x) : vec3(bend48.x, 0., 0.)));
  }`;
