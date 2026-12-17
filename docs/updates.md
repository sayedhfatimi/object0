# Updates

This page explains how object0 finds and installs new versions, and why some copies only tell you about a new version instead of installing it.

## How object0 checks

Five seconds after launch, and every 30 minutes after that, object0 reads the latest release's update manifest from the project's [GitHub releases](https://github.com/sayedhfatimi/object0/releases). There is no update server, and nothing is sent about you or your computer beyond the request itself.

What happens next depends on how this copy was installed.

| How it was installed | What object0 does |
|---|---|
| macOS `.dmg` | Updates itself. |
| Windows installer (`.exe` or `.msi`) | Updates itself. |
| Linux AppImage | Updates itself. |
| Linux `.deb` or `.rpm`, including `object0-bin` from the AUR | Tells you a new version exists; your package manager installs it. |
| Linux or Windows standalone binary, or a build from source | Never checks. |

## Copies that update themselves

When a new version is out, object0 downloads it in the background and checks its signature against the signing key built into the app. A download that doesn't match the key isn't installed.

Once it is ready, the status bar shows **Update to v*X.Y.Z***. Select it to install. On Windows, the installer takes over and closes object0. On macOS and Linux, the new version replaces the app; quit and reopen object0 to start it.

Nothing is installed until you select it.

## Package-manager installs

A copy installed from a `.deb` or `.rpm` belongs to your package manager, which would otherwise overwrite or fight a self-installed update. So these copies only check: when a new version is out, the status bar shows a notice that it is available and that this copy should be updated through the package manager. There is no install button, and object0 doesn't download the update.

Update the usual way for your system, for example:

- **Arch Linux (AUR):** `yay -Syu` or `paru -Syu`, which update `object0-bin` once the AUR package has the new version.
- **Debian or Ubuntu:** download the new `.deb` from the [Releases page](https://github.com/sayedhfatimi/object0/releases) and install it over the old one with `sudo apt install ./<file>.deb`.
- **Fedora and other RPM systems:** download the new `.rpm` and install it with `sudo dnf install ./<file>.rpm` or your system's equivalent.

## Copies that never check

Standalone binaries for Linux and Windows, and builds from source, have no installer behind them, so object0 doesn't check for updates in them at all and never contacts the update manifest. Download a new binary from the [Releases page](https://github.com/sayedhfatimi/object0/releases), or rebuild, to update.

## Updating by hand

Any copy can be updated by installing the new release over it from the [Releases page](https://github.com/sayedhfatimi/object0/releases). Your vault, profiles, sync rules and settings are kept: they live outside the app (see [Security model](security.md#the-vault)).
