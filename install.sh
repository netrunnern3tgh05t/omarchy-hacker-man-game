#!/bin/bash
# Copy the game into Game Vibes (which ignores symlinked folders).
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
dest="$HOME/Games/vibes/hacker-man"
mkdir -p "$dest"
cp "$here/index.html" "$here/icon.svg" "$dest/"
[[ -f "$HOME/Games/vibes/three.min.js" ]] || cp "$OMARCHY_PATH/default/games/vibes/three.min.js" "$HOME/Games/vibes/"
echo "installed to $dest"
