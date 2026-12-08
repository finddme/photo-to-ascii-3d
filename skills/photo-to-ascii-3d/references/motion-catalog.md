# Motion catalog

The rules are in SKILL.md section 3. This file holds worked examples. They
come from the samples made so far, all night scenes or indoor objects in a
9:16 frame, so treat them as examples of the rules, not as defaults to reuse.
Pick the motion from what the photo shows.

## Scenes

Three beats: hold on the photo, a short approach with a change of viewpoint,
an event at the hero.

| Photo | Approach and viewpoint change | Event | Notes |
|-------|-------------------------------|-------|-------|
| Night shopping street with a lit tower at the vanishing point | walk about 8 m down the street, then rise over the roofs toward the tower | fireworks behind the tower | 16 s. The rise shows depth that a long walk would not; the tower occludes the fireworks because both are 3D |
| Hotel lobby with a big Christmas tree (opening on black, by the user's choice) | half an orbit (about 220 degrees at 20 degrees per second) round the tree at a fixed distance, ending at the front, then up a little (to 2.5 m; from gallery height the tree read dark) | the tree's bulbs come on in a band climbing from bottom to top, always on the side facing the camera; the hall's downlights come on one by one outward from the tree; snow outside the windows | 16 s. A camera that stopped while the lights kept climbing read as giving up; a full orbit (even at 36 degrees per second) was dizzying, so the lights climb over half a turn and the camera follows them all the way. The light front is computed from the camera angle (`Switch` helix) |
| Night alley with paper lanterns | stand in the dim alley, walk in, look up at the big lantern | lamps switch on one by one, the lantern sways in the wind | Abandoned sample: the ground below the photo never looked clean. The motion idea was fine |

Other events that fit a place without a long route: snow or rain, a train
or tram passing at the far end, lights coming on at dusk, a shop shutter
rolling up, birds lifting off a roof, steam from a vent, a flag in the wind.
Snow exists as a converter effect; the others are built in Blender.

## Objects that do something

The action the object exists for, as beats, with a slow orbit for depth.

| Object | Beats | Notes |
|--------|-------|-------|
| Stovetop moka pot (no photo) | boils with the lid rattling on its hinge, lifted, pours into a cup, set down; 10 s loop | the lid turns about its hinge, not its centre. Steam and the pour are converter effects |

## Objects that are made

The making, in the order a maker really works. Parts arrive the way they
really would. End the orbit on the photo's viewpoint, so the last frame is
the photo.

| Object | Order | Notes |
|--------|-------|-------|
| Layered cake slice with cream, syrup and strawberries | sponge and filling layers stacked one by one, the sides coated in one sweep, cream poured over the top and running down, syrup poured around the base, whole strawberry set on top, cut pieces placed on the syrup | Never drop the finished body in whole. The syrup is poured onto the plate, it does not seep out from under the cake. The coat sweeps as described below |
| Same, with snow | as above, snow starting with the first layer, some flakes flashing | made from the plain render's passes; see effects.md |

### A sweep around an object

A coat spread, a wrap, a ribbon: start just behind the silhouette edge the
camera sees at that moment and move across the visible face in one
direction. Starting at angle 0 can put the seam in the middle of the visible
face, so half of it fills now and the other half a turn later. Advance by
length along the outline, not by angle, or a non-round outline (a wedge)
fills at uneven speed.

### A poured liquid

A straight cylinder reads as tap water. Build the stream from where the
pouring point was a moment ago at each height, and let the surface it lands
on fill in along the same path.
