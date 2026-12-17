# Appearance

This page covers how object0 looks: the System, Light and Dark modes, and the colour themes.

Both choices apply straight away and are remembered on this computer. They are applied before the window first draws, so object0 opens in your chosen look without a flash of the default.

## System, Light and Dark

The mode decides whether object0 is light or dark:

- **System** follows your computer's light or dark setting, and switches as soon as that setting changes.
- **Light** and **Dark** stay as they are, whatever the computer does.

A new installation starts on **System**.

If you used object0 1.x, your choice carries over when you update. If you never changed the theme in 1.x, object0 normally stays dark, as it was; pick **System** to follow your computer instead.

Change the mode in any of these places:

- the three buttons in the top bar (System, Light, Dark, shown as icons);
- **Theme** in the **Appearance** section of [Settings](settings.md);
- `Ctrl+\`, which steps through System, Light and Dark in turn;
- the [command palette](keyboard-shortcuts.md#the-command-palette): **Theme: Follow OS System**, **Theme: Light Mode**, **Theme: Dark Mode**, or **Cycle Theme Mode**.

On macOS, where object0 keeps the system's window frame, the frame matches object0's light or dark look.

On Linux, **System** may show light on a dark desktop until your desktop's light or dark setting next changes. If it does, choose **Dark**.

## Colour themes

A colour theme sets the palette. **Valeon**, object0's own palette, is the default. The others are adaptations of popular editor themes:

| Theme | Light | Dark |
|---|---|---|
| Valeon | yes | yes |
| Dracula | yes | yes |
| Nord | no | yes |
| Gruvbox | yes | yes |
| One Dark Pro | no | yes |
| GitHub | yes | yes |
| Solarized | yes | yes |
| Ayu | yes | yes |
| Catppuccin | yes | yes |
| Everforest | yes | yes |

Choose one with **Colour Theme** in the **Appearance** section of [Settings](settings.md), or with **Colour theme: …** in the command palette.

A theme with both variants follows the mode.

## Themes with one variant

Nord and One Dark Pro have only a dark variant, so they are always dark.

While one of them is chosen, the mode can't be changed:

- the mode buttons in Settings are greyed out, with a note such as "Nord has only a dark variant";
- the top bar's mode buttons are greyed out too, and show the same note when you point at them;
- the palette's mode commands are greyed out with the note, and `Ctrl+\` does nothing.

Your mode is kept, and applies again when you choose a theme with both variants. The greyed-out buttons still highlight it, so **Light** can look selected while object0 is dark.
