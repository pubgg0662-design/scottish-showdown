#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
OUT="$ROOT/crazygames-build"

rm -rf "$OUT"
mkdir -p "$OUT"

# Core web files
cp "$ROOT/index.html" "$OUT/index.html"
cp "$ROOT/styles.css" "$OUT/styles.css"
cp "$ROOT/cg-sdk.js" "$OUT/cg-sdk.js"

# Source modules
mkdir -p "$OUT/src"
cp "$ROOT"/src/*.js "$OUT/src/"
mkdir -p "$OUT/src/net"
cp "$ROOT"/src/net/*.js "$OUT/src/net/"

# Assets (runtime)
if [ -d "$ROOT/assets" ]; then
  cp -r "$ROOT/assets" "$OUT/assets"
fi

# Minimal Three.js (offline, like Android bundle)
if [ -d "$ROOT/node_modules/three" ]; then
  mkdir -p "$OUT/node_modules/three/build"
  cp "$ROOT/node_modules/three/LICENSE" "$OUT/node_modules/three/LICENSE" 2>/dev/null || true
  cp "$ROOT/node_modules/three/build/three.module.js" "$OUT/node_modules/three/build/three.module.js"
  # Copy the full jsm tree so optional addons (postprocessing, loaders, utils) resolve.
  mkdir -p "$OUT/node_modules/three/examples"
  cp -r "$ROOT/node_modules/three/examples/jsm" "$OUT/node_modules/three/examples/jsm"
fi

# PeerJS (for online play)
if [ -d "$ROOT/node_modules/peerjs" ]; then
  mkdir -p "$OUT/node_modules/peerjs/dist"
  cp "$ROOT/node_modules/peerjs/LICENSE" "$OUT/node_modules/peerjs/LICENSE" 2>/dev/null || true
  cp "$ROOT/node_modules/peerjs/dist/peerjs.min.js" "$OUT/node_modules/peerjs/dist/peerjs.min.js" 2>/dev/null || true
fi

echo "Built $OUT"
find "$OUT" -type f | wc -l
du -sh "$OUT"
