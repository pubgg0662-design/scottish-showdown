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

# Three.js (offline) under vendor/three/ (no node_modules reference)
if [ -d "$ROOT/node_modules/three" ]; then
  mkdir -p "$OUT/vendor/three/build"
  cp "$ROOT/node_modules/three/LICENSE" "$OUT/vendor/three/LICENSE" 2>/dev/null || true
  cp "$ROOT/node_modules/three/build/three.module.js" "$OUT/vendor/three/build/three.module.js"
  # Copy the full jsm tree so optional addons (postprocessing, loaders, utils) resolve.
  mkdir -p "$OUT/vendor/three/examples"
  cp -r "$ROOT/node_modules/three/examples/jsm" "$OUT/vendor/three/examples/jsm"
fi

# PeerJS (for online play) under vendor/peerjs/
if [ -d "$ROOT/node_modules/peerjs" ]; then
  mkdir -p "$OUT/vendor/peerjs/dist"
  cp "$ROOT/node_modules/peerjs/LICENSE" "$OUT/vendor/peerjs/LICENSE" 2>/dev/null || true
  cp "$ROOT/node_modules/peerjs/dist/peerjs.min.js" "$OUT/vendor/peerjs/dist/peerjs.min.js" 2>/dev/null || true
fi

# Rewrite CrazyGames index.html: load Three.js/PeerJS from ./vendor/... with no HEAD probe.
python3 - "$OUT/index.html" <<'PY'
import sys
path = sys.argv[1]
s = open(path).read()
old = """    const local = './node_modules/three/';
    const hasLocal = await fetch(local + 'build/three.module.js', {method:'HEAD'})
      .then(r => r.ok && r.headers.get('content-type')?.includes('javascript')).catch(() => false);
    const base = hasLocal ? local : 'https://cdn.jsdelivr.net/npm/three@0.161.0/';
    // Start loading while the room dialog is open. Solo play needs no PeerJS.
    document.getElementById('friend-button').addEventListener('click', () => {
      if (window.Peer || document.getElementById('peer-sdk')) return;
      const sdk = document.createElement('script');
      sdk.id = 'peer-sdk';
      sdk.src = hasLocal ? './node_modules/peerjs/dist/peerjs.min.js' : 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
      sdk.onerror = () => sdk.remove();
      document.head.appendChild(sdk);
    });"""
new = """    const base = './vendor/three/';
    // Start loading while the room dialog is open. Solo play needs no PeerJS.
    document.getElementById('friend-button').addEventListener('click', () => {
      if (window.Peer || document.getElementById('peer-sdk')) return;
      const sdk = document.createElement('script');
      sdk.id = 'peer-sdk';
      sdk.src = './vendor/peerjs/dist/peerjs.min.js';
      sdk.onerror = () => sdk.remove();
      document.head.appendChild(sdk);
    });"""
if old not in s:
    raise SystemExit('Expected index.html block not found')
s = s.replace(old, new)
open(path, 'w').write(s)
PY

# Rewrite src/main.js peer path for the CrazyGames bundle (vendor instead of node_modules).
if [ -f "$OUT/src/main.js" ]; then
  sed -i "s#./node_modules/peerjs/dist/peerjs.min.js#./vendor/peerjs/dist/peerjs.min.js#g" "$OUT/src/main.js"
fi

echo "Built $OUT"
find "$OUT" -type f | wc -l
du -sh "$OUT"