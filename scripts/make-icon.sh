#!/bin/bash
# Build build/icon.icns and build/icon.png from build/icon.svg using macOS
# built-in tools only (Quick Look renders the SVG, sips resizes, iconutil packs).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

SVG="build/icon.svg"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

if [[ ! -f "$SVG" ]]; then
  echo "Missing $SVG" >&2
  exit 1
fi

qlmanage -t -s 1024 -o "$TMP" "$SVG" >/dev/null 2>&1
MASTER="$TMP/icon.svg.png"

if [[ ! -f "$MASTER" ]]; then
  echo "Quick Look could not render $SVG" >&2
  exit 1
fi

ICONSET="$TMP/icon.iconset"
mkdir -p "$ICONSET"

for size in 16 32 64 128 256 512 1024; do
  sips -z "$size" "$size" "$MASTER" --out "$TMP/icon_${size}.png" >/dev/null
done

cp "$TMP/icon_16.png"    "$ICONSET/icon_16x16.png"
cp "$TMP/icon_32.png"    "$ICONSET/icon_16x16@2x.png"
cp "$TMP/icon_32.png"    "$ICONSET/icon_32x32.png"
cp "$TMP/icon_64.png"    "$ICONSET/icon_32x32@2x.png"
cp "$TMP/icon_128.png"   "$ICONSET/icon_128x128.png"
cp "$TMP/icon_256.png"   "$ICONSET/icon_128x128@2x.png"
cp "$TMP/icon_256.png"   "$ICONSET/icon_256x256.png"
cp "$TMP/icon_512.png"   "$ICONSET/icon_256x256@2x.png"
cp "$TMP/icon_512.png"   "$ICONSET/icon_512x512.png"
cp "$TMP/icon_1024.png"  "$ICONSET/icon_512x512@2x.png"

iconutil -c icns "$ICONSET" -o build/icon.icns
cp "$MASTER" build/icon.png

echo "Wrote build/icon.icns and build/icon.png"
