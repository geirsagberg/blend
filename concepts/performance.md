# Performance work

[Frame costs](../README.md#frame-costs) explains the profile and its numbers. This is how to tell a real gain from noise, and what has been tried.

## Compare two versions

1. **Know the noise.** Time the same code three or four times in every view you will judge by. Most views stay within 0.1 ms. Hillside Homes jumps between about 12.0 and 12.4 ms on its own.
2. **Change one thing.**
3. **Alternate.** Run old, new, old, new, each under its own capture lock, and compare the pairs. Use the same clock, 40 frames to settle and an even number of timed frames, since shadows are made in every other frame. Read one pixel back before and after, so that the graphics card is done when the clock stops.
4. **Check every view**, so that a gain in one doesn't cost another: the wooded hillside (`--stand=139.6,-6.6,-328.3 --yaw=2.85 --pitch=-0.08 --weather clear`), the orchards, Market Street, the baths, the station, the harbor, the fan works and Hillside Homes.
5. **Compare the pictures pixel by pixel**, in storm, dusk and ebb too when lamps, rain or steam are involved. Compare frames of a quick turn when something is left out by where Pim looks.

Name the machine beside every timing. The goal is set for the M4 Mac mini, and an M3 Max is limited by other things.

Before building something large, measure the most it could save, with its own cost left out.

## What changes pixels by accident

- Sharing or sorting materials changes which of two surfaces at the same depth wins.
- `texture()` inside an `if` picks another level of detail at the edges. Use `textureGrad()`.
- Subtracting world positions in script and in a shader rounds differently.

## Tried on the M4

| Idea | Result |
| --- | --- |
| Leaving out trees, people or the fan works' water when out of view | under 0.1 ms |
| Updating transforms once per frame | 0.01 ms |
| Uploading only the used part of buffers | nothing clear |
| Sharing identical materials | nothing on the hillside, and pixels change |
| Splitting meshes that span the city | nothing clear; 64 m cells make Hillside Homes 1.1 ms slower |
| Drawing the depth of distant leaves first | 0.7 ms slower |
| Skipping lamp halos and steam that add nothing to a pixel | 0.1 ms for 60 lines |
| A tight box around the lamps | nothing clear |
| Skipping the slope textures where they don't show | nothing, and pixels change |
| Leaving out what solid things hide, worked out by the processor in the same frame | station 1.6 ms, baths 1.0, hillside and Hillside Homes nothing, for 800 lines |
| Leaving out what leaves hide too, by asking the graphics card | hillside 1.7 ms, but things pop in one or two frames late |
| Drawing things that share a shader one after another | 0.5–1 ms less script, at most 0.2 ms per frame |
| Simpler models from closer by (`LEVELS` in `detail.ts`) | kept: weir 0.5 ms frozen, 0.2 live. It was 1.0 while trunks and other thin things lost half their triangles, but that left holes |
