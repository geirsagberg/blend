# Decisions

How Blend changed direction, and why. The docs describe the game as it is; this log keeps the turns that led there, for the dev log.

When Geir changes direction, the lead adds an entry: the date, what he decided, why in his words when he gave them, and the commit. Newest last. Entries marked *to ask* wait for an interview with Geir.

## 25 December 2026: Blend begins

*To ask:* where the idea came from, and what the first prototype set out to prove. [The ideas behind Blend](ideas.md) holds the first paintings and captures.

## 28 December 2026: Reports lead, not the agents' scores

Geir's reports from the game came before rows the agents scored themselves, and logic and detail came before matching paintings (`d781d75`). *To ask:* what prompted it.

## 29 December 2026: Pom sits on the outside of the cuff

In a builder's thread: "Palm should not be towards Pim" and "Right hand should be pretty much like left hand, only with Pom on the wrist" (`ce5d9c6`).

## 29 December 2026: The check stays quick

`bun run check` had grown slow. The whole-city sweeps left it and run only when a change touches what Pim can stand on, climb or touch (`2f40184`).

## 29 December 2026: Only the game publishes

A push publishes to GitHub Pages only when it changes the game, and anything else on demand (`594fee1`). "Only publish when the actual game changes. Other pushes can be done on demand."

## 29 December 2026: The dusk glare stays

A builder had reduced the dusk glare without being asked. Geir preferred it as it was, and it came back (`868f97f`).

## 29 December 2026: Each kind of picture has its own purpose

Builders had copied what paintings showed: a bollard, white foam, thinned steam. Geir wanted "a shared understanding of what we seek to achieve and why, not just a dumb implementation of some words in a document". References are targets, concept art gives the mood, style and feeling, and studies explore. The guidance was stripped down "to rely on the inherent judgement and a few guiding principles" (`6dbd369`). *To ask:* who judges feeling against craft.

## 29 December 2026: Neon writes speed code, not 3D

Neon (Gemini 4) may write the code for frame and load time, but doesn't build models, places or shaders that change the picture (`8a98ad6`). It then halved the load time (`aae78c6`).

## 29 December 2026: Geir chooses the work

The agents had spent their rounds on flanges and gauges. "The result became quite nice, but probably not something I would have picked first." Geir would rather have reworked the Wash Steps' washing area, or the arches that hold up the new mains, "mostly stuff that I notice while playing". Reports from the game only collect, and builders work only on what he prioritizes after planning it with the lead. The agent-written quality table and its page were removed (`ca8f481`).

## 30 December 2026: The rope bends around edges

Pom's line used to pass through buildings and hang slack before snapping taut. After playing a prototype: "Both the snug line and the wrapping work really well. Make them default." C lets out line, and may later serve for crouching or sliding (`0f569e8`).
