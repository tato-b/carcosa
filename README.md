# Carcosa

A fork of [Visual Studio Code](https://github.com/microsoft/vscode) for macOS that behaves as the editor does on Linux, and looks like a GNOME application on Ubuntu.

It is a native application for Apple silicon. What is different is the design: the parts of VS Code that follow the habits of macOS follow the ones of Linux here.

The name is that of the city Carcosa in the stories of Ambrose Bierce and Robert W. Chambers.

Carcosa is not made, supported or endorsed by Microsoft. It is based on version 1.151.1 of VS Code.

## What is different from VS Code on macOS

- **Window:** minimize, maximize and close buttons on the right, the menu bar in the window with Alt mnemonics, maximizing instead of a full screen Space, a double click on the title bar that maximizes.
- **Keyboard:** the shortcuts of Linux with Ctrl and Alt, and their labels. Home, End and Ctrl with the arrow keys work in text as they do on Linux. Holding a key repeats it. Command works as Ctrl too.
- **Mouse:** selected text can be pasted with the middle button, and Ctrl+click is a click with Ctrl.
- **Behavior:** the application quits with its last window. Dialogs, including the ones for opening and saving files, are the ones of the editor.
- **Terminal:** Ctrl+Shift+C and Ctrl+Shift+V copy and paste, a right click opens the menu, and the palette is Adwaita Dark.
- **Look:** the color themes Yaru Dark and Yaru Light, the header bar, buttons, menus and tabs of GTK, and the Ubuntu fonts.
- **Extensions** come from [Open VSX](https://open-vsx.org).
- **Its own data:** settings and extensions are apart from the ones of VS Code, and both can run at the same time.

[carcosa/docs/INVENTORY.md](carcosa/docs/INVENTORY.md) lists every change, and what stays as on macOS and why.

### Settings of this fork

| Setting | Default | Meaning |
| --- | --- | --- |
| `workbench.gnomeStyle` | `true` | Shapes of GTK for the header bar, buttons, menus and tabs |
| `keyboard.commandKey` | `ctrl` | What Command is: `ctrl`, or `super` for the Super key |
| `keyboard.optionKey` | `both` | Which Option keys are Alt: `both`, `left`, `right` or `none`. The others write special characters |

All settings and themes of VS Code are still there. To get the file panels of macOS back, turn off `files.simpleDialog.enable`.

## Build

You need a Mac with Apple silicon and the Command Line Tools (`xcode-select --install`). Node and pnpm are downloaded into the repository.

```bash
git clone https://github.com/tato-b/carcosa.git
cd carcosa
. carcosa/env.sh
pnpm install
carcosa/build.sh --install
```

This puts `Carcosa.app` into `~/Applications`. The command line program is `Carcosa.app/Contents/Resources/app/bin/carcosa`. The command “Shell Command: Install 'carcosa' command in PATH” makes a link to it.

[carcosa/docs/DEVELOPMENT.md](carcosa/docs/DEVELOPMENT.md) is about working on the code and taking over a new version of VS Code.

## Limitations

- Some extensions are published for Microsoft's products only, and are not on Open VSX:

  | Missing | What there is instead |
  | --- | --- |
  | Pylance | [BasedPyright](https://open-vsx.org/extension/detachhead/basedpyright) |
  | Remote - SSH | [Open Remote - SSH](https://open-vsx.org/extension/jeanp413/open-remote-ssh) |
  | C/C++ | [clangd](https://open-vsx.org/extension/llvm-vs-code-extensions/vscode-clangd) |
  | Dev Containers, WSL, C#, C# Dev Kit, Live Share | |

  Whether these replacements do what you need is up to you to find out. They are not a part of this fork, and were not tested with it.
- The build is for Apple silicon, and there are no automatic updates.
- The application isn't notarized. A build of your own runs without that. A copy from another computer is stopped by Gatekeeper.
- macOS keeps some keys for itself. For Ctrl with the arrow keys, turn off the shortcuts of Mission Control in the system settings. If you have a program that swaps Ctrl and Command, exempt `io.github.tato-b.Carcosa`.
- The primary selection works inside of the application only, since macOS has none.
- Extensions see that they run on macOS. One that has its own check of the platform may show texts or keys for macOS.
- The menu bar at the top of the screen can't be removed. It has “New Window” and “Quit” only.

## License

The code is under the [MIT license](LICENSE.txt), as VS Code. The fonts in [resources/fonts](resources/fonts) are under the [Ubuntu Font Licence](resources/fonts/LICENCE.txt). The Yaru and Adwaita looks were made anew from their colors and measures, without files from these projects.

Ubuntu is a trademark of Canonical, GNOME one of the GNOME Foundation, and Visual Studio Code one of Microsoft. None of them has to do with this fork.
