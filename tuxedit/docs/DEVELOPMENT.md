# Development

## Where things are

| Path | What it is |
| --- | --- |
| `src/vs/base/common/platform.ts` | Says “Linux” for design decisions, and has the real system in `isMacintoshHost` and others |
| `src/vs/platform/windows/electron-main/linuxlike.ts` and `tuxedit/native/linuxlike.mm` | The native module: keys, mouse, window shape, maximizing |
| `src/vs/workbench/contrib/gnomeStyle/` | The shapes of GTK |
| `extensions/theme-yaru` | The color themes |
| `resources/fonts` | The Ubuntu fonts |
| `product.json` | Names, folders, and the extension gallery with the public key of its signatures |
| `tuxedit/` | Tools, documentation, the icon and the test driver |

[INVENTORY.md](INVENTORY.md) has the reasons. Changes to the files of upstream should stay small, so that merging stays easy.

## Set up

```bash
. tuxedit/env.sh      # Node and pnpm from .toolchain, for this shell only
pnpm install
tuxedit/native/build.sh
pnpm run build-fast   # add --client-only when only src has changed
scripts/code.sh
```

To resume after a while, do the first line, and look at `git status` and `git log 1.151.1..`. Notes about one computer go into `NOTES.local.md`, which isn't in the repository.

## Test

```bash
pnpm run typecheck-client
pnpm run oxlint <files>
scripts/test.sh --run src/vs/…/some.test.ts
node tuxedit/check-platform.mjs
```

`tuxedit/test/driver.mjs` starts the application with a folder of its own for the data, sends real key and mouse events to it, and takes pictures. It has its own clipboard, and doesn't take the focus. `TUXEDIT_TEST_APP` is the path of a packaged application to test instead of the development build.

All unit tests take about 15 minutes. These fail in unmodified 1.151.1 on macOS too, some of them only at times:

- `ChatStatusDashboard`: “Enterprise Managed — PRU with credits used (compact)” (depends on the date and time zone)
- `Request Service - Electron redirects`: “aborts the Chromium request when cancelled while reading the body” (time limit)
- `MultiEditorTabsControl`: “fit-sized connected row markers stay consistent at wrapping boundaries” (time limit)

Many tests of upstream choose what they expect by platform. A test about files, shells or processes has to import `isMacintoshHost as isMacintosh`, as the code it tests does. A new version may bring more of them. The tests for a native title bar and for its menus are skipped on macOS, since this fork doesn't have one there.

## Package

`tuxedit/build.sh` makes `.build/Tuxedit-darwin-arm64/Tuxedit.app`, and `--install` puts it into `~/Applications`. The signature is ad hoc, so macOS asks for permissions again after each build. To avoid that, write the name of a certificate from your keychain into `tuxedit/local.env`, as `TUXEDIT_SIGN_IDENTITY="…"`.

## Take over a new version of VS Code

```bash
git fetch upstream tag 1.152.0 --no-tags
git merge 1.152.0
```

1. Merge a release tag, not `main`. Take upstream's side in `pnpm-lock.yaml` and `cglicenses.json`. In `product.json` and `README.md` keep this fork's side, but look for new keys in `product.json`.
2. Run `. tuxedit/env.sh` again, since the version of Node may be new, and then `pnpm install`.
3. Run `node tuxedit/check-platform.mjs`. It lists the new lines that ask for the platform. For each one, decide whether it is about design, and then leave it alone, or about the system, and then import `isMacintoshHost as isMacintosh`. When all are reviewed, run it with `--accept`, and commit the new `platform-baseline.json`.
4. If `src/vs/workbench/contrib/webview/browser/pre/index.html` changed, the hash of its script in the content security policy has to be computed again. The console of a webview shows the right one.
5. Run the type check and the unit tests, and compare the failures with the list above.
6. Build, and go through the window buttons, menus, a dialog, the terminal, a Markdown preview and the installation of an extension.

The actions of upstream are turned off in this fork, so `.github/workflows` has no effect. GitHub refuses a push that changes these files when the token has no `workflow` scope. To push with such a token, make them the same as on the `main` branch of the fork: `git checkout origin/main -- .github/workflows`.

## Extension signatures

Open VSX signs each package with an Ed25519 key. Upstream checks signatures with a program that only knows Microsoft's gallery, so this fork checks them in `extensionSignatureVerificationService.ts` with the key in `product.json` (`signaturePublicKey`). When Open VSX gets a new key, installing fails with `SignatureIsInvalid`. The address of the current key is in `files.publicKey` of `https://open-vsx.org/api/<publisher>/<name>`. Compare it with a second source before changing it.
