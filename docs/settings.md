# Settings

This page lists every setting, its default and what it changes. Open settings with the settings button in the top bar or `Ctrl+,`; changes apply straight away.

| Section | Setting | Choices | Default | More |
|---|---|---|---|---|
| Appearance | Theme | System, Light, Dark | System; Dark after an update from 1.x if you never changed it | [Appearance](appearance.md#system-light-and-dark) |
| Appearance | Colour Theme | Valeon, Dracula, Nord, Gruvbox, One Dark Pro, GitHub, Solarized, Ayu, Catppuccin, Everforest | Valeon | [Appearance](appearance.md#colour-themes) |
| Appearance | Default View | Table, Grid | Table | [Browsing and transfers](browsing-and-transfers.md#folders-and-the-file-list) |
| Browsing | Page Size | 25, 50, 100, 250 | 100 | [Browsing and transfers](browsing-and-transfers.md#folders-and-the-file-list) |
| Notifications | Desktop Notifications | on, off | on | [Jobs](jobs.md#notifications) |
| Privacy | Persist Share History | on, off | off | [Sharing](sharing.md#share-history) |
| Transfers | Concurrent Jobs | 1, 2, 3, 5, 8, 10 | 3 | [Jobs](jobs.md#how-many-run-at-once) |
| Vault | Stored Passphrase | status, and **Forget Stored Passphrase** | — | [Security model](security.md#the-os-keychain) |

**Default View** is the same choice as the table and grid buttons in the toolbar: switching there changes it here too.

With **Nord** or **One Dark Pro**, which have only a dark variant, the **Theme** buttons are greyed out with a note saying so, and object0 stays dark: see [Appearance](appearance.md#themes-with-one-variant).

**Persist Share History** off clears the history at once, and at every launch while it stays off. **Desktop Notifications** also need your system's permission, which object0 asks for the first time.

**Stored Passphrase** shows whether a passphrase is saved in the OS keychain, or that the keychain isn't available. **Forget Stored Passphrase** removes it, so the next launch asks for the passphrase.

## Remembered without a setting

object0 also remembers, without a setting for them: whether the sidebar is collapsed, the sync type chosen for the **Sync** button, your open tabs and the folder each one is in, and the live sync panel's layout.

## Where settings live

Settings are kept in the app's own web storage on this computer, separate from the vault, and aren't encrypted; none of them is secret. Live folder sync rules, favourites and job history are files in object0's configuration folder: see [Security model](security.md#the-vault).

There is no "change passphrase" setting: see [Security model](security.md#the-recovery-key).
