# Blend

A first-person parkour game about Pim, a puppeteer, and Pom, the grappling hook with a face on the back of Pim’s glove.

![Pim and Pom trade grins on the outside of a commuter train](concepts/train.webp)

## Gameplay concept

In a ten-second first-person run, Pim vaults, leaps and swings twice through Saltcourt, then lands on the train. Pom winks. The look combines the open dawn sky of [Dawn](concepts/dawn.webp) with the painted planes of [Partners in crime](concepts/train.webp).

- [`models`](models) holds the models as `.glb` files, with rigged hands and Pom's expressions as shape keys. They are built in Blender by [`build.py`](models/build.py), so edit the scripts rather than the files. Rebuild all with `bun run models`, or name the ones you want.
- [`film`](film) holds the three.js scene, the painted look, the flight path and the synthesised sound. Render the video to `concepts/gameplay.mp4` with `bun run film`; the file is not in the repository. This needs `ffmpeg` and Playwright's Chromium (`bunx playwright-core install chromium`).

## The swing

Sprint off a rooftop, catch the underside of a train line and swing low over a night market. Release into a vault as the train passes overhead. Someone’s still singing karaoke in the window you just flew past.

The aim is to carry momentum from running to swinging and back again. Mirror’s Edge is a reference for the sense of a body in motion. Spider-Man and Bionic Commando are references for the swing and the pull. How much control the player has over the line is still open.

Pom keeps the partnership visible in first person. Pim can look straight at the landing while Pom steals a glance at the drop. A raised eyebrow might be enough.

![Pim swings through the market in the rain, with Pom looking sideways from the glove](concepts/neon-rain.webp)

## Saltcourt

Saltcourt is the working name for a city built up the sides of an estuary. Look up from a food stall and you can see the underside of a swimming pool. Look down from a football pitch and you can see a tram pass beneath your feet.

- **Above**, abundant sunlight powers gardens, homes and public spaces under huge translucent solar fans. Long gaps leave runners exposed.
- **Below**, efficient steam technology powers a dense city of trams, markets and public baths. Insulated ceramic mains wrap around homes. Heat from the turbines can warm the pools.

Both districts should feel like places people would choose to live. Dark steel, precise lines of light and a little neon noir carry the Tron and Blade Runner influences. Color comes from the life of the city. A route should make sense from the shape of a beam, the gap beyond it and the movement of a passing train.

![A steam tram, baths and food stalls below the sunlit solar district](concepts/solar-and-steam.webp)

## [Twelve views of Saltcourt](concepts/studies/README.md)

Six pairs of paintings explore how a run might feel, from the quiet of a suspended orchard to a close call with a train.

## Five open art directions

Each study tries a different scene. The final style is open.

| Study | What to look at |
| --- | --- |
| [Partners in crime](concepts/train.webp) | Arcane-inspired painted planes and the shared grin between Pim and Pom. |
| [Neon rain](concepts/neon-rain.webp) | Rainy Tokyo in thick oils. The cable stays legible against busy streets and wet reflections. |
| [Rainbow estate](concepts/rainbow-estate.webp) | Gritty London at sunset. Laundry and rooftop football give the skyline a human scale. |
| [Dawn](concepts/dawn.webp) | Blue Eye Samurai-inspired restraint. A small silhouette against open sky makes the swing feel enormous. |
| [Freefall](concepts/freefall.webp) | Æon Flux-inspired linework, extreme foreshortening and improbable buildings. |

![Pim vaults a concrete wall beside a rooftop football match](concepts/rainbow-estate.webp)

![A swing beneath a solar canopy over the misty coast](concepts/dawn.webp)

![Pim and Pom upside down above pools and tennis courts](concepts/freefall.webp)

## Early explorations

[The rooftops](concepts/rooftops.webp) and [the first swing](concepts/first-swing.webp) capture the height and speed. The bright anchor rings, color-coded routes and repeated industrial towers are set aside.

[The bathhouse district](concepts/saltcourt.webp) explores a city where each building lifts water to its uphill neighbor. [Pim and Pom’s first swing](concepts/pim-and-pom.webp) brings the player close to diners and water lifts. Keep that intimacy. Go easy on bells, ornate machinery and period costumes.

![Four character studies, from left to right, Ama Rask, Brother Halibut, Pim and Pom, and Oma Quill](concepts/characters.webp)

The lineup pairs each trade with a way to climb. Ama Rask listens for leaks and carries a plumber’s hook. Brother Halibut clears canals with a mechanical eel. Pim handles Pom with a puppeteer’s touch. Oma Quill repairs chandeliers with a crystal plumb line. Pim and Pom are the pair to keep exploring.
