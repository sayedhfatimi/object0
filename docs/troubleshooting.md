# Troubleshooting

This page collects common problems and what to do about them. If yours isn't here, open an issue on [GitHub](https://github.com/sayedhfatimi/object0/issues).

## Installing and starting

**macOS says object0 can't be opened.** The macOS builds aren't signed with an Apple Developer ID. Open object0 from **System Settings → Privacy & Security**, where macOS offers to open it anyway.

**Windows SmartScreen warns about an unrecognised app.** Choose **More info → Run anyway**.

**The AppImage won't start.** Make it executable first: `chmod +x object0_*.AppImage`. Some newer distributions also need FUSE 2 installed (often the `libfuse2` package) to run AppImages.

## The vault

**object0 asks for the passphrase every time.** Either **Remember in OS keychain** was off the last time you unlocked (unlocking with it off removes a stored passphrase), or the keychain isn't available. **Stored Passphrase** in [Settings](settings.md) says which. On Linux, the keychain needs a Secret Service provider such as GNOME Keyring or KWallet, installed and unlocked.

**I forgot my passphrase.** Use **Forgot passphrase?** on the unlock screen and enter your recovery key; you then set a new passphrase and get a new recovery key. See [Security model](security.md#the-recovery-key).

**Warning:** recovery brings back your profiles as they were at the end of the session in which the recovery key was made (when you set up the vault, or set a new passphrase after your last recovery), not as they are now. Profiles you added or changed since then are lost and ones you deleted come back, and setting the new passphrase saves that older list. Have your provider keys ready to add the missing profiles again.

**I lost both the passphrase and the recovery key.** The vault can't be decrypted. Use the **Reset** tab on the recovery screen to delete it and start again; your buckets aren't affected, and you add your profiles again. See [Security model](security.md#starting-over).

## Connecting

**Test Connection fails.** Check the access key and secret, the region, and (for R2, Spaces, MinIO, Backblaze and Custom) the endpoint, including `https://` or `http://`. Replace any placeholder left in the endpoint, such as `<account-id>`. For Backblaze, the region must match the bucket's. The message under the form is the error object0 got back; it is sometimes generic, such as a dispatch failure, which usually means the endpoint can't be reached.

**I can't see my buckets.** Check the right profile is selected in the sidebar, then refresh its bucket list. If the key isn't allowed to list buckets (common with R2 tokens scoped to one bucket), set the profile's **Default Bucket**: object0 then shows that bucket instead. See [Providers](providers.md#the-default-bucket).

**Google Cloud Storage doesn't connect.** A Google Cloud Storage profile has no endpoint in this version, so its requests go to Amazon. Use a **Custom S3-Compatible** profile with the endpoint `https://storage.googleapis.com` and your HMAC key. See [Providers](providers.md#endpoint-and-region).

**A self-hosted service fails with a host or DNS error.** It may need path-style addressing: use **MinIO** or **Custom S3-Compatible**. See [Providers](providers.md#path-style-addressing).

## Files and transfers

**I dragged files onto the list and nothing uploaded.** Drag and drop doesn't upload in this version. Use **Upload** or **Upload Folder**.

**I deleted a folder but its files are still there.** Deleting a folder deletes only its marker object. Open the folder, select its contents and delete those. See [Browsing and transfers](browsing-and-transfers.md#deleting).

**A transfer seems stuck.** Open the [jobs panel](jobs.md) (`Ctrl+J`) to see its progress or error, and cancel it if needed. Jobs wait in a queue when the number running reaches **Concurrent Jobs**.

**A download fails with "Couldn't find your Downloads folder".** object0 finds your home folder from `HOME`, or `USERPROFILE` when `HOME` isn't set, and neither is set to a full path. Set one of them, or use **Download as Archive**, which asks where to save. See [Browsing and transfers](browsing-and-transfers.md#downloading).

**A downloaded file isn't named exactly like its key.** A download is named after the last part of its key only, and the name is cleaned: control characters become `_` (on Windows, so do characters Windows forbids in names), and on Windows a reserved name such as `CON` gets a leading `_`. See [Browsing and transfers](browsing-and-transfers.md#file-names).

**A shared link downloads the file instead of showing it.** Files uploaded with object0 have no content type set, so browsers download them. See [Sharing](sharing.md#what-the-recipient-sees).

**My share history is empty.** **Persist Share History** is off by default, and the history only records links while it is on. See [Sharing](sharing.md#share-history).

## Sync

**Object sync didn't do what its behaviour's name says.** In this version the behaviour labels don't match what they do; the preview is accurate. See [Sync](sync.md#behaviours).

**Live sync keeps reporting the same conflict.** With **Keep both**, nothing is copied for a file changed on both sides, and the conflict is reported on every pass. For a file the rule synced before, making the two copies identical doesn't end it; change the rule's conflict resolution to settle the file. See [Sync](sync.md#conflict-resolution).

**A live sync rule says its local folder is missing, empty, not a folder or can't be read, or that none of its synced files are there.** A safeguard kept the rule from deleting the other side's copies of everything it synced. Reconnect the drive, or put the folder or the files back, and the rule resumes by itself; the error stays on its card until you restart object0. If you emptied it on purpose, see [Emptying a side on purpose](sync.md#safeguards).

**A live sync rule says none of its synced files are in the bucket.** A bidirectional or download-only rule whose synced files were all deleted from the bucket waits until at least one of them is back there; a bidirectional rule doesn't upload your local copies again in the meantime. The message doesn't mention the other way out in this version: remove the rule and add it again. A bidirectional rule added again uploads the local files that aren't in the bucket. If the rule points at the wrong bucket or prefix, fix it in the rule instead: that makes the rule start afresh. See [Sync](sync.md#safeguards).

**Live sync says it kept files in the bucket.** Some folders inside the rule's local folder couldn't be opened, often because of their permissions, so the bucket copies of their files are kept rather than deleted. The rest syncs. Make the folders readable, or exclude the files under them with a pattern such as `locked/*` (a pattern naming only the folder doesn't exclude its files).

**Live sync stopped.** Rules run only while the vault is unlocked: locking the vault, or quitting from the tray, stops them; unlock to start them again. **Pause All Syncing** in the tray pauses them until **Resume All Syncing**. A rule paused from its own card stays off until you enable it again.

**object0 is still running after I closed the window.** A live folder sync rule is running, so object0 stays in the tray to keep syncing. Use **Quit** in the tray menu to exit. See [Tray and window](tray-and-window.md#closing-the-window).

## Updates

**There is no update button, only a notice.** This copy can't replace itself. If the notice mentions a package manager, it was installed from a `.deb` or `.rpm` (or the AUR), so update it there. Otherwise it is a bare binary, so download the new version yourself; or, on macOS, an app opened from its disk image or another disk, so move it to Applications and it updates itself. See [Updates](updates.md#copies-that-only-tell-you).

**My Mac never offers 2.0.** No 1.x copy on macOS is offered an update. Download the 2.0 `.dmg` once and drag object0 into Applications; from then on it updates itself. See [Updates](updates.md#upgrading-from-1x-on-macos).

**My copy never mentions updates.** Either it is up to date, or it is a development run, which doesn't check. On macOS, a copy started through a symlink never checks, and neither does a copy on any system whose location can't be resolved: start it from its real location, or download new versions from the [Releases page](https://github.com/sayedhfatimi/object0/releases) yourself. After unlocking, the update button or notice can take up to 30 minutes to appear; failed checks show nothing. See [Updates](updates.md#copies-that-never-check).
