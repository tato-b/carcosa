#!/usr/bin/env bash
# Makes Carcosa.app.
#   build.sh [--quick] [--finish] [--install]
#     --quick    don't minify, which is faster to build
#     --finish   take what is built already, and do the last steps only
#     --install  put the application into ~/Applications (CARCOSA_INSTALL_DIR), where it replaces an older one
# CARCOSA_SIGN_IDENTITY has the name of a certificate to sign with. It can be in carcosa/local.env, which is not
# in the repository. Without one the signature is ad hoc: macOS then asks for permissions again after each build.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(dirname "$here")"
cd "$root"
[ -f "$here/local.env" ] && . "$here/local.env"
. "$here/env.sh"

min=-min finish= install=
for argument in "$@"; do
	case "$argument" in
		--quick) min= ;;
		--finish) finish=1 ;;
		--install) install=1 ;;
		*) sed -n '2,9p' "$0"; exit 1 ;;
	esac
done

arch=arm64
name="$(node -p 'require("./product.json").nameLong')"
built="$root/.build/$name-darwin-$arch"
app="$built/$name.app"

if [ -z "$finish" ]; then
	"$here/native/build.sh"
	node "$here/check-platform.mjs"
	pnpm run gulp "vscode-darwin-$arch$min"
fi

node "$here/finish.mjs" "$app"

identity="${CARCOSA_SIGN_IDENTITY:--}"
sign() { codesign --force --sign "$identity" --options runtime --timestamp=none "$@"; }
# From the inside to the outside: what is not a bundle, the frameworks and helpers, and the application
find "$app/Contents" -type f ! -path '*/Contents/MacOS/*' \( -name '*.node' -o -name '*.dylib' -o -perm +111 \) -print0 | while IFS= read -r -d '' file; do
	case "$(file -b "$file")" in Mach-O*) sign --entitlements "$here/entitlements.plist" "$file" ;; esac
done
for bundle in "$app/Contents/Frameworks/"*.framework; do sign "$bundle"; done
for bundle in "$app/Contents/Frameworks/"*.app; do sign --entitlements "$here/entitlements.plist" "$bundle"; done
sign --entitlements "$here/entitlements.plist" "$app"
codesign --verify --deep --strict "$app"
echo "Built $app"

if [ -n "$install" ]; then
	target="${CARCOSA_INSTALL_DIR:-$HOME/Applications}"
	if pgrep -f "^$target/$name.app/" >/dev/null; then
		echo "$name is running. Quit it, and run this again with --finish --install." >&2
		exit 1
	fi
	mkdir -p "$target"
	rm -rf "$target/$name.app.new"
	ditto "$app" "$target/$name.app.new"
	rm -rf "$target/$name.app"
	mv "$target/$name.app.new" "$target/$name.app"
	# The build dates every version 1980, and macOS would go on showing the icon of the one before
	touch "$target/$name.app"
	/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$target/$name.app"
	echo "Installed $target/$name.app"
fi
