# Sync

This page covers object0's two kinds of sync: **object sync**, a one-time comparison and copy between two bucket locations, and **live folder sync**, which keeps a folder on your computer and a bucket location in step for as long as object0 runs.

The **Sync** button in the toolbar asks which one you need. Tick the box to remember the answer for the button; to choose again later, use **Choose Sync Type** in the [command palette](keyboard-shortcuts.md#the-command-palette).

## Object sync

Object sync compares the folder you are in with a destination you choose, shows what would change, and copies once when you run it. It doesn't keep watching afterwards.

1. Open a bucket and the folder to sync from.
2. Choose **Sync**, then the object sync option.
3. Pick the destination profile (any provider), bucket and, optionally, a path in it.
4. Pick a behaviour (below).
5. **Preview Changes** lists how many files would be added, updated and deleted. You must preview before you can run.
6. **Run Sync** compares the two sides again and queues the work as [jobs](jobs.md): one copy job per file, and one job for all the deletions.

Files are matched by their key relative to each side's folder, and two files count as different when their size or their ETag (the provider's fingerprint of the content) differs. ETags of identical files can still differ, for example between providers or when one copy was uploaded in parts, so such files count as changed and are copied again.

### Behaviours

The labels in the dialog don't match what the behaviours do in this version. The preview always shows what a run will actually do, so check it before you run. Today:

| Behaviour | Copies new files | Copies changed files | Deletes files missing from the source |
|---|---|---|---|
| Additive | yes | yes | no |
| Overwrite | no | yes | no |
| Mirror | yes | yes | yes |

Mirror deletes files from the destination that aren't in the source. Those deletions can't be undone unless the destination bucket has versioning turned on.

## Live folder sync

A live folder sync rule pairs a local folder with a bucket and an optional prefix in it, and keeps them in step in the background. Open the live folder sync panel from the top bar, or **Sync** in the toolbar, and add a rule.

| Field | What it does | Default |
|---|---|---|
| Profile and bucket | Where the remote side lives. | none |
| Bucket prefix | Sync only under this prefix, such as `photos/`. Leave empty for the whole bucket. | empty |
| Local folder | The folder on your computer. It is created if it doesn't exist. | none |
| Direction | Two-way, upload only (local → remote), or download only (remote → local). | two-way |
| Conflict resolution | What to do when a file changed on both sides. | newer wins |
| Poll interval | How often to look for changes in the bucket: 15 or 30 seconds, or 1, 5, 10 or 30 minutes. | 30 seconds |
| Exclude patterns | Files to leave alone, one pattern per line. | `.DS_Store`, `Thumbs.db`, `.object0-tmp`, `desktop.ini` |

### When it runs

Rules run while the vault is unlocked. Unlocking starts every enabled rule; locking the vault or quitting object0 stops them all. A new rule starts as soon as you save it.

Each rule syncs once when it starts, then again whenever a file in the local folder changes (object0 watches the folder, except for download-only rules) and at every poll interval for changes in the bucket. **Sync now** on a rule runs it straight away.

Closing the window while any rule is running hides object0 to the tray instead of quitting: see [Tray and window](tray-and-window.md).

### How it decides what to do

For every file, a rule remembers what both sides looked like when it last synced that file: the local size and modified time, and the remote size and ETag. On each pass it compares both sides with that record:

- **A file on one side only, never synced before,** is copied to the other side (an upload-only rule ignores new remote files; a download-only rule ignores new local files).
- **A file on both sides, never synced before,** is taken as already in sync if the two sizes are equal, without comparing contents. If the sizes differ, the conflict resolution decides.
- **A file changed on one side** since the last sync is copied to the other side, if the direction allows it.
- **A file changed on both sides** is a conflict, and the conflict resolution decides.
- **A file deleted on one side** since the last sync:
  - two-way: is deleted on the other side as well;
  - upload only: a local deletion deletes the remote file, and a remote deletion is uploaded again;
  - download only: a remote deletion deletes the local file, and a local deletion is downloaded again.

Local files deleted by a sync are deleted outright, not moved to the trash or recycle bin.

### Conflict resolution

- **Newer wins** (default) compares the local file's modified time with the remote file's last-modified time and keeps the newer; a tie keeps the local file.
- **Local always wins** uploads the local file over the remote one.
- **Remote always wins** downloads the remote file over the local one.
- **Keep both** copies nothing. Despite the name, no second copy is made: the file is left as it is on both sides and reported as a conflict on the rule, on every pass, until you make the two sides match yourself. **Clear conflicts** only clears the notices.

The conflict resolution applies whatever the rule's direction: an upload-only rule set to **Remote always wins** still downloads a file that changed on both sides.

### Exclude patterns

Each pattern is matched, case-sensitively, against both the file's path inside the folder (such as `drafts/notes.txt`) and its name alone. `*` matches any run of characters, including `/`, and `?` matches one character. So `*.tmp` leaves out every `.tmp` file, and `.git/*` everything under a top-level `.git` folder.

Downloads are written to a temporary file named `<file>.object0-tmp` next to the real one, then renamed into place. The default pattern `.object0-tmp` matches only a file with exactly that name, not those temporary files; add `*.object0-tmp` if you want them excluded too.

Empty folders aren't synced in either direction.

### Pausing and removing rules

Each rule can be paused and re-enabled from its card; that choice is saved. **Pause All** and **Resume All**, in the panel and in the tray menu, pause or resume every running rule until you lock the vault or quit object0; at the next unlock, enabled rules run again.

Removing a rule stops it and forgets its records. No files are deleted on either side.

### Status

Each rule's card shows its state (watching, syncing, paused or error), its last sync and any errors and conflicts. The status bar shows how many rules are live or syncing, and the tray menu shows a summary.
