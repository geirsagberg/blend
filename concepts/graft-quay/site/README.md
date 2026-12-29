# Graft Quay above the orchard quarter

The study that Graft Quay was built from: a crossing off the north edge of the [Orchards](https://geirsagberg.github.io/blend/map/#orchards). The cable carries crates to the harbor. The airship carries whole trees to a rooftop nursery, where the crew can lower them onto the deck without threading the branches through cables.

![Graft Quay at dusk, with the nursery on the left, the orchard on the right and the airship over the gap](dusk.webp)

## Where it fits

![The landing and crossing over the orchard quarter, with the pier footprint on the lower map](plan.webp)

The sea is up. The red railway and gold fruit cable stay east of the crossing. The deck sits about 26 m above the top of the steam. Its trunk passes through the mist to the streets below.

- **Orchard gate.** Cut a 4 m opening near x −94.5, z −22 between the citrus beds. Keep the existing lift house to the west.
- **Nursery.** Center a 24 × 18 m deck at x −95, z −54, with the same y 40 surface as the orchard. The near lip at z −45 leaves about 23 m of air. Keep the landing open and put the sail and tubs away from it.
- **Footing.** A 10 × 8 m base fits inside the 12 × 10 m plot of the six-storey house at x −95, z −54 in the [orchard town](../../../game/places/orchards/orchards.ts). The proposal replaces that house and its roof furniture. Keep the west street and neighboring homes.

## From the gate

![The takeoff through the orchard rail in harvest light](ramp.webp)

The red deck crosses the runner's path. Try the grab rail at y 48 over z −34. Leave sky between it and the deck. The crew folds the nursery sail's narrow glass blades together to make room for the load. The orchard keeps its broad scalloped fan.

## From the lower roofs

![The branching concrete support and a single service beam silhouetted above the workshops](pier.webp)

A single trunk divides into four branches close to the slab. A maintenance beam spans the near fork. Leave the opening below it clear so Pim can swing through. Put the service stair on the outside of the trunk.

Use the paintings for shapes and light, and the map for placement. The gate painting shifts the landing to the right to show it beside the ship. Keep it opposite the gate in the blockout. The next test is a playable blockout of both swings, including clearance from the first fog comb and its tether. The ship needs a safe path when Pim misses it or stays attached.

## The spot before it was built

Seedream 5.5 combines the [original concept](../seedream-5.5.webp) with the orchard gate capture. The other paintings use that design and their own game views. Keep [Sunburst 2.6](../gpt-image-2.6-sunburst.webp) for the rail silhouette and [Nano Banana 3](../nano-banana-3.webp) for the truss and suspension.

| Orchard gate · harvest | West side · dusk | Lower roofs · afternoon |
| --- | --- | --- |
| ![Gate before the crossing](ramp-game.webp) | ![West view over the railway](dusk-game.webp) | ![Up from the workshops](pier-game.webp) |
| `-94.5, 40, -17.5` | `-126, 51, -42` | `-109, -12, -86` |

The nursery stands closer to the dusk spot than the painting shows, so the game looks at it from further back.

## The gray model

What the game has at each painting's spot, without colors or textures. The spots are the `views` in [graft-quay.ts](../../../game/places/graft-quay/graft-quay.ts), as stand, yaw, pitch and vertical field of view. Capture them with `lockf -k /tmp/blend-capture.lock bun run capture --gray --place graft-quay --size 2720x1530 --out folder`.

| Orchard gate | West side | Lower roofs |
| --- | --- | --- |
| ![Gray model from the orchard gate](gray/ramp.webp) | ![Gray model from the west](gray/dusk.webp) | ![Gray model from the lower roofs](gray/pier.webp) |
| `-94.5, 40, -17.5`, −0.24, 0.12, 70° | `-137, 45, -29`, −1.48, −0.24, 66° | `-109, -12, -86`, 3.633, 0.72, 80° |
