#!/bin/bash
# Makes the icon of the application out of tuxedit.svg. The result is in the repository.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/code.iconset"
for size in 16 32 128 256 512; do
	sips -s format png -z $size $size "$here/tuxedit.svg" --out "$work/code.iconset/icon_${size}x${size}.png" >/dev/null
	sips -s format png -z $((size * 2)) $((size * 2)) "$here/tuxedit.svg" --out "$work/code.iconset/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$work/code.iconset" -o "$here/../../resources/darwin/code.icns"
