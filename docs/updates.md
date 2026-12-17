# Updates

This page explains how object0 finds and installs new versions, and why some copies only tell you about a new version instead of installing it.

## How object0 checks

Five seconds after launch, and every 30 minutes after that, unless the copy never checks (below), object0 reads the latest release's update manifest from the project's [GitHub releases](https://github.com/sayedhfatimi/object0/releases). There is no update server, and nothing is sent about you or your computer beyond the request itself.

What happens next depends on how this copy was installed.

| How it was installed | What object0 does |
|---|---|
| macOS: the app installed on your startup disk, for example in Applications | Updates itself, from 2.0 on. A 1.x copy is never offered an update: see [Upgrading from 1.x on macOS](#upgrading-from-1x-on-macos). |
| macOS: the app opened from its disk image or another disk under `/Volumes`, or run by macOS from a temporary read-only location (see below) | Tells you a new version exists, and to move object0 to Applications. |
| macOS: the bare binary | Tells you a new version exists; you download it yourself. |
| Windows installer (`.exe` or `.msi`) | Updates itself. |
| Linux AppImage | Updates itself. |
| Linux or Windows bare binary | Tells you a new version exists; you download it yourself. |
| Linux `.deb` or `.rpm`, including `object0-bin` from the AUR | Tells you a new version exists; you install it as you installed this one. |
| A development run (`bun run dev:app`), and a few copies object0 can't locate (see below) | Never checks. |

## Upgrading from 1.x on macOS

No 1.x copy of object0 on macOS is offered an update, the app included: the entry it looks for in the update manifest isn't there, so it shows no button and no notice. Move to 2.0 by hand, once: download the 2.0 `.dmg` from the [Releases page](https://github.com/sayedhfatimi/object0/releases) and drag object0 into Applications, replacing the old copy. A 1.x bare binary is replaced by the new bare binary in the same way.

From then on, the app in Applications updates itself, starting with the first release after 2.0.0. A 2.0 copy that can't replace itself (the bare binary, or the app on its disk image) reads the same entry, so it tells you about each new version without downloading it.

## Copies that update themselves

When a new version is out, object0 downloads it in the background and checks its signature against the signing key built into the app. A download that doesn't match the key isn't installed.

Once it is ready, the status bar shows **Update to v*X.Y.Z***. The status bar is on the main screen only, so if the vault was locked when the check ran, the button appears at the next check after you unlock, up to 30 minutes later. Select it to install. On Windows, the installer takes over and closes object0. On macOS and Linux, the new version replaces the app and the button stays on "Updating…"; quit and reopen object0 to start the new version. On macOS, if replacing the app needs administrator rights, macOS asks for your password.

A failed check or install shows nothing; the next check tries again. Release candidates are never offered: only full releases are.

Nothing is installed until you select it.

## Copies that only tell you

Some copies can't replace themselves, so they only check. When a new version is out, the status bar shows a notice instead of a button, and object0 doesn't download the update.

### Bare binaries

The bare binaries (the `standalone` downloads other than the AppImage) have no installer behind them. On Linux and Windows the notice reads: "object0 v*X.Y.Z* is available. This copy can't update itself. Download the new version from github.com/sayedhfatimi/object0/releases." On macOS it is the longer notice below; for the bare binary, ignore its advice about Applications. Download the new binary from the [Releases page](https://github.com/sayedhfatimi/object0/releases) and replace the old one.

### A macOS app that can't replace itself

object0 can't replace itself when it runs straight from its disk image or from another disk under `/Volumes`, or when macOS runs it from a temporary read-only location (App Translocation), which macOS does for an app downloaded from the internet and opened without being moved first.

On macOS the notice reads: "object0 v*X.Y.Z* is available. This copy can't update itself. Download the new version from github.com/sayedhfatimi/object0/releases, or if you opened object0 from its disk image, move it to Applications first." Quit object0, drag it into Applications, and open it from there; it then updates itself.

### Package-manager installs

A copy installed from a `.deb` or `.rpm` belongs to your package manager, which would otherwise overwrite or fight a self-installed update. Its notice says a new version is available and that this copy should be updated through the package manager (it names the AUR package, whatever your system). There is no install button.

Only the AUR package comes from a repository your package manager follows. The `.deb` and `.rpm` from the Releases page aren't in any repository, so you download and install each new one yourself.

Update the usual way for your system, for example:

- **Arch Linux (AUR):** `yay -Syu` or `paru -Syu`, which update `object0-bin` once the AUR package has the new version.
- **Debian or Ubuntu:** download the new `.deb` from the [Releases page](https://github.com/sayedhfatimi/object0/releases) and install it over the old one with `sudo apt install ./<file>.deb`.
- **Fedora and other RPM systems:** download the new `.rpm` and install it with `sudo dnf install ./<file>.rpm` or your system's equivalent.

## Copies that never check

A development run (`bun run dev:app`) doesn't check for updates and never contacts the update manifest. Pull and rebuild to update it.

On macOS, a copy started through a symlink (for example a bare binary linked into `/usr/local/bin`) never checks either, and neither does a copy on any system whose own location can't be resolved, such as a Linux binary deleted or replaced while it runs. Start object0 from its real location, or download new versions from the [Releases page](https://github.com/sayedhfatimi/object0/releases) yourself.

Installers and binaries you build yourself with `bun run build:app` are release builds, and behave like the matching row above.

## The signing key and update address

Every release build checks updates against the signing key built into the app and fetches them from the project's GitHub releases. No setting or environment variable can change that.

For developers: the environment variables `OBJECT0_UPDATER_PUBKEY` and `OBJECT0_UPDATER_ENDPOINTS` replace the key and the address only in debug builds, for testing the updater. Development runs never check, so test with a debug bundle (`bun run tauri build --debug`). A release build ignores the variables and prints one warning to standard error at startup, naming the ones that are set and never their values; you see it when you start object0 from a terminal on macOS or Linux.

## Updating by hand

Any copy can be updated by installing the new release over it from the [Releases page](https://github.com/sayedhfatimi/object0/releases). Your vault, profiles, sync rules and settings are kept: they live outside the app (see [Security model](security.md#the-vault)).
