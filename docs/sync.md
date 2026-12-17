# Sync

This page covers object0's two kinds of sync: **object sync**, a one-time comparison and copy between two bucket locations, and **live folder sync**, which keeps a folder on your computer and a bucket location in step for as long as object0 runs.

The **Sync** button in the toolbar asks which one you need. Tick the box to make your answer the button's default; the button is then labelled **Object Sync** or **Live Sync** and opens that one directly. **Choose Sync Type** in the [command palette](keyboard-shortcuts.md#the-command-palette) opens the question again, and ticking the box there sets a new default; there is no way back to being asked every time.

## Object sync

Object sync compares the folder you are in with a destination you choose, shows what would change, and copies once when you run it. It doesn't keep watching afterwards.

1. Open a bucket and the folder to sync from.
2. Choose **Sync**, then the object sync option (or **Object Sync**, if that is your default).
3. Pick the destination profile (any provider), bucket and, optionally, a destination prefix in it.
4. Pick a behaviour (below). **Additive** is selected by default.
5. **Preview Changes** shows how many files would be added, updated and deleted. You must preview before you can run.
6. **Run Sync** compares the two sides again, with the choices as they are now, and queues everything it finds as [jobs](jobs.md): one copy job per file, and one job for all the deletions, sent as a single request (see [Behaviours](#behaviours)). You can't leave individual files out.

The preview reflects the choices you had when you made it, and stays on screen after you change the destination prefix, close the dialog, or move to another folder. Preview again after changing anything, so what you see is what will run.

Files are matched by their key relative to each side's folder, and two files count as different when their size or their ETag (the provider's fingerprint of the content) differs. ETags of identical files can still differ, for example between providers or when one copy was uploaded in parts, so such files count as changed and are copied again. Folder marker objects (keys ending in `/`) are skipped, so empty folders aren't copied.

Copies within one profile are made by the provider. Copies to another profile pass through a temporary file on your computer and lose the original's content type and metadata.

### Behaviours

The labels in the dialog don't match what the behaviours do in this version. Today:

| Behaviour | Copies new files | Copies changed files | Deletes files missing from the source |
|---|---|---|---|
| Additive | yes | yes | no |
| Overwrite | no | yes | no |
| Mirror | yes | yes | yes |

Mirror deletes files from the destination that aren't in the source. With an empty source folder, that is everything under the destination prefix, or the whole bucket when no prefix is set. Those deletions can't be undone unless the destination bucket has versioning turned on.

All of Mirror's deletions go to the provider in a single request. Amazon S3, and most providers, reject a request with more than 1,000 keys, so with more than 1,000 files to delete the deletion job fails and nothing is deleted. And when it deletes more than one file, object0 doesn't read the provider's answer for each one, so a file the provider refused to delete is still reported as deleted.

## Live folder sync

A live folder sync rule pairs a local folder with a bucket and an optional prefix in it, and keeps them in step in the background. Open the live folder sync panel from the top bar, or **Sync** in the toolbar, and add a rule.

| Field | What it does | Default |
|---|---|---|
| Profile and bucket | Where the remote side lives. | none |
| Bucket prefix | Sync only under this prefix, such as `photos/`. Leave empty for the whole bucket. | empty |
| Local folder | The folder on your computer. | none |
| Direction | **Bidirectional** (both ways), **Upload only** (local → remote), or **Download only** (remote → local). | Bidirectional |
| Conflict resolution | What to do when a file changed on both sides. | Newer wins |
| Poll interval | How often to look for changes in the bucket: 15 or 30 seconds, or 1, 5, 10 or 30 minutes. | 30 seconds |
| Exclude patterns | Files to leave alone, one pattern per line. | `.DS_Store`, `Thumbs.db`, `.object0-tmp`, `desktop.ini` |

Read [Safeguards](#safeguards) and [Cautions](#cautions) before pointing a rule at a folder or bucket that already holds files, and [Editing a rule](#editing-a-rule) before changing one.

### When it runs

Rules run while the vault is unlocked. Unlocking starts every enabled rule; locking the vault or quitting object0 stops them all. A new rule starts as soon as you save it, and saving an edited rule restarts it.

Each rule syncs once when it starts, then again whenever a file in the local folder changes (object0 watches the folder, except for download-only rules) and at every poll interval for changes in the bucket. **Sync** on a rule's card runs it straight away, unless the rule is paused.

When a new rule starts, object0 creates its local folder if it is missing, except for download-only rules, whose folder appears with the first download. While a bidirectional or upload-only rule has records of synced files, a missing folder isn't created: the rule waits until it is back (see [Safeguards](#safeguards)).

Closing the window while any rule is running hides object0 to the tray instead of quitting: see [Tray and window](tray-and-window.md).

### How it decides what to do

When a rule copies a file, it records what both sides looked like afterwards: the local size and modified time, and the remote size and ETag. On each pass it compares both sides with that record:

- **A file on one side only, with no record,** is copied to the other side (an upload-only rule ignores new remote files; a download-only rule ignores new local files).
- **A file on both sides, with no record,** is left alone if the two sizes are equal, without comparing contents; no record is made for it. If the sizes differ, the conflict resolution decides.
- **A file changed on one side** since its record is copied to the other side, if the direction allows it.
- **A file changed on both sides** is a conflict, and the conflict resolution decides.
- **A file deleted on one side** since its record:
  - Bidirectional: is deleted on the other side as well, even if it was edited there;
  - Upload only: a local deletion deletes the remote file, and a remote deletion is uploaded again;
  - Download only: a remote deletion deletes the local file, and a local deletion is downloaded again.

Because a file left alone at the first sync has no record, it stays in that state: a later edit that keeps its size isn't synced, an edit that changes its size goes to the conflict resolution, and, in a bidirectional rule, deleting one copy copies the other one back.

Local files deleted by a sync are deleted outright, not moved to the trash or recycle bin.

### Conflict resolution

- **Newer wins** (default) compares the local file's modified time with the remote file's last-modified time and keeps the newer; a tie keeps the local file. If the remote time can't be read, the file is reported as a conflict instead.
- **Local always wins** uploads the local file over the remote one.
- **Remote always wins** downloads the remote file over the local one.
- **Keep both** copies nothing. Despite the name, no second copy is made: the file is left as it is on both sides and reported as a conflict on every pass. For a file the rule has synced before, making the two copies identical by hand doesn't end it, because both still differ from the record; switch the rule to another resolution to settle the file. (For a file it never synced, equal sizes are enough to end the conflict.) Don't delete one copy to settle it: in a bidirectional rule that deletes the other copy too. **Clear conflicts** only clears the notices.

The conflict resolution applies whatever the rule's direction: an upload-only rule set to **Remote always wins** still downloads a file that changed on both sides.

### Exclude patterns

Each pattern is matched, case-sensitively, against both the file's path inside the folder (such as `drafts/notes.txt`) and its name alone. `*` matches any run of characters, including `/`, and `?` matches any single character in plain ASCII names. So `*.tmp` leaves out every `.tmp` file, and `.git/*` everything under a top-level `.git` folder.

Downloads are written to a temporary file named `<file>.object0-tmp` next to the real one, then renamed into place. The default pattern `.object0-tmp` matches only a file with exactly that name, not those temporary files; add `*.object0-tmp` if you want them excluded too.

Empty folders aren't synced in either direction.

### Safeguards

A rule that has synced files before checks, before every pass, each side it could delete from, so that a folder or bucket that only looks empty can't make it delete everything it synced. When a check fails, the rule runs no pass and deletes nothing. Its card shows an error with the reason, and the rule keeps running and checks again at its next pass, syncing as before once the cause is gone; you don't need to do anything. The error stays on the card until you restart object0 (see [Status](#status)).

| What the rule finds | Rules it applies to | What happens |
|---|---|---|
| The local folder is missing (on a drive that isn't mounted, say, or moved), isn't a folder, or can't be read | Bidirectional, upload only | No pass runs. The error says which: "Local folder is missing: *path*. Sync resumes when it's back.", "Local folder is not a folder: …" or "Local folder can't be read: …" |
| The local folder is empty, or holds none of the files the rule synced (an empty mountpoint, even with a stray file in it) | Bidirectional, upload only | No pass runs: "Local folder is empty: *path*. Sync resumes when files are back." or "None of the files this rule has synced are in *path*. Sync resumes when they're back." |
| The bucket, under the rule's prefix, holds none of the files the rule synced: it was emptied, its files were moved out of the prefix, or the profile now points at another account or endpoint | Bidirectional, download only | No pass runs: "None of the files this rule has synced are in *bucket* (or *bucket*/*prefix*). Sync resumes when they're back." |
| The bucket can't be listed | All | No pass runs, as in earlier versions: "Couldn't list *bucket* (or *bucket*/*prefix*): *error*. Sync resumes when it can be listed." |
| Some folders inside the local folder can't be opened | Bidirectional, upload only | The rest syncs, but the bucket copies of files in those folders are kept: "Kept *N* files in the bucket because these local folders couldn't be read: …" |

As long as at least one file the rule synced is still on each side, the rule syncs as described above, including deleting the other copy of files you deleted on purpose. A synced file the rule's exclude patterns now leave out doesn't count, and a new rule, which hasn't synced anything, has nothing to check and runs as before.

An upload-only rule isn't held back by an emptied bucket: it uploads its files again. A download-only rule isn't held back by an emptied or missing local folder: it downloads them again, creating the folder. So if a download-only rule's folder is on a drive that isn't mounted, the files are downloaded to that path on your startup disk; pause the rule before unplugging the drive. Neither kind ever deletes on the side it only copies from.

**Emptying a side on purpose.** The safeguards can't tell a folder or bucket you emptied from one that only looks empty, so the rule waits instead of emptying the other side, until one of its synced files is back. A bidirectional or download-only rule whose synced files were all deleted from the bucket doesn't upload your local copies again in the meantime. Delete the files on the other side yourself if you want them gone, then remove the rule and add it again: a new rule has no records, so its first pass copies files that are on one side only to the other, and deletes nothing.

### Editing a rule

Changing a rule's local folder, profile, bucket, prefix or direction makes it forget what it synced: its next pass is like a new rule's first pass, and deletes nothing. A deletion it hadn't synced yet when you saved is lost: the file stays on the other side, and is copied back if the rule's direction allows it. Other edits (exclude patterns, poll interval, conflict resolution, enabling or pausing) keep its records.

### Cautions

- **The safeguards only look for whether any synced file is left.** A folder or bucket that has lost only some of the rule's files, such as a partial copy or a prefix holding only some of them, is synced as usual: the missing files count as deleted, and are handled as in [How it decides what to do](#how-it-decides-what-to-do). In a bidirectional rule they are deleted on the other side.
- **A deletion wins over an edit.** A file deleted on one side and edited on the other is deleted, not treated as a conflict.

### Pausing and removing rules

The pause button on a rule's card disables it; that choice is saved, and the card then shows the rule as idle. Enable it again from the same button.

**Pause All** and **Resume All**, in the panel and in the tray menu, pause or resume the rules that are running at that moment, until you lock the vault or quit object0. A rule started afterwards (added, edited or enabled) runs unpaused. At the next unlock, enabled rules run again.

Removing a rule stops it and forgets its records. No files are deleted on either side.

### Status

Each rule's card shows its state (idle, watching, syncing, paused or error), its last sync, its errors and its conflicts. An error stays on the card until you restart object0 or remove the rule, even after later passes succeed. The status bar shows how many rules are live or syncing, and the tray menu shows a summary.
