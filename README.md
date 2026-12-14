# HACKER-MAN

A story-driven maze chase with stealth, rendered in block ASCII. You're a hacker who found the city's corruption ledger; now police drones hunt you across 20 maps while you recover the evidence to clear your name. Beat the story to unlock endless mode.

![Gameplay: drones sweep the district with red scan cones](docs/screenshots/gameplay.png)

| | |
| --- | --- |
| ![Cutscene: the alley](docs/screenshots/cutscene-alley.png) | ![Cutscene: under the bridge](docs/screenshots/cutscene-bridge.png) |

Built with three.js as a single `index.html`, for [Omarchy](https://omarchy.org)'s Game Vibes.

## Install (Omarchy)

```bash
omarchy games vibes install https://github.com/netrunnern3tgh05t/omarchy-hacker-man-game.git
```

It then shows up in Game Vibes (app launcher).

## Controls

| Key | Action |
| --- | --- |
| Arrows / WASD / HJKL | Run (turns are held until the next junction) |
| Space / Enter | Jack in · next cutscene frame |
| X / Tab | Skip a cutscene |
| Esc / P | Pause (Q from pause goes back to Game Vibes) |
| M / N | Sound / music on or off |
| ? | Help |

## Building

Source is in `src/`; `./build.sh` assembles `index.html`, and `./install.sh` copies it into `~/Games/vibes/hacker-man/`.
