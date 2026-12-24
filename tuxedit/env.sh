# Source this file to use the toolchain of this repository: the Node version in
# .nvmrc and the pnpm version in package.json. Everything is kept in .toolchain,
# which is not in git. Nothing outside of the repository is changed.

TUXEDIT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")/.." && pwd)"
TUXEDIT_TOOLCHAIN="$TUXEDIT_ROOT/.toolchain"
TUXEDIT_NODE_VERSION="$(cat "$TUXEDIT_ROOT/.nvmrc")"

if [ "$("$TUXEDIT_TOOLCHAIN/node/bin/node" -v 2>/dev/null)" != "v$TUXEDIT_NODE_VERSION" ]; then
	echo "Downloading Node $TUXEDIT_NODE_VERSION"
	(
		set -e
		mkdir -p "$TUXEDIT_TOOLCHAIN/download"
		cd "$TUXEDIT_TOOLCHAIN/download"
		name="node-v$TUXEDIT_NODE_VERSION-darwin-$(uname -m | sed 's/x86_64/x64/')"
		curl -fsSLO "https://nodejs.org/dist/v$TUXEDIT_NODE_VERSION/$name.tar.xz"
		curl -fsSL "https://nodejs.org/dist/v$TUXEDIT_NODE_VERSION/SHASUMS256.txt" | grep " $name.tar.xz\$" | shasum -a 256 -c -
		rm -rf "$name" ../node
		tar -xJf "$name.tar.xz"
		mv "$name" ../node
	) || { echo "Could not get Node" >&2; return 1 2>/dev/null || exit 1; }
fi

export PATH="$TUXEDIT_TOOLCHAIN/node/bin:$TUXEDIT_TOOLCHAIN/bin:$PATH"
export COREPACK_HOME="$TUXEDIT_TOOLCHAIN/corepack"
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
export npm_config_store_dir="$TUXEDIT_TOOLCHAIN/pnpm-store"
export npm_config_devdir="$TUXEDIT_TOOLCHAIN/node-gyp"
# node-gyp doesn't work with every new Python. The one of the command line tools is fine.
export npm_config_python="/usr/bin/python3"
export PYTHON="/usr/bin/python3"

if [ ! -x "$TUXEDIT_TOOLCHAIN/bin/pnpm" ]; then
	mkdir -p "$TUXEDIT_TOOLCHAIN/bin"
	corepack enable --install-directory "$TUXEDIT_TOOLCHAIN/bin" pnpm
fi
