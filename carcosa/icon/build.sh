#!/bin/bash
# Makes the icon of the application out of carcosa.svg, and carcosa-16.svg for the smallest size. The result is in the repository.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/code.iconset"
for size in 16 32 128 256 512; do
	drawing="$here/carcosa.svg"
	[ $size = 16 ] && drawing="$here/carcosa-16.svg"
	sips -s format png -z $size $size "$drawing" --out "$work/code.iconset/icon_${size}x${size}.png" >/dev/null
	sips -s format png -z $((size * 2)) $((size * 2)) "$here/carcosa.svg" --out "$work/code.iconset/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$work/code.iconset" -o "$here/../../resources/darwin/code.icns"
