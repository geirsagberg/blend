// Silvered glass. It mirrors the sky as everything else does, and works out the rest: the deck, the light well, the steam beyond, and the other mirrors.
// The numbers of the well, the deck and the mirrors are those of `WELL`, `DECK` and `mirrors.ts` on the First Deck. The mirror over Market Street has `panes` instead.
export const MIRROR = /* glsl */ `#elif KIND == 4
  {
    // Old glass is never quite flat, so straight things waver in it.
    vec3 ray4 = normalize(reflect(normalize(vWorld - cameraPosition), worldFlat) + .035 * (vec3(noise(vWorld * 1.3), noise(vWorld * 1.3 + 7.), noise(vWorld * 1.3 + 13.)) - .5));
    vec3 lit4 = uSunColor * max(0., uSun.y) * .318 + irradiance * .318;
    float soft4 = .02 + .002 * away_;
    if (ray4.y < 0.) {
      float fall4 = max(.02, -ray4.y);
      vec2 hit4 = vWorld.xz + ray4.xz * (vWorld.y - 40.) / fall4;
      float off4 = distance(hit4, vec2(0., -12.));
      vec2 joint4 = abs(fract(hit4 / vec2(1.45, .97)) - .5);
      vec3 deck4 = lit4 * vec3(.225, .19, .145) * (.8 + .4 * noise(vec3(hit4 * .6, 4.))) * (1. - .35 * smoothstep(.46, .49, max(joint4.x, joint4.y)) * smoothstep(30., 10., away_));
      // Long cool shadows lie across it.
      deck4 *= mix(vec3(.2, .27, .38), vec3(1.5), smoothstep(.42, .56, noise(vec3(hit4 * vec2(.11, .3), 9.))));
      deck4 = mix(deck4, lit4 * vec3(.42, .38, .32), step(off4, 8.6));
      deck4 = mix(lit4 * vec3(.02, .026, .032), deck4, smoothstep(7.8, 8., off4));
      // Past the edge of the deck the city lies dark under drifts of bright steam.
      vec2 deep4 = vWorld.xz + ray4.xz * (vWorld.y - 6.) / fall4;
      float drift4 = smoothstep(.36, .68, .65 * noise(vec3(deep4 * .055, 2.)) + .35 * noise(vec3(deep4 * .19, 5.)));
      deck4 = mix(deck4, mix(lit4 * vec3(.025, .035, .042), lit4 * vec3(.5, .5, .48), drift4), smoothstep(12.8, 13., abs(hit4.x)));
      radiance = mix(deck4 * 3.14, radiance, smoothstep(60., 320., length(deep4 - vWorld.xz)));
      // The mirrors around the rim look up here, each with the sun in it.
      vec2 face4 = vWorld.xz + ray4.xz * (vWorld.y - 43.) / fall4 - vec2(0., -12.);
      float turn4 = abs(fract(atan(face4.y, face4.x) * 1.273) - .5);
      float glare4 = smoothstep(1.5 + 9. * soft4, 1.5, abs(length(face4) - 10.)) * smoothstep(.2, .2 - 2. * soft4, turn4);
      radiance = mix(radiance, uSunColor * 1.1 + vec3(.25, .3, .36), glare4 * step(43., vWorld.y));
    } else {
      // Clouds, and a flare where the sun stands.
      float cloud4 = smoothstep(.45, .75, .6 * noise(ray4 * vec3(5., 9., 5.)) + .4 * noise(ray4 * vec3(13., 24., 13.)));
      radiance = mix(radiance, uSunColor * .42 + vec3(.2), .75 * cloud4 * smoothstep(.0, .25, ray4.y));
      radiance += uSunColor * (2.5 * pow(max(0., dot(ray4, uSun)), 220.) + .3 * pow(max(0., dot(ray4, uSun)), 14.));
      // The chandelier hangs dark against that, with light in its glass.
      vec2 over4 = vWorld.xz + ray4.xz * max(0., 51.5 - vWorld.y) / max(.02, ray4.y) - vec2(0., -12.);
      float ring4 = length(over4), spoke4 = abs(fract(atan(over4.y, over4.x) * 1.273) - .5);
      float pane4 = smoothstep(3.1, 3.3, ring4) * smoothstep(6.8, 6.6, ring4) * smoothstep(.47, .44, spoke4);
      radiance = mix(radiance, mix(lit4 * .06, uSunColor * .5, pane4 * .8), smoothstep(7.2, 7., ring4) * smoothstep(2.8, 3., ring4) * step(vWorld.y, 47.));
    }
    // Eighty years have fogged the silver a little.
    radiance *= .86 + .14 * noise(vWorld * 2.3);
  }
#elif KIND == 47
  {
    // Clouds stand in it, and break where one pane leans away from the next. Whoever looks up the beam sees the sun.
    vec3 ray47 = reflect(normalize(vWorld - cameraPosition), worldFlat);
    float cloud47 = .65 * noise(ray47 * vec3(8., 13., 8.)) + .35 * noise(ray47 * vec3(25., 37., 25.));
    radiance *= mix(.3, 2.1, smoothstep(.4, .62, cloud47));
    radiance += uSunColor * 6. * pow(max(0., dot(ray47, uSun)), 90.);
  }
`;
