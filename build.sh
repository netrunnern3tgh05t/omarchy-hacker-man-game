#!/bin/bash
# Assemble index.html from the template frame and the game source.
set -euo pipefail
cd "$(dirname "$0")"
cat src/head.html src/frame1.js src/game.js src/frame2.js > index.html
echo "built index.html ($(wc -l < index.html) lines)"
