# Browsing and transfers

This page covers finding your way around a bucket, and everything that moves files: uploads, downloads, archives, rename, delete, and copying or moving between buckets and providers.

## Around the window

- **The sidebar** has three sections: **Favorites** (buckets you have pinned), **Profiles** (your saved connections; select one to make it active) and **Buckets** (the active profile's buckets). Collapse it to a strip of icons with its toggle or `Ctrl+B`. Its footer shows how many profiles you have and the **Lock** action.
- **The top bar** shows where you are, as a path you can click back up, and buttons for the theme, share history, jobs, live folder sync, keyboard shortcuts and settings.
- **The toolbar** above the file list holds the actions for the current bucket: upload, create a folder, download, sync, delete, a **More** menu, search, refresh, and the table or grid view.
- **The status bar** at the bottom shows the active profile and bucket, how many items are listed and selected and their size, running jobs, live sync activity, and update notices.

## Buckets, tabs and favourites

Selecting a bucket opens it in a tab, or switches to its tab if it is already open. Each tab remembers the folder you were in, and your tabs are restored the next time you unlock.

Pin a bucket with its star to keep it under **Favorites**; select the star again to unpin it.

## Folders and the file list

S3 has no real folders: a "folder" is a shared prefix in object keys, such as `photos/2026/`. object0 shows prefixes as folders and lists one level at a time.

- Open a folder by double-clicking it or selecting its name; go back up with the path in the top bar, or `Backspace` to return to the folder you came from.
- The **table** view shows name, size and modified date; select a column heading to sort by it. The **grid** view shows the same items as tiles. **Default View** in [Settings](settings.md) picks which one new tabs use.
- object0 loads one page of items at a time: 100 by default, or 25, 50 or 250 (**Page Size** in [Settings](settings.md)). When there are more, **Load More** at the bottom shows the next page in place of the current one.

## Searching

`Ctrl+F`, or the search button in the toolbar, opens a search over the items currently listed (the page you are on, not the whole bucket). Choose a folder to open it, or a file to open its details. **Filter current view by "…"** keeps only matching items in the list; a chip in the toolbar shows the filter, and selecting it clears the filter.

## Selecting

Select items with their checkboxes, or from the keyboard: arrow keys move, `Space` selects, `Ctrl+A` selects everything listed, and `Esc` clears the selection. See [Keyboard shortcuts](keyboard-shortcuts.md).

Right-clicking an item, or `Shift+F10` on the focused row, opens its menu: **Details** and **Share** (files only), **Download**, **Rename**, **Copy to Bucket**, **Move to Bucket**, **Copy Key** and **Delete**.

## Uploading

- **Upload** picks one or more files and uploads them into the current folder.
- **Upload Folder** (in the **More** menu) picks a folder and uploads everything in it, keeping its structure under a folder of the same name. An empty folder isn't uploaded.

Each file becomes a job in the [jobs panel](jobs.md). Files larger than 5 MiB go up in 8 MiB parts (multipart upload). An object with the same key in the bucket is replaced without asking.

object0 doesn't set a content type on the files it uploads, so the provider stores its default type; see [Sharing](sharing.md#what-the-recipient-sees) for what that means for links.

Dragging files from your file manager onto the file list doesn't upload them in this version: object0 can't read the dropped files' locations. Use **Upload** or **Upload Folder**.

## Downloading

- **A file** downloads to the `Downloads` folder in your home folder, under its own name. A file of that name already there is replaced.
- **A folder** asks where to save it, then downloads everything under it into a folder of the same name there, one job per file. Keys that would land outside that folder (such as ones containing `..`) are skipped.
- **Download as Archive** (in the **More** menu) packs the selected files and folders into one `.tar.gz` and asks where to save it. It is named after the current folder, or `<bucket>-export.tar.gz` at the top of a bucket.

## Details and keys

**Details** opens a panel with the file's full key, size, last-modified date, ETag and content type. **Copy Key** copies the full key to the clipboard.

## Creating folders

**Create Folder** makes an empty folder in the current location, by writing a zero-byte object whose key ends in `/`. A folder also appears on its own as soon as any file has a key under it.

## Renaming

Rename a file with `F2` or by double-clicking its name in the table, with **Rename** in its menu, or from the grid view's rename dialog. S3 can't rename in place: object0 copies the object to the new key, then deletes the old one.

Folders can't be renamed. In the table view, **Rename** on a folder does nothing. Avoid it in the grid view: there it moves only the folder's zero-byte marker object, to a file at the top of the bucket named what you typed, and leaves the folder's files where they are.

## Deleting

**Delete** in the toolbar asks you to confirm, then waits 5 seconds before deleting, with an **Undo** button in the notice. Starting another delete in that time deletes the first selection straight away.

**Delete** in an item's right-click menu deletes at once, with no confirmation and no undo.

Deleting a folder deletes only the folder's own marker object (the zero-byte `folder/` key, if there is one), not the files inside it. To empty a folder, open it, select its contents, and delete those.

Deleted objects are gone unless the bucket has versioning turned on at the provider.

## Copying and moving between buckets

**Copy to Bucket** and **Move to Bucket** (in an item's menu) open the transfer dialog; for several selected items, use **Transfer** in the **More** menu or **Transfer Selected** in the [command palette](keyboard-shortcuts.md#the-command-palette). Choose:

1. **Copy** or **Move**.
2. The destination profile, which can be a different provider.
3. The destination bucket.
4. Optionally a destination path, such as `backups/2026/`.

Each file keeps its key relative to the folder you are in, placed under the destination path. A selected folder is expanded to every file under it. Each file is one job.

Within one profile, the provider copies the file itself. Between profiles, object0 downloads each file to a temporary file on your computer and uploads it from there, so the data passes through your machine.

**Move** copies each file, then deletes the original once that file's copy has succeeded.

For keeping two locations in step rather than copying a selection once, see [Sync](sync.md).
