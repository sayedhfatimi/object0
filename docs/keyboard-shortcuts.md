# Keyboard shortcuts

This page lists every keyboard shortcut and what the command palette can do. The keyboard button in the top bar shows the main shortcuts inside the app.

On macOS, `Cmd` works wherever this page says `Ctrl`.

## App-wide

These work on the main screen, even while you are typing in a text field. `Ctrl+\` also changes the mode on the screens before it, such as setup and unlock.

| Shortcut | Action |
|---|---|
| `Ctrl+K` | Open or close the command palette |
| `Ctrl+B` | Collapse or expand the sidebar |
| `Ctrl+J` | Open or close the jobs panel |
| `Ctrl+\` | Step through the System, Light and Dark modes (does nothing with Nord or One Dark Pro: see [Appearance](appearance.md#themes-with-one-variant)) |
| `Ctrl+,` | Open or close settings |
| `Ctrl+F` | Search the items listed in the current folder (with a bucket open) |

## In the file list

These work in the table view once a row has focus (select a row, or move into the list with the arrow keys). The grid view has none of these shortcuts: `Tab` moves between tiles, and `Space` or `Enter` selects or deselects the focused one.

| Shortcut | Action |
|---|---|
| `↑` / `↓` | Move between rows |
| `Home` / `End` | Jump to the first or last row |
| `Space` | Select or deselect the focused row |
| `Enter` | Open the focused folder |
| `F2` | Rename the focused file |
| `Ctrl+A` | Select every item on the page, including items hidden by a filter |
| `Esc` | Clear the selection; press again to leave the list |
| `Backspace` | Go back to the folder you came from |
| `Shift+F10` or the `Menu` key | Open the focused row's menu |

## The command palette

`Ctrl+K` opens a searchable list of commands; type to filter, then press `Enter`. It offers:

- **View:** toggle the sidebar, show or hide the jobs panel and share history, switch between table and grid.
- **App:** open or close settings, lock the vault.
- **Sync:** open the live folder sync panel, choose the sync type for the **Sync** button.
- **Theme:** **Cycle Theme Mode** (the same as `Ctrl+\`), **Theme: Follow OS System**, **Theme: Light Mode**, **Theme: Dark Mode**, and **Colour theme: …** for each colour theme. The current colour theme is marked **Current**, and so is the current mode unless Nord or One Dark Pro is chosen. See [Appearance](appearance.md).
- **Objects**, with a bucket open: search, refresh, upload files or a folder, create a folder, open sync; with a selection, download, transfer or delete it; with a single file selected, share it.

**Delete Selected** asks you to confirm and gives the same 5-second undo as the toolbar's **Delete** (see [Browsing and transfers](browsing-and-transfers.md#deleting)).
