# What was specific to macOS, and what happened to it

VS Code decides hundreds of things by asking for the platform. Carcosa sorts them into two kinds:

- **Design decisions** follow Linux: keys, menus, window controls, defaults, wording, dialogs.
- **Technical matters** follow the system that is really there: file systems, processes, shells, signing, what Electron can do.

## How it works

`src/vs/base/common/platform.ts` answers for the first kind. In the application on macOS, `isMacintosh` is false, `isLinux` is true, and `platform` and `OS` say Linux. So every design decision that VS Code makes for Linux is taken without touching the code that makes it, including the ones that a new version adds.

Code of the second kind asks for `isMacintoshHost`, `isLinuxHost`, `hostPlatform` or `hostOS`. In most files only the import is different (`import { isMacintoshHost as isMacintosh } …`), so that merges stay easy.

`carcosa/check-platform.mjs` finds the lines that ask for the platform and compares them with the ones that were reviewed (`carcosa/platform-baseline.json`). It runs in each build. After a merge it lists what is new.

A web server build (`server-web`) still takes the platform from the browser, as upstream. Web workers inside the application do so too, and see macOS. They have no user interface.

## Changed to the Linux behavior

### Window

| On macOS | In Carcosa | Where |
| --- | --- | --- |
| Traffic lights on the left | Round minimize, maximize and close buttons on the right | `platform/window/common/window.ts`, `windowImpl.ts`, `gnomeStyle.css` |
| Menu bar of the system | Menu bar in the window with Alt mnemonics | follows from `isLinux` |
| System menu bar has all commands | Has “New Window” and “Quit” only, since macOS insists on a menu bar | `platform/menubar/electron-main/menubar.ts` |
| Full screen in a Space of its own | Full screen (F11) on the same desktop, without animation | `windowImpl.ts` (simple full screen) |
| Zoom | Maximize, up to the panel and the Dock. A gap that the window manager Rectangle is set to leave free stays free | `carcosa/native/linuxlike.mm` |
| Double click on the title bar does what the system settings say | Maximizes | `linuxlike.ts` |
| Corners of macOS on all sides | 12px at the top, square at the bottom, square when maximized or tiled, with the shadow of GTK | `linuxlike.mm` |
| Application stays without windows | Quits with the last window | follows from `isLinux` |
| Windows come back by the system's restore function | Only `window.restoreWindows` decides | `linuxlike.ts` |
| Native window tabs, `window.nativeTabs` | Not there, since the title bar is always the own one | `window.ts` |

### Keyboard and mouse

| On macOS | In Carcosa | Where |
| --- | --- | --- |
| Command is the main modifier | Ctrl, with the key bindings and labels of Linux. Extensions get their Linux key bindings | follows from `isLinux`, `menusExtensionPoint.ts` |
| Command | Works as Ctrl too, for people who have it in their fingers. `keyboard.commandKey: "super"` makes it the Super key | `linuxlike.mm` |
| Option writes special characters | Is Alt. `keyboard.optionKey` gives one or both back for writing | `linuxlike.mm` |
| Home and End scroll, Ctrl+arrows switch Spaces | Move in the line and by words. macOS keeps Ctrl+arrows for itself when Mission Control has these shortcuts | `linuxlike.mm` |
| Holding a key shows accents | Repeats the key | `linuxlike.ts` |
| Automatic quotes, dashes, capitals, corrections | Off | `linuxlike.ts` |
| Ctrl+click opens the context menu | Is a click with Ctrl | `linuxlike.mm`, `base/browser/linuxDom.ts`, `webview/browser/pre/index.html` |
| No primary selection, a find clipboard shared with other applications | Selected text can be pasted with the middle button inside the application. The clipboard is not touched. The find clipboard is not used | `primarySelection.ts`, `nativeHostMainService.ts` |
| Scroll bars disappear | Are there always | `linuxlike.ts` |
| Swiping with two fingers goes back | Scrolls | `linuxlike.ts` |

### Dialogs, wording, defaults

| On macOS | In Carcosa | Where |
| --- | --- | --- |
| Alert sheets | Dialogs in the window (`window.dialogStyle: "custom"`) | `desktop.contribution.ts` |
| Open and save panels of macOS | The file dialog of the editor (`files.simpleDialog.enable: true`). Turn the setting off for the panels of macOS | `files.contribution.ts` |
| “Reveal in Finder”, “Code > Settings” and so on | The Linux texts | follows from `isLinux` |
| Menlo 12 | Ubuntu Sans Mono 14 in the editor, Ubuntu Mono 14 in the terminal, Ubuntu Sans in the user interface | `fontInfo.ts`, `style.css`, `terminalConfiguration.ts` |
| Bold text rendering | `workbench.fontAliasing: "antialiased"`, close to the text on Linux | `workbench.contribution.ts` |
| Context menus of macOS | Context menus of the editor | follows from the title bar |
| Line height 1 in the terminal | Stays 1, though VS Code has 1.1 on Linux, since GNOME Terminal has 1 | `terminal.ts` |
| Terminal: Command keys, Option as character key, selection by Option, words on right click | As on Linux: Ctrl+Shift+C and Ctrl+Shift+V, Alt sends Escape, a right click opens the menu | follows from `isLinux`, `navigator.platform` |

### Look

The setting `workbench.gnomeStyle` turns the shapes of GTK on (default) or off. Colors are in the color themes Yaru Dark (default) and Yaru Light, which the extension `theme-yaru` has. All other themes still work.

| Changed default | Value | Reason |
| --- | --- | --- |
| `workbench.colorTheme` and its dark and light variants | Yaru Dark, Yaru Light | Colors of the Yaru theme, with the terminal palette of Adwaita Dark |
| `workbench.experimental.modernUIEditorTabStyle` | `pill` | The nearest to the tabs of libadwaita |
| Density and `workbench.modernUIFrostedGlass` | `compact`, `false` | GTK has neither gaps between panels nor glass |
| `terminal.integrated.drawBoldTextInBrightColors` | `false` | So in GNOME Terminal |
| `terminal.integrated.minimumContrastRatio` | `1` | GNOME Terminal shows the palette as it is |

## Kept as on macOS, with the reason

| What | Reason |
| --- | --- |
| Case-insensitive paths (`glob.ts`, `resources.ts`, `extpath`, search, file service, extension management) | The file system is |
| File watching through FSEvents, Unicode normalization of file names (`pfs.ts`, `parcelWatcher.ts`) | It is what the system has |
| `process.platform` in extensions, and the platform of extensions that get installed (`darwin-arm64`) | Extensions start programs and load native modules |
| Settings that end in `.osx` for the terminal, tasks and launch configurations | Programs and paths in them are for macOS. Settings that are in use already continue to work |
| Login shell for new terminals, the way the environment is read | Else `PATH` is wrong on macOS |
| Sandboxes, ports, proxies, keychain, IPC path lengths, telemetry about the system, process lists | System interfaces |
| Keyboard layout names and mappings from macOS | The layout is the one of the system |
| Opening files and links from the Finder, the Dock menu, the badge of the Dock icon | Other parts of the system ask for them, and there is no Linux counterpart that would work there |
| “Install 'carcosa' command in PATH” | There is no package manager that would do it |
| How to get Git when it is missing | The text for macOS is the one that helps |
| Trash | Files go to the Trash of macOS. The wording is the same as on Linux |
| macOS' own shortcuts, such as Command+Tab, and its menu bar at the top | An application can't change them |
| Text input, dictation, spell checking of the system, accessibility | Would be lost otherwise |

## Changed because this is a fork

| What | Where |
| --- | --- |
| Name, icon, bundle ID, folders, URL protocol | `product.json`, `resources/darwin` |
| Extensions come from Open VSX. Its Ed25519 signatures are checked with a public key that comes with the application | `product.json`, `extensionSignatureVerificationService.ts` |

## Not done

- The built-in icons for document types are the ones of upstream.
