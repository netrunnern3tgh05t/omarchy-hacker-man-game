# HACKER-MAN — design

A story-driven maze chase with stealth, inspired by the "drones" scene of the Netrunner screensaver.
The player is a hacker who found government corruption and is now hunted by the city's police drones.
They are shown as a green blip on a drone radar over a city district.
The story runs over 20 maps (see `STORY.md`), and endless play follows.
It's an original design: no Pac-Man names, characters, mazes, sounds or look.

## Platform
- Browser game: one `index.html` file using three.js, played from Omarchy Game Vibes.
- Installed into Game Vibes as `~/Games/vibes/hacker-man` (a real folder: Game Vibes skips symlinked ones).
- The look is Netrunner only. The palette is hardcoded and ignores the desktop theme:
  - background `#1a1d20`
  - red `#f0524a`, green `#4cc26a`
  - orange `#ff8a1a` as an accent
  - bright variants `#ff7a72`, `#82dd97`, `#ffb454`
- Bloom is always on.

## Look
- Everything renders through a block-ASCII post-process shader: quarter blocks plus katakana/hex glyphs, in the Netrunner palette. Gameplay uses a finer cell size than cutscenes, so the two cut together seamlessly.
- Gameplay uses an orthographic camera looking straight down: a flat radar. There are no character models in gameplay; the runner and drones are blips. The whole sector is always on screen, about 15×11 junctions, scaled to the window.
- The map is a generated grid of irregular, dim green-tinted city blocks with streets between them.
- A radar sweep line rotates over the map.
- Drones are glowing red diamonds with a label (`D-01 SWEEPER`), and their scan cones tint the streets red.
- The runner is the brightest thing on screen: a green capsule with a fading trail and the player's handle on a sticker tag.
- Data shards are small katakana/hex glyph tiles drawn on a canvas.
- The drone DOCK is a central block marked with a red `DOCK` sticker tag.

## Controls
- Arrows, WASD or hjkl set a direction, and the runner keeps moving. A turn pressed early is held until the next junction.
- Esc pauses, Q goes back to Game Vibes from pause, M mutes everything, N toggles the music only (saved), and ? shows help.

## Detection: TRACE
- Buildings block cones, so a drone sees only down the street it's on. The SPOTTER is the exception: its beam stops only at the edge of the map.
- Being seen raises TRACE, and hiding lets it drain.
- A sighting tells every drone your *last known position*.
- At 100% TRACE there is a LOCKDOWN: every drone knows your exact position until TRACE drains below 60%.
- TRACE resets to 0 each sector.

## Speed
- The runner is a little faster than every drone except an alerted HOUND on a fresh trail.
- Alerted drones get +15% speed, and each sector adds +4%. Drone speed is capped at the runner's speed, so a fair escape always exists.

## Drones
The drones are the police fleet, the **Civic Response Grid (CRG)**.

| Type | Cone | Behaviour | EMP |
|---|---|---|---|
| SWEEPER | wide, slow swing | Flies a fixed patrol loop and never chases. A sighting broadcasts your position. | stall + capture |
| HOUND | none | Follows your walked trail (fades in about 6 s), faster on a fresh trail, and wanders with no trail. | stall + capture |
| INTERCEPTOR | narrow | Calm: guards the densest shard cluster. Alerted: flies to the junction ahead of you or to your nearest shard. | stall + capture |
| SPOTTER | very long, thin, rotating | Hovers over a rooftop and hops to another every 15 s. It never touches you. | blinded about 6 s, no capture |
| CLEANER (from map 13) | medium, fast swing | An unmarked black-and-orange HALCYON drone, not police. It always hunts your last known position at near-runner speed. | slowed only, no capture |

## EMP node (hijack)
- There are 2 per sector, in opposite halves of the map. Picking one up releases a radius blast.
- Drones inside the blast turn green and stall for about 4 s. Touching a stalled drone captures it.
- A captured drone reboots red at the DOCK a few seconds later.
- The EMP also wipes your trail and halves TRACE.

## Win / lose loop
- The entry point is a corner junction.
- Each map has one orange **EVIDENCE** file in a guarded dead-end. You must take it to extract, and it unlocks the story beat after the map.
- Collecting 80% of the shards and the EVIDENCE opens an UPLINK at the junction farthest by path from the runner at that moment. Reach it to extract.
- Leftover shards are optional and worth a bonus.
- You have 3 jack-ins, with +1 at 10,000 points and every 20,000 after that, up to 5.
- Getting caught respawns you at the entry point with 2 s of blinking invulnerability. TRACE goes to 0 and drones return to patrol; shards stay collected.
- **Story:** losing the last jack-in restarts the current map. Jack-ins refill each act.
- **Endless:** losing the last jack-in ends the run as FLATLINED.

## Modes
- **STORY:** maps 1–20 in 5 acts, with cutscenes. Progress is saved after every map, and CONTINUE resumes it.
- **ENDLESS:** unlocks once story is beaten. It runs from sector 21 onward with harder ramps.
- **FILES:** a title-screen menu for rewatching any cutscene already seen.

## Sectors
Maps are generated from their number, so story maps are the same every time.

| Sector | Drones |
|---|---|
| 1 | SWEEPER, then the HOUND launches after 10 s |
| 2 | + INTERCEPTOR |
| 3 | + SPOTTER |
| 4 | + a second SWEEPER |
| 5 | + a second HOUND |
| 6 and later | +1 drone of a rotating type every other sector, up to 8 drones |
| 13 and later | one of those slots is a CLEANER (2 from map 17) |

A one-line hint sticker shows the first time each mechanic appears (first cone, first EMP node, uplink open), and never again after that.

## Scoring
- A shard is worth 10 × the GHOST streak. Each shard taken while unseen raises the streak, up to x5, and being spotted resets it to x1.
- EMP captures within one blast score 200, 400, 800 and 1600.
- Extraction is worth 500, plus 1000 if every shard was taken.

## Handle and leaderboard
- The title screen has a `HANDLE:` field with a blinking block cursor. It's prefilled with the last handle used, or `netrunner` for a new player. It's limited to 12 characters (A-Z, 0-9, `-`, `_`) and saved.
- Enter or Space jacks in.
- The handle appears on the runner's sticker tag and in the bottom-left HUD (`<handle>@hex7 // clock`).
- There are two leaderboards: STORY (a full run's score) and ENDLESS. Each is an arcade-style local top 10 of handle, score and sector, stored only in the browser. It's seeded with drone-type rivals (`SWEEPER 5000`, `HOUND 4000` …).
- The table appears on the title screen and the end screen, with your entry highlighted.

## HUD
- **Top left:** a red sticker tag, `SECTOR 01 // AERIAL PATROL`.
- **Top right:** score, GHOST xN, and jack-ins as green blocks.
- **Bottom left:** `<handle>@hex7 // clock`.
- **Bottom centre:** the TRACE bar in eighth-blocks. It turns orange above 60% and pulses red at LOCKDOWN.
- **Bottom right:** `SHARDS 34/52 · UPLINK 80%`.
- **Frame:** the green corner ticks.

## Screens
- **Title screen:** a quarter-block `HACKER-MAN` wordmark with a bloom glitch, the radar running behind it, the handle field, `PRESS SPACE TO JACK IN` and the leaderboard.
- **End screen:** `FLATLINED` in red, or `DISCONNECTED` when you quit mid-sector. It shows the sector reached, the score, `NEW BEST` and the leaderboard.
- **Saved:** story progress (per map), the handle, both leaderboards, seen cutscenes and the music toggle.

## Cutscenes
- Cutscenes are small 3D dioramas (an apartment, a rooftop, a server room, police HQ, a broadcast tower) rendered through the ASCII shader.
- The camera holds stop frames and pans or pushes slowly between them, with a glitch at each cut.
- Character models appear **only in cutscenes**, as sculpted low-poly figures:
  - the player: hooded, with a glowing visor and a cable over the shoulder
  - Detective Ren Okafor: long coat, badge glow
  - Deputy Mayor Ilse Varga: sharp suit, often seen on screens
  - ORACLE: a floating glyph face
  - police drones and CLEANERs as quadcopter/hexacopter models
- Dialogue types out in terminal style on sticker tags.
- Space advances a frame, and X or Tab skips the scene (Esc stays reserved for pause). A FILES menu on the title screen replays any scene already seen.
- A short beat (3–5 frames) plays after every map, and a full scene at the prologue, each act break and the finale.

## Sound (all synthesized with Web Audio)
- **Music:** fully procedural synthwave mixed with arcade sounds.
  - Saw-pad chords through a lowpass filter, an 8th-note bass pulse, an arpeggiated square lead, a gated noise snare with reverb, and chiptune blips.
  - It's in a minor key at about 100 BPM.
  - The music sits at about 40% of the effects' volume.
- **Adaptive layers:**
  - **Hidden:** pads and bass, plus a muffled lowpass filter.
  - **When spotted:** the filter opens and the arpeggio lead comes in.
  - **During LOCKDOWN:** the drums double up and a detuned alarm lead joins.
  - **During the EMP window:** everything is pitched down and slowed for its duration.
  - **On extract:** a short chiptune fanfare.
- **Effects:**
  - a radar ping on each sweep
  - a shard blip that rises in pitch with the GHOST streak
  - an alarm tone rising with TRACE
  - an EMP thump with a noise burst
  - a falling tone when caught
