# Updates

This page explains how object0 finds and installs new versions, and why some copies only tell you about a new version instead of installing it.

## How object0 checks

Five seconds after launch, and every 30 minutes after that, unless the copy never checks (below), object0 reads the latest release's update manifest from the project's [GitHub releases](https://github.com/sayedhfatimi/object0/releases). There is no update server, and nothing is sent about you or your computer beyond the request itself.

What happens next depends on how this copy was installed.

| How it was installed | What object0 does |
|---|---|
| macOS: the `.dmg`, the standalone binary, a development run, or a build of your own | Updates itself. |
| Windows installer (`.exe` or `.msi`) | Updates itself. |
| Linux AppImage | Updates itself. |
| Linux `.deb` or `.rpm`, including `object0-bin` from the AUR | Tells you a new version exists; you install it as you installed this one. |
| Linux or Windows: a standalone binary, or a development run (`bun run dev:app`) | Never checks. |

## Copies that update themselves

When a new version is out, object0 downloads it in the background and checks its signature against the signing key built into the app. A download that doesn't match the key isn't installed.

Once it is ready, the status bar shows **Update to v*X.Y.Z***. The status bar is on the main screen only, so if the vault was locked when the check ran, the button appears at the next check after you unlock, up to 30 minutes later. Select it to install. On Windows, the installer takes over and closes object0. On macOS and Linux, the new version replaces the app and the button stays on "Updating…"; quit and reopen object0 to start the new version.

A failed check or install shows nothing; the next check tries again. Release candidates are never offered: only full releases are.

Nothing is installed until you select it.

## Package-manager installs

A copy installed from a `.deb` or `.rpm` belongs to your package manager, which would otherwise overwrite or fight a self-installed update. So these copies only check: when a new version is out, the status bar shows a notice that it is available and that this copy should be updated through the package manager (the notice names the AUR package, whatever your system). There is no install button, and object0 doesn't download the update.

Only the AUR package comes from a repository your package manager follows. The `.deb` and `.rpm` from the Releases page aren't in any repository, so you download and install each new one yourself.

Update the usual way for your system, for example:

- **Arch Linux (AUR):** `yay -Syu` or `paru -Syu`, which update `object0-bin` once the AUR package has the new version.
- **Debian or Ubuntu:** download the new `.deb` from the [Releases page](https://github.com/sayedhfatimi/object0/releases) and install it over the old one with `sudo apt install ./<file>.deb`.
- **Fedora and other RPM systems:** download the new `.rpm` and install it with `sudo dnf install ./<file>.rpm` or your system's equivalent.

## Copies that never check

On Linux and Windows, a standalone binary or a development run has no installer behind it, so object0 doesn't check for updates in it at all and never contacts the update manifest. Download a new binary from the [Releases page](https://github.com/sayedhfatimi/object0/releases), or pull and rebuild, to update.

Installers you build yourself with `bun run build:app` behave like the matching row above.

## Updating by hand

Any copy can be updated by installing the new release over it from the [Releases page](https://github.com/sayedhfatimi/object0/releases). Your vault, profiles, sync rules and settings are kept: they live outside the app (see [Security model](security.md#the-vault)).
