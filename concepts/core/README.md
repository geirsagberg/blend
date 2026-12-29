# Saltcourt

## Painted

### Solar

![A red train crosses the estuary beyond a low wall between citrus trees.](painted/solar.webp)

The gap between the planters frames the vault and the train beyond it. How far does Pim drop on the other side of the wall?

### Between

![Two plumes catch the last sun above the vaulted baths.](painted/between.webp)

The garden rests on concrete piers, with heating mains fixed to their sides. Where can a runner leave the garden and reach the bathhouse galleries?

### Steam

![Rain falls past a ceramic main onto the stalls below a railway bridge.](painted/steam.webp)

From the upper walkway, the light well picks out the way down the street. Which awnings can take a landing?

### Swing

![Pom watches the passing train while the line leads up to a bridge girder.](painted/swing.webp)

Pom can watch the train from low on the right and leave the pump house roof in view. How early in the swing can Pim see the edge of the roof?

### The orchard line

![A crate of oranges speeds between orchards on concrete piers.](painted/orchard-line.webp)

A pair of steel cables carries fruit between the two packing sheds. How much room does Pim need to brake at the far end?

### Spillway

![Water spills over a curved weir beside a path under the railway.](painted/spillway.webp)

The curve of the weir and the handrail lead the eye under the train. Can Pim beat it to the arch?

### Fan bridge

![A narrow bridge crosses in front of a backlit ventilation fan.](painted/fan-bridge.webp)

The duct carries the fan and the walls carry the footbridge. How much of the crossing goes dark as a blade passes?

### Last ferry

![A lamp lights an empty bench as the ferry leaves the quay.](painted/last-ferry.webp)

The sawtooth roof of the boat shed and the dome of the baths stand out in the dark. Can a runner still pick out the quay lamp from a passing train?

### The deep end

![A runner swings beneath a glass pool toward a balcony above the street.](painted/deep-end.webp)

Light from the pool falls across the main and the stalls. Can Pim clear the balcony rail from the nearest girder?

### The salt road

![Low tide exposes a cobbled road beneath ships on braced timber stands.](painted/salt-road.webp)

The shipyard gives the sand flats a place below the city. When the tide covers the road, can Pim still swing between the bows?

## Built in 3D

Use these for perspective, structure and scale, which are true here. For the look, follow the paintings.

The scenes are built at true scale in Blender by the scripts in [`models/core`](../../models/core). Render one with `uv run models/core/render.py solar`, and add `--clay` for the gray version. [`textures.py`](../../models/core/textures.py) downloads the textures and lists their sources.

### Solar

![A solar fan and a red train beyond a terrace in low sun.](built/solar.webp)

The fan, the viaduct and the housing keep their true sizes and still leave the vault over the wall clear. The far shore is still bare hills, and nobody is out on the terraces.

[Gray version](built/solar-clay.webp)

### Between

![White mains run down between lamplit vaults as the sun sets behind the viaduct.](built/between.webp)

The garden, the vaults and the quay stand on one structure, and each main runs from a valve house to a foot on the quay. The pools are hard to see from here, and the gap needs a far bank.

[Gray version](built/between-clay.webp)

### Steam

![Rain falls on stalls and lit windows, with pale light at the end of the street.](built/steam.webp)

One pale light at the end of a warm street shows the way. The awnings hide the stalls from above, so the market shows only as light through cloth.

[Gray version](built/steam-clay.webp)

### Swing

![Pom holds the line beside a red train, with a lit roof ahead.](built/swing.webp)

The arm, the train and the landing all fit in one view at true scale, with 48 cm from shoulder to wrist. The train still feels slower and tidier than the one in Crosswind.

[Gray version](built/swing-clay.webp)
