#!/usr/bin/env bash
# Compiles a native module. Node-API is stable, so it doesn't depend on the version of Electron.
#   build.sh [output file] [source file]
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
out="${1:-$root/.build/tuxedit/linuxlike.node}"
source="${2:-$here/linuxlike.mm}"
include="$root/.toolchain/node/include/node"
mkdir -p "$(dirname "$out")"
if [ "$out" -nt "$source" ] && [ "$out" -nt "$0" ]; then exit 0; fi
xcrun clang++ -std=c++20 -fobjc-arc -O2 -Wall -Wno-unused-function -arch "${TUXEDIT_ARCH:-arm64}" -mmacosx-version-min=12.0 \
	-bundle -undefined dynamic_lookup -I"$include" -framework AppKit -framework QuartzCore \
	-o "$out.tmp" "$source"
codesign --force --sign - "$out.tmp"
mv "$out.tmp" "$out"
echo "Built $out"
