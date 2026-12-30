# The First Deck

The oldest deck of the upper city, where the run starts. It was the first promise of [the story](../../story.md): sun for the households below. Today a lane of theater trades leads from the start to a mirror court, whose light well sends the sun down to the street. A theater stands at its seaward end, where Pim's show ends with the leap.

**The thing you remember:** a stage at the end of the deck with nothing behind it but the drop, the steam and the sea, under a tall steel fly tower.

![Plan](plan.svg)

![Long section](section.svg)

## Layout

Coordinates are meters in the game. Facing the sea is facing −z, with the railway on the right (+x).

| Part | x | z | Top y | What it is |
| --- | --- | --- | --- | --- |
| Lift Court | −28 to 0 | 72 to 36 | 40, walks 40.14 | Where people arrive from below, and goods for the theater with them. Two headframes stand on the west edge, at z 62 and 46, with a brick winding house between them. See [the Lift Court](#the-lift-court). |
| Lane | −13 to 13 | 34 to −2 | 40 | Puppet makers' shops and a two-floor saw-tooth workshop on the west edge, a timber rope walk on the east edge, 11 m of lane between. |
| Mirror court | −13 to 13 | −2 to −43 | 40 | A light well 16 m across at (0, −12), ringed by eight tracking mirrors in two arcs, under a chandelier of fixed mirrors on two steel arches. The keepers' tower stands at (−10, −28). |
| Crown walk | −13 to 13 | −43 to −59 | 41 | The top row of the theater. Three broad steps lead up to it from the court. |
| Seating | −13 to 13 | −59 to −73 | 41 to 35 | 14 rows, each 0.43 high and 1 deep, two stair aisles with brass handrails. Pim runs down it. |
| Orchestra | −10 to 10 | −73 to −80 | 35 | A flat floor in front of the stage. |
| Stage | −12 to 12 | −80 to −104.5 | 38 | Worn timber on a 3 m concrete front, with steps at both sides. At the edge a low steel rail with a 4 m opening where the boards end in a polished lip. The leap goes from here to the main at z −131, from the same height as today. |
| Fly tower | legs at x ±11, z −84 and −102 | | gridiron 58 | Riveted dark steel. Battens, ropes, sandbag counterweights, furled painted drops, a catwalk across the top with a ladder up from the stage. Pom catches the gridiron and the batten pipes. A furled drop hangs over its pipe, clear of the line. A truss between the inland legs carries the house curtain, and Pom catches that too. The ropes are tied off at a pin rail on the east side. A wing curtain hangs from an arm on the seaward leg there. Performers wait behind it when it is drawn out for a show, and it is tied back after. A spare line hangs to a sandbag at the edge. |
| Lift yard | −40 to −28 | 68 to 40 | −24 | The foot of the lifts in the lower city. Carts, crates, a gate. |

The railway runs along the east edge at x ≈ 17 and y 36.5, so train roofs pass at deck height. Inland it curves around the Lift Court 7 to 11 m below, at y 33 to 26. The court keeps 4 m clear of it.

## How it is held up

The First Deck was rebuilt on arches when its first straight piers cracked in the salt air (see [the story](../../story.md#what-the-upper-structures-are-for)). It is built like [Wash Steps](../../wash-steps/hall.webp) and [the orchards](../orchards/wide.webp).

- **Piers** of board-marked concrete, 4 m square, stand free from the lower city at y −24 up to the arches. The middle has pairs at z 31, 11.5, −8, −21 and −34, and the theater at −59, −84 and −102. The pairs at −8 and −21 stand on both sides of the light well, under the chandelier's arches. The one at −34 ends the hall and takes a truss.
- **Wide arches** spring from the piers at y 30 and carry the deck edge. They are round where the bay is narrow, and flatter where it is wide. Narrow boards follow the curve on the underside, a raised band runs along the edge, and a slim band on the pier marks where the arch springs. Transverse arches cross under the deck between each pair, except at −8, where the shaft of the well is.
- **The hall of workshops** lies between the arches and the deck, from z 34 to −35: brick infill with windows. Beams from pier to pier carry its floor, and one more lies halfway across each wide bay on the beams along the edges. Glazed ceramic mains run down between the piers, as in [Between](../../core/painted/between.webp), which shows this deck's seaward edge.
- **Under the seating** one arch on each side spans 20.5 m from the crown to the stage. It springs at y 22.9, so that it can rise under the lowest rows. A girder at the foot of the seating lies on the crowns of both. Raking beams come down to the girder, and level ones go on under the orchestra to the wall of the scene dock. The bay is open, so the steps show from the street.
- **Under the stage** the piers are 5 m square and carry the fly tower's four legs. The scene dock fills the space between them under the stage, with lit windows toward the lower city. The slot in the stage floor for raising drops is shut, because it lies across the way to the leap.
- **Under the Lift Court** stand two pairs of piers, at z 46 and 62, one for each lift. An arch joins them on each side, and half an arch reaches out 8 m from them at both ends. Two flat steel bars on each side tie the free corners back over the piers, so that the two ends balance. A round cast-iron plate holds each end, except in the corner where the slab steps in, where the bars bear against a flat plate. Nine smaller round ones on the inland face end the rods in the ribs. Rooms of brick fill the space between the piers. Their door is on the west side, on a railed landing that runs past the pier to the frame of the lift at z 46. The winding house's steam main climbs through the rooms.
- **The lifts** run in open steel guide frames down the outside of the two piers on the west edge of the Lift Court. A glazed steam main climbs beside a pier to the winding house: steam from below drives the lifts above. One cage rises while the other descends, and each counterweight travels in its own guide beside the shaft. The ride takes 20 seconds, with an eight-second wait at each landing.
- **The cage lanterns** bolt under the roofs, beside the way through. The winding-house crew fills the oil reservoirs and trims the wicks at the court landing. The warm light travels with each cage down into the steam.

Everything on the deck answers the four questions of the [art bible](../../art-bible.md#how-saltcourt-is-built). Put a 2.1 m door, a 1.1 m railing or a person near anything large.

## The Lift Court

![The painting the court is built after](reference/lifts.webp)

The court is a landing at work. `lift-court.ts` lays it out, and `models/places/first_deck_lifts.py` holds its models.

- **The cart way** runs level from the lane to both landings, in small stones between raised curbs. The walks beside it stand 14 cm higher, in pale limestone flags. Feet have browned the short ways between the lane, the landings and the door of the winding house. Rain stands where the paving has sunk, and runs off through a cast-iron grate inside the railing.
- **The winding house** stands on an island between the landings. It is red brick, with arched iron windows and a louvered vent on the ridge. Its doors stand open toward the lane, and Pim can walk in. The engine fills the room: a drum that takes in one rope while it pays out the other, a gear, two steam cylinders and the driver's gauges. The steam main comes up through the deck beside the house, past a valve and a gauge, and the exhaust leaves by a pipe on the roof.
- **The headframes** are riveted girders in dark green. Rust gets in only at the joints. A ladder on each one leads from the landing to the platform under the wheel, for whoever oils it.
- **At each landing** an attendant has a booth with a sliding window. A post at the edge holds a bell for calling the lift, and a red and a green lamp that the yard below can see. A slate lists the departures.
- **The walk to the east** holds goods for the theater's trades: props, canvas, battens, paint and rope, with carts, sack trucks and a scale to weigh them on.
- **The walk to the south** is for waiting, on benches between planters of olive, rosemary and lavender. The puppet makers file iron at a bench below the end wall of their row.

## The middle

Three options were blocked out and painted: a backstage quarter, a lido and a mirror court ([block-outs](blockout/), [paintings](options/)). The game has the mirror court, with the backstage quarter's trades along the lane (`d-court` in the block-out).

- **The lane** is the start. The theater's trades work in it: marionettes are carved in the shops, scenery is built and painted in the workshop, and rope for the fly tower is laid in the rope walk. Carts, crates and the rope walk's roof make the first climbs. A hoist beam over the workshop's big door is the first high catch.
- **The light well** keeps the charter's promise to the street. Mirrors throw the sun down a shaft whose arcaded wall opens onto the hall of workshops. One riveted iron ring at y 24 hangs under the shaft, on a strut to a wall plate on each of the four piers around it. A swing out under the ring meets the underside of the hall floor, 2.8 m above it, and loses most of its speed.
- **The mirrors on the deck** follow the sun and throw it up (`mirrors.ts`). When the weather changes, they set out as the new sun comes out and reach it 4.5 seconds later, as the change ends. Their iron turns with them, so Pim can ride on one. They keep clear of the railing, the arches, the workshop and each other all the way. Eight of them stand in two arcs, east and west, so the stage stays in sight from the start. Each is 3 by 3.6 m of silvered glass, on an iron post with a geared head.
- **The chandelier** hangs over the well at y 51 and faces down. Its eight fixed mirrors form an octagon 14 m across with an open middle. Each takes the light of one mirror on the deck and sends it straight down, so the light clears the shaft's wall at any hour.
- **The beams** fall from the eight mirrors of the chandelier to the square in the street, and show in the dust and the damp (`drawBeams` in `draw.ts`). They lean a few degrees away from the sun, only as far as the shaft and the ring let them through. A mirror on the deck gives a beam as strong as the share of its glass that the sun reaches (`sunlit`), in every weather. The beams fade in as the mirrors find the sun. The low sun of a sunset gets past the keepers' tower to only a few of them.
- **Two steel arches** carry the chandelier. They cross the deck at z −8.7 and −20.4, stand over the piers and reach y 57. Two girders join them at the top.
- **The keepers** clean the glass. Their tower at (−10, −28) has an outside stair and a gallery at y 56.8. A bridge leads from the gallery to a walkway on the west girder, and a ladder goes down to the chandelier. A gap in the walkway's railing opens over the chandelier's middle.
- **Pom catches** the arches, the girders' inland ends at (±3.3, 56, −5.6), the ties between the arches at (±9.8, 50), the chandelier's outer frame at y 52 and the ring under the shaft.

![Section through the light well](well-section.svg)

- **The seaward end** is paved and open, with a pergola on the east edge and a row of planters before the steps to the crown walk.

## Ways in and out

- Start at the inland end of the lane and run seaward through it and the court to the crown walk, then run down the seating, climb the stage and leap.
- Drop into the light well and swing from the ring under it down to the street. From the keepers' walkway, the way in is through the middle of the chandelier.
- Swing from the fly tower's gridiron over the stage.
- Climb the ladder of a lift headframe, or catch the headframe with Pom, and drop to the lift yard, or ride a cage between the yard and the Lift Court. Board from the yard on the west side or from the court down the short steps on the east side. The landings are open, so Pim can drop onto a cage roof from the court. Descending cages and counterweights nudge Pim aside in the yard.
- Step off the train onto the rope walk's roof.

## Views

The views in the game's `firstDeck` place, in the afternoon:

| View | Stand | Looking |
| --- | --- | --- |
| `start` | (0, 41.7, 30) | Down the lane toward the court, the stage and the sea |
| `court` | (2, 41.7, 3) | Out of the lane onto the well, the keepers' tower and the stage |
| `well` | (−5, 46.1, −3) | From the workshop's gallery, over the mirrors and into the well |
| `lane` | (1.5, 41.7, 1) | Back up the lane, the workshop on the right |
| `shaft` | (0, −22.1, −8) | Up the light well from the street |
| `lifts` | (−4, 41.7, 35) | West and inland over the Lift Court, at the winding house and the headframes. Made after [the painting](reference/lifts.webp) |
| `stage` | (0, 42.7, −58) | From the crown walk, down the seating to the stage and the sea |
| `leap` | (0, 39.7, −102) | Off the stage, down into the steam |
| `under` | (−22, −22.2, −64) | Up from the lower city at the piers, the stepped soffit and the scene dock |

## Paintings

The directions that led here are in [studies](studies/): the mirror court, the lift heads, the sky stage, both together, and the leap. The options for the middle are in [options](options/), and the gray model's captures in [gray](gray/).

Five of the gray captures show the block-out of the wider arches, and each has a painting of the same name in [reference](reference/):

| Capture | Stand | Yaw, pitch | Lens | Shows |
| --- | --- | --- | --- | --- |
| [`street`](gray/street.webp) | (−20, −24, −18) | −1.768, 0.830 | 84° | Up between the middle's piers, at the mirror shaft with its one iron ring |
| [`hanging-workshops`](gray/hanging-workshops.webp) | (40, 12, −58) | −2.783, 0.125 | 70° | The deck at (52, −26), with the workshops in the inland half of its arch |
| [`lifts`](gray/lifts.webp) | (−4, 40, 35) | 2.2, 0.16 | 70° | The game's `lifts` view |
| [`lifts-inside`](gray/lifts-inside.webp) | (−22, 40, 67.8) | 0.181, 0.192 | 70° | From the inland landing: the headframe's legs and shoes, the winding house and the lane beyond |
| [`lifts-arches`](gray/lifts-arches.webp) | (−50, 20, 85) | −0.860, 0.132 | 70° | The Lift Court's inland half arch from outside, with its ribs and piers. Taken at 2 s, before the train crosses in front |

The block-out in [blockout](blockout/) rebuilds the game's city in Blender as gray boxes, with each option on top. [`well.py`](blockout/well.py) holds the mirrors' geometry, prints how much light reaches the steam and draws the section. `blockout/render.sh` dumps the city and renders every view, one at a time under the capture lock.
