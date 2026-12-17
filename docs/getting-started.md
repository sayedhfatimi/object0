# Get started

This page installs object0, creates the vault that holds your keys, unlocks it, and adds a first profile so you can browse a bucket.

## Install

Every release is on the [Releases page](https://github.com/sayedhfatimi/object0/releases). The downloads are named `object0_<version>_<system>_<architecture>_<kind>`, where the kind is `installer` or `standalone`. (The `.sig`, `.tar.gz` and `latest.json` files beside them are for the updater; you don't need them.)

| System | Installers | Standalone |
|---|---|---|
| macOS (Apple Silicon `arm64`, Intel `x64`) | `.dmg` | a bare binary |
| Linux (`x64`) | `.deb`, `.rpm` | `.AppImage`, and a bare binary |
| Windows (`x64`) | `.exe` (NSIS) and `.msi` | a bare `.exe` |

Which one you pick decides how object0 updates: see [Updates](updates.md). In short, the `.dmg` (once object0 is in Applications), the Windows installers and the AppImage update themselves; `.deb`, `.rpm` and the AUR package leave updates to your package manager; the bare binaries tell you when a new version is out, and you download it yourself.

### macOS

Open the `.dmg` for your Mac (`arm64` for Apple Silicon, `x64` for Intel) and drag object0 into Applications.

The macOS builds aren't signed with an Apple Developer ID, so macOS may refuse to open object0 the first time. Open it from **System Settings → Privacy & Security**, where macOS offers to open it anyway.

### Linux

- **Debian, Ubuntu and derivatives:** install the `.deb`, for example `sudo apt install ./object0_<version>_linux_x64_installer.deb`.
- **Fedora, openSUSE and other RPM systems:** install the `.rpm` with `sudo dnf install` or your system's equivalent.
- **Arch Linux:** install `object0-bin` from the AUR, for example `yay -S object0-bin` or `paru -S object0-bin`. It repackages the `.deb`.
- **Anything else:** download the AppImage, make it executable (`chmod +x`), and run it.

To have object0 remember your passphrase, a Secret Service provider such as GNOME Keyring or KWallet must be installed and unlocked. Without one, object0 still works; you type the passphrase at each launch.

### Windows

Run the `.exe` installer or the `.msi`. Windows SmartScreen may warn about an unrecognised app the first time; choose **More info → Run anyway**.

### Build from source

You need [Bun](https://bun.sh), a Rust toolchain and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your system. Clone [the repository](https://github.com/sayedhfatimi/object0), run `bun install`, then `bun run dev:app` to run it or `bun run build:app` to build its installers. See [Updates](updates.md) for how each kind of build updates.

## Create the vault

The first time object0 starts, it asks you to create a vault: the encrypted file that holds your storage keys. See [Security model](security.md) for what it protects and how.

1. Choose a passphrase of at least 8 characters, and type it twice.
2. Leave **Remember in OS keychain** on if you want object0 to unlock by itself at launch, or turn it off to type the passphrase every time. If the keychain can't store it, object0 doesn't say so; you are simply asked for the passphrase at the next launch.
3. Create the vault. object0 then shows a **recovery key**: six groups of four characters, such as `ABCD-EFGH-JKLM-NPQR-STUV-WXYZ`. Copy it or download it, keep it somewhere safe (a password manager is ideal), and confirm you have saved it.

The recovery key is shown once. It is the only way back in if you forget your passphrase.

## Unlock

When a passphrase is stored in the OS keychain, object0 unlocks the vault by itself at launch and you go straight to your profiles.

Otherwise the unlock screen offers two ways in: **Unlock with OS Keychain**, or your passphrase. Under the passphrase, **Remember in OS keychain** is off by default here, and it applies either way: unlocking with it on stores the passphrase, and unlocking with it off removes any passphrase stored earlier.

If you have forgotten the passphrase, use **Forgot passphrase?** on the unlock screen: see [Security model](security.md#the-recovery-key).

To lock the vault again, use **Lock** at the bottom of the sidebar, or **Lock Vault** in the [command palette](keyboard-shortcuts.md#the-command-palette). Locking stops every live folder sync rule until you unlock again. Transfers already running finish; queued ones fail when their turn comes, because the vault is locked.

## Add a profile

A profile is one set of storage credentials: a provider, an access key and secret, and the endpoint and region they work with. Add one with the **+** (Add Profile) button beside the sidebar's Profiles heading, or with the **Add Profile** button shown below it while you have none.

1. Give the profile a name you will recognise, such as "Work R2".
2. Pick the provider (Amazon S3 at first). object0 fills in that provider's usual endpoint and region, which you then edit: see [Providers](providers.md).
3. Enter the access key ID and secret access key.
4. Use **Test Connection** to check them. It reports how many buckets the key can see (one, if you set a default bucket it can reach), or the provider's error.
5. Save.

To edit or delete a profile later, right-click it in the sidebar. When editing, leave both key fields empty to keep the current keys, or fill in both to replace them. **Test Connection** works only with both key fields filled in, so to test an existing profile, enter its keys again. Changing the provider while editing resets the endpoint and region to that provider's.

## Browse

Pick the profile in the sidebar, then a bucket from its bucket list. The bucket opens in a tab and its files and folders fill the main area. [Browsing and transfers](browsing-and-transfers.md) covers what you can do from there.
