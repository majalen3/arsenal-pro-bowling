#!/usr/bin/env bash
# Copy the no-build web app into native/ios/www for a Capacitor sync.
# Does not modify the web root. Native wrappers are not precached by sw.js.
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# native/ios/scripts -> repo root is ../../..
ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
DEST="$(cd "$SCRIPT_DIR/.." && pwd)/www"

if [ ! -f "$ROOT/index.html" ] || [ ! -f "$ROOT/sw.js" ]; then
  echo "sync-web.sh: expected the PinWraith web app at $ROOT" >&2
  exit 1
fi

tmp="$(mktemp -d)"
cleanup() { rm -rf "$tmp"; }
trap cleanup EXIT

for p in index.html privacy.html terms.html manifest.webmanifest sw.js icon.svg css js data icons; do
  if [ -e "$ROOT/$p" ]; then
    cp -a "$ROOT/$p" "$tmp/"
  else
    echo "sync-web.sh: missing $p at repo root" >&2
    exit 1
  fi
done

# Stub bridge is wrapper-only; it is not part of the web root and is not added to index.html.
if [ -f "$SCRIPT_DIR/../src/native-bridge.js" ]; then
  mkdir -p "$tmp/native-wrapper"
  cp -a "$SCRIPT_DIR/../src/native-bridge.js" "$tmp/native-wrapper/native-bridge.js"
fi

rm -rf "$DEST"
mkdir -p "$DEST"
cp -a "$tmp"/. "$DEST/"
echo "sync-web.sh: copied web app into $DEST"
