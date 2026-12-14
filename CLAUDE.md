# HACKER-MAN

A browser maze-chase game with stealth (three.js, a single HTML file, played from Omarchy Game Vibes), inspired by the "drones" scene of the Netrunner screensaver. The design is in `DESIGN.md`.

## Agent skills

### Issue tracker

Issues live in GitHub Issues (`netrunnern3tgh05t/omarchy-hacker-man-game`), through the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` and `docs/adr/` at the repo root, created lazily. See `docs/agents/domain.md`.

## Build and play

- Source lives in `src/`: `head.html` (page and settings), `frame1.js` and `frame2.js` (the omarchy-make-game template frame; keep them), and `game.js` (the game).
- `./build.sh` assembles `index.html`. `./install.sh` copies it with `icon.svg` to `~/Games/vibes/hacker-man/`; Game Vibes ignores symlinked folders.
- Debugging: `index.html#seed=1&map=N` jumps straight to story map N (nothing is saved under `#seed`). `window.HM` exposes the game state for playwright-cli.
