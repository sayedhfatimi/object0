# Security model

This page explains where object0 keeps your storage keys, how they are encrypted, what the OS keychain and the recovery key add, and what the app's interface can and can't see.

object0 has no server and sends no telemetry. Your keys stay on your computer: object0 uses them to sign requests to your storage provider. Only the access key ID, which names the key but can't be used without the secret, goes out with each request and share link.

## The vault

Every profile, keys included, is stored in one encrypted file, `vault.enc`, in object0's configuration folder:

| System | Folder |
|---|---|
| macOS | `~/Library/Application Support/object0/` |
| Linux | `~/.config/object0/` |
| Windows | `%USERPROFILE%\.config\object0\` |

The vault is encrypted with AES-256-GCM. The key is derived from your passphrase with PBKDF2-HMAC-SHA512 over 600,000 iterations and a random 32-byte salt, and each save uses a fresh random 12-byte nonce. A wrong passphrase fails to decrypt; there is no other check.

The same folder holds files that hold no keys and aren't encrypted, though they name your folders, buckets and files: `favorites.json` (your pinned buckets), `folder-sync-rules.json` and the `folder-sync/` folder (live sync rules and what each has synced), and `job-history.json` (finished transfers). Your settings and open tabs are kept in the app's own web storage, and so is the share history when **Persist Share History** is on: up to 50 share links, unencrypted, each of which downloads its file until it expires (see [Sharing](sharing.md#share-history)).

## What the interface sees

object0's window is a web view; the work happens in its native Rust side. The vault is decrypted in the native side's memory only. When the window lists profiles, it receives each one's name, provider, endpoint, region and default bucket, never its keys. Requests to your provider, signed share links and transfers are all made by the native side.

The window does handle keys you type: while you add or edit a profile or test a connection, the keys pass from the form to the native side. And every share link contains the access key ID (not the secret) that signed it, as all S3 presigned links do.

Locking the vault drops the decrypted profiles and the vault key from the native side's state and stops every live folder sync rule. Transfers already running finish with the credentials they started with. object0 doesn't lock by itself after a period of inactivity.

## The OS keychain

**Remember in OS keychain** stores your passphrase in the system's credential store: the macOS Keychain, the Windows Credential Manager, or a Secret Service provider such as GNOME Keyring or KWallet on Linux. It is saved under the service `com.object0.vault`. On Linux, object0 also keeps a copy in the kernel's keyring for the session, alongside the Secret Service entry.

With a passphrase stored, object0 unlocks the vault at launch without asking. Anyone who can use your logged-in account can then open object0 unlocked, so leave it off on a shared account.

To remove it, use **Forget Stored Passphrase** in [Settings](settings.md), or unlock once with **Remember in OS keychain** off. If the stored passphrase stops working (for example after you changed it on another copy of the vault), object0 removes it and asks for the passphrase.

## The recovery key

Creating a vault also creates a recovery key: 24 characters in six groups of four, drawn from capital letters and digits without the easily confused `I`, `O`, `0` and `1`. The vault keeps a second encrypted copy of its contents under a key derived from the recovery key, so either one opens it.

That second copy is only kept up to date while object0 holds the recovery key: in the session where the key was created, which is when you set up the vault or set a new passphrase after a recovery. Once you lock or quit, later changes update only the copy your passphrase opens, and the recovery copy keeps the profiles as they were at the end of that session.

So the recovery copy can be old:

- Recovering opens the profiles as they were then. Profiles added or edited since are missing or out of date, and profiles deleted since come back.
- The new passphrase you set after recovering saves that older list, replacing the current one. Add or correct the missing profiles again with your provider keys.
- Keys you deleted or replaced since then stay in `vault.enc`, encrypted under the recovery key. A recovery doesn't remove them: it puts them back in your profile list. Anyone with the file and the recovery key can read them, so revoke old keys at your provider rather than relying on deleting them in object0.
- Only the profiles are rolled back. Favourites, live sync rules and job history live outside the vault and stay as they are, so a sync rule for a profile that is now missing stops working, and one for a profile whose keys went back uses the old keys.

Nothing is saved between entering the recovery key and setting the new passphrase: if you quit then, the vault is as it was, apart from the stored passphrase, which recovery removes straight away.

To use it, choose **Forgot passphrase?** on the unlock screen, then enter the recovery key, dashes included. object0 opens the vault, removes any stored passphrase, and asks you to set a new passphrase straight away (with **Remember in OS keychain** on by default). Setting it also creates a **new** recovery key, shown once; the old one stops working.

The new-passphrase step after recovery is the only place object0 changes a passphrase. There is no separate "change passphrase" setting.

Vaults created by very early versions of object0 may have no recovery key; the recovery screen says so.

## Starting over

If you have lost both the passphrase and the recovery key, the vault can't be decrypted, by you or anyone else. The recovery screen's **Reset** tab deletes the vault and every profile in it (type `DELETE` to confirm) so you can create a new one. Your buckets and their contents aren't touched; only the profiles stored on this computer are lost, and you add them again with your provider keys. Reset deletes only the vault and the stored passphrase: favourites, live sync rules, job history and tabs stay, still pointing at the old profiles, so remove the old sync rules once you have a new vault.

## Share links

A share link is a presigned URL: anyone who has it can download that one file until it expires, without your keys. See [Sharing](sharing.md). Send links only to people you mean to give the file to.

## Downloads

Object keys are bucket content, written by whoever can write to the bucket, so object0 never lets a key place a download outside the folder it belongs in. A single file always goes directly into your Downloads folder: the window asks only for the object, and object0 picks the folder and cleans the name. A folder download skips any file whose path would lead out of the folder you chose. See [Browsing and transfers](browsing-and-transfers.md#file-names).

## Updates

Updates are downloaded from the project's GitHub releases and checked against a signing key built into the app before they are installed. A release build always uses that key and address: the environment variables that replace them for testing work only in debug builds, and the app's window has no direct access to the updater plugin: it can only ask object0, which applies the rules on that page. See [Updates](updates.md#the-signing-key-and-update-address).
