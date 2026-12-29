# Disguise Multi Transport Control

Controls the transports of a disguise MultiTransport Manager over the network.

## Setup

In disguise:

1. Create a MultiTransport Manager and add your transports to it.
2. Assign tracks to the transports, or use the automatic set list.
3. In the MultiTransport Manager, add an event transport and set its port.

In Companion, enter the address of the disguise machine and the port of the event transport.

See [MultiTransport](https://help.disguise.one/designer/timeline-tracks-transports/multitransport-controller.html) in the disguise manual.

## Actions

- **Go To Cue** goes to a cue number or timecode in a track, and plays, plays the section, loops it or stops. It can crossfade for a number of seconds, or with a section of a track.
- **Transport Command** plays, plays the section, loops it or stops, without moving.
- **Refresh lists** reads the transports, tracks and sections from disguise again.

The target can contain variables. For the other options, switch to an expression to use a variable.

## Transports, tracks and sections

The lists come from disguise. New and renamed transports and tracks appear by themselves, at the interval in the settings.
After changing the sections of a track, use **Refresh lists**.

Only sections with a name can be used for a crossfade.

## Known issues

Crossfades are reported not to work in disguise r30.8 and later.
