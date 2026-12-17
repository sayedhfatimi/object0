# Browsing and transfers

This page covers finding your way around a bucket, and everything that moves files: uploads, downloads, archives, rename, delete, and copying or moving between buckets and providers.

## Around the window

- **The sidebar** lists **Profiles** (your saved connections; select one to make it active), the active profile's **Buckets**, and **Favorites** once you have pinned a bucket. Collapse it to a strip of icons with its toggle or `Ctrl+B`. Its footer shows how many profiles and buckets there are, and the **Lock** action.
- **The top bar** shows where you are, as a path you can click back up, and the System, Light and Dark mode buttons, and buttons for share history, jobs, live folder sync, keyboard shortcuts and settings.
- **The toolbar** above the file list holds the actions for the current bucket: upload, new folder, download, sync, delete, a **More** menu, search, refresh, and the table or grid view.
- **The status bar** at the bottom shows the active profile and bucket, how many items are listed and selected and their size, running jobs, live sync activity, and update notices.

## Buckets, tabs and favourites

Selecting a bucket opens it in a tab, or switches to its tab if it is already open. Each tab remembers the folder you were in, and your tabs are restored the next time you unlock.

Pin a bucket with its star to keep it under **Favorites**; select the star again to unpin it.

## Folders and the file list

S3 has no real folders: a "folder" is a shared prefix in object keys, such as `photos/2026/`. object0 shows prefixes as folders and lists one level at a time.

- Open a folder by double-clicking it. In the table view you can also select its name; in the grid view, a single click selects the tile, and the open button in its corner opens it. Go back up with the path in the top bar, or, in the table view, `Backspace` to return to the folder you came from.
- The **table** view shows name, size and modified date; select a column heading to sort the files by it (folders stay first). The **grid** view shows the same items as tiles. Table or grid is one choice for the whole app: the toolbar buttons, **Default View** in [Settings](settings.md) and the command palette all change it, for every tab at once.
- object0 loads one page of items at a time: 100 by default, or 25, 50 or 250 (**Page Size** in [Settings](settings.md)). When there are more, **Load More** at the bottom shows the next page in place of the current one. On a page that holds only folders, **Load More** does nothing.

Whenever a job succeeds, the list reloads from its first page and the selection is cleared.

## Searching

`Ctrl+F`, or the search button in the toolbar, opens a search over the items currently listed (the page you are on, not the whole bucket). Choose a folder to open it, or a file to open its details. **Filter current view by "…"** keeps only matching items in the list; a chip in the toolbar shows the filter, and selecting it clears the filter. The filter stays on as you move between folders of the same bucket.

## Selecting

In the table view, select items with their checkboxes, or from the keyboard: arrow keys move, `Space` selects, `Ctrl+A` selects everything, and `Esc` clears the selection. In the grid view, click a tile to select or deselect it. See [Keyboard shortcuts](keyboard-shortcuts.md).

`Ctrl+A` and the table's select-all checkbox select every item on the page, including items hidden by a filter, so a delete that follows removes those too. Clear the filter first if that isn't what you want.

Right-clicking an item, or `Shift+F10` on the focused row, opens its menu: **Details** and **Share** (files only), **Download**, **Rename**, **Copy to Bucket**, **Move to Bucket**, **Copy Key** and **Delete**.

## Uploading

- **Upload** picks one or more files and uploads them into the current folder.
- **Upload Folder** (in the **More** menu) picks a folder and uploads every file in it, keeping its structure under a folder of the same name. Symbolic links are skipped, and an empty folder gives an error.

Each file becomes a job in the [jobs panel](jobs.md). Files larger than 5 MiB go up in 8 MiB parts (multipart upload). An object with the same key in the bucket is replaced without asking.

object0 doesn't set a content type on the files it uploads, so the provider stores its default type; see [Sharing](sharing.md#what-the-recipient-sees) for what that means for links.

Dragging files from your file manager onto the file list doesn't upload them in this version, even though the list invites you to: object0 can't read the dropped files' locations. Use **Upload** or **Upload Folder**.

## Downloading

- **A file** downloads to the `Downloads` folder in your home folder, which is created if it is missing. A file of the same name already there is replaced. It is overwritten as soon as the download starts, so cancelling or a failed download leaves you without the old file. object0 finds your home folder from the `HOME` environment variable, or from `USERPROFILE` when `HOME` isn't set, as is usual on Windows; a variable that is blank or isn't a full path is skipped. If neither gives a full path, the download fails with "Couldn't find your Downloads folder: neither HOME nor USERPROFILE is set to a full path".
- **A folder** asks where to save it, then downloads everything under it into a folder of the same name there, one job per file. Files whose path inside the folder would lead out of it (a key with a `..` segment, or with a backslash) are skipped, and so are empty-folder markers; if nothing is left, object0 says "Folder is empty". Cancelling the folder picker skips that folder only: with several folders selected, the others still download.
- **Download as Archive** (in the **More** menu) packs the selected files and folders into one `.tar.gz` and asks where to save it. It is named after the current folder, or `<bucket>-export.tar.gz` at the top of a bucket. Files in the archive are all dated 1 January 1970. If an archive can't be started, its message reads only "Archive failed: Unknown error" in this version, and the same message appears when you cancel the save dialog.

A cancelled download removes its partial file; one that fails partway leaves it behind. A failed or cancelled archive removes its partial file.

### File names

A download is named after the last part of its key, after the last `/` or `\` (trailing ones are ignored). A folder download names its folder, and each folder and file inside it, the same way. Names are cleaned first, so a key can't choose where a file lands or give it a name your system can't hold:

- Control characters become `_`. On Windows, so do `<`, `>`, `:`, `"`, `|`, `?` and `*`, and trailing dots and spaces are dropped.
- A name left empty, or one that is `.` or `..`, becomes `download`.
- On Windows, a name Windows reserves for a device gets a leading `_`: `CON`, `PRN`, `AUX`, `NUL`, `COM0` to `COM9`, `LPT0` to `LPT9` (including the forms with superscript digits), `CONIN$` and `CONOUT$`, in any case and with or without an extension. So `con.txt` is saved as `_con.txt`.

Any other name is kept as it is. For a single file, the toast shows the name it is saved under; the jobs panel does for every file. A file or folder download that can't start shows the reason.

## Details and keys

**Details** opens a panel with the file's full key, size, last-modified date, ETag and content type. **Copy Key** copies the full key to the clipboard.

## Creating folders

**New Folder** makes an empty folder in the current location, by uploading a zero-byte object whose key ends in `/`; it shows in the jobs panel like any upload. A folder also appears on its own as soon as any file has a key under it.

## Renaming

Rename a file with `F2` or by double-clicking its name in the table, with **Rename** in its menu, or from the grid view's rename dialog. S3 can't rename in place: object0 has the provider copy the object to the new key, then deletes the old one.

- An object that already has the new name is replaced without asking.
- A `/` in the new name moves the file into that folder.
- Renaming isn't a job, so it shows no progress. Providers limit how large a file they will copy this way (5 GiB on Amazon S3), so a very large file may fail to rename.

Folders can't be renamed: the grid view says so, and in the table view **Rename** on a folder shows nothing and leaves the table's keyboard keys unresponsive until you start a file rename from its menu or by double-clicking, or switch to the grid view and back.

## Deleting

**Delete** in the toolbar asks you to confirm, then waits 5 seconds before deleting, with an **Undo** button in the notice. Starting another delete in that time deletes the first selection straight away. Locking the vault in those 5 seconds cancels the delete.

**Delete** in an item's right-click menu deletes at once, with no confirmation and no undo.

Deleting a folder deletes only the folder's own marker object (the zero-byte `folder/` key, if there is one), not the files inside it. To empty a folder, open it, select its contents, and delete those.

Deleted objects are gone unless the bucket has versioning turned on at the provider.

## Copying and moving between buckets

**Copy to Bucket** and **Move to Bucket**, in an item's menu, open the transfer dialog for that item. **Transfer**, in the **More** menu, and **Transfer Selected**, in the [command palette](keyboard-shortcuts.md#the-command-palette), open it for the whole selection, as a copy. The dialog has a **Mode** menu, but it keeps the mode the dialog opened with, so there is no way to move several items at once in this version; move them one at a time.

Choose:

1. The destination profile, which can be a different provider.
2. The destination bucket.
3. Optionally a destination path. End it with `/`, such as `backups/2026/`: the path is put directly in front of each file's key, so `backups/2026` would turn `a.txt` into `backups/2026a.txt`.

Each file keeps its key relative to the folder you are in, placed under the destination path. A selected folder is expanded to every file under it. Each file is one job.

Within one profile, the provider copies the file itself, keeping its content type and metadata; if that fails, object0 falls back to the slower route below. Between profiles, object0 downloads each file to a temporary file on your computer and uploads it from there, so the data passes through your machine, and the copy loses its content type and metadata.

**Move** copies each file, then deletes the original once that file's copy has succeeded.

For keeping two locations in step rather than copying a selection once, see [Sync](sync.md).
