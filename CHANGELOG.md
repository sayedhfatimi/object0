# Changelog

Entries before 2.0.0 were written in December 2026 from each version's release notes and commits.

## 2.0.0 — 2026-12-17

### Added

- A System theme mode beside Light and Dark. System follows your computer's light or dark setting as it changes, and new installations start on it. Switch modes with the System / Light / Dark buttons in the top bar, in Settings, with `Ctrl+\` (which steps through the three), or from the command palette ("Theme: Follow OS System", "Theme: Light Mode", "Theme: Dark Mode"). On macOS the window frame follows too.
- Colour themes: besides object0's own Valeon, the default, Settings and the command palette offer Dracula, Nord, Gruvbox, One Dark Pro, GitHub, Solarized, Ayu, Catppuccin and Everforest, each in light and dark except Nord and One Dark Pro, which are dark only. While one of those two is chosen the mode controls are disabled, with a note saying why. The page is drawn in your choice from the start, without a flash of the default.
- Updates on macOS. The app installed on your startup disk, for example in Applications, downloads each new version in the background and installs it when you select **Update to v*X.Y.Z***, starting with the first release after 2.0.0. No 1.x copy on macOS is offered 2.0, so download it by hand once: get the `.dmg` and drag object0 into Applications.
- On macOS, copies that can't update themselves (the standalone binary, and an app run from its disk image, from another disk or from a temporary read-only location) say when a new version is out, with a notice to download it from GitHub Releases or move object0 to Applications. They never download the update.
- New documentation, written for object0.dev, covering everything from installing to sync, sharing, shortcuts and updates. It replaces the user guide.

### Changed

- object0's interface is rebuilt on Untitled UI, with the Valeon look: a new palette, themed scrollbars, and background particles in the colour theme's own colour.
- object0 has a new logo, used for the app icons, the favicons, the README and the setup and unlock screens.
- If you used 1.x and never changed the theme, object0 normally stays dark, as it was; a light or dark choice you made in 1.x carries over.
- Copies installed from a `.deb` or `.rpm`, including the AUR's `object0-bin`, no longer offer an update they can't install. They tell you a new version is out; install it as you installed this one (the AUR's `object0-bin` updates through your AUR helper).
- The standalone binaries for Linux and Windows no longer download or install updates. They show a notice that a new version is out, to download from GitHub Releases.
- Release builds always check updates against the signing key built into the app and fetch them from GitHub. The `OBJECT0_UPDATER_PUBKEY` and `OBJECT0_UPDATER_ENDPOINTS` environment variables now work only in debug builds; a release build ignores them and prints a warning naming them. The app's window no longer has direct access to the updater: it can only ask object0, which applies these rules.

### Fixed

- Live folder sync no longer deletes the bucket's copies of your files when a rule's local folder is missing, empty or unreadable, for example on a drive that isn't mounted. A rule that has synced files before waits instead, deletes nothing, shows an error saying why, and resumes by itself once the folder or its files are back.
- Live folder sync no longer deletes your local files when the bucket holds none of a rule's synced files, for example after it was emptied or its files were moved out of the rule's prefix, or when the profile now points at another account or endpoint. The rule waits, showing an error, until they are back.
- When some folders inside a synced folder can't be opened, live folder sync keeps the bucket copies of the files in them instead of deleting them, syncs the rest, and says so on the rule.
- Changing a live sync rule's folder, profile, bucket, prefix or direction no longer deletes files on either side. The rule forgets what it synced and starts afresh, as a new rule does: its first pass deletes nothing, and files on both sides whose sizes differ go to its conflict resolution.
- Downloads can no longer be saved outside your Downloads folder or the folder you chose; names taken from object keys are cleaned of folder separators, `..`, control characters and names Windows reserves.
- On Windows, downloading a single file reaches your Downloads folder without a `HOME` environment variable set.
- A file or folder download that can't start shows the reason instead of "Unknown error" (Download as Archive still shows "Archive failed: Unknown error", also when you cancel its save dialog), and the notice for a single file names it as it was saved.
- Downloading a folder that holds only empty-folder markers says "Folder is empty", and cancelling the folder picker no longer shows "Unknown error".
- When the provider cuts a full bucket listing short without a way to continue (for a folder download, an archive, copying or moving folders between buckets, object sync or live sync), object0 now fails with an error instead of listing from the top again and again.

## 1.5.0 — 2026-06-23

### Changed

- object0 draws its own title bar. On Windows and Linux it has its own minimise, maximise and close buttons, and on Linux the window can be resized from its edges. On macOS the system's window buttons stay, over object0's bar. The setup, unlock and loading screens have a bar you can drag the window by.

## 1.4.0 — 2026-06-23

### Added

- A user guide, linked from the README.

### Changed

- The keyboard shortcuts list moved out of Settings into its own dialog, opened from the top bar.
- Search (`Ctrl+F`) opens a list of the items in the current view: choose a folder to open it or a file to see its details, or filter the view, shown as a chip you can remove.
- Adding or editing a profile happens in a dialog with Connection and Credentials sections.
- The jobs panel opens as a popover from the top bar instead of a side panel, so the rest of the window stays usable.
- Right-clicking no longer shows the web view's own menu (reload, inspect and so on); text fields keep cut, copy and paste.
- The background particles show faintly through the file list, and on the unlock screen while it loads.
- In the grid view, folder and file tiles are the same height, and long names are cut short instead of overlapping.
- The collapsed sidebar shows the buckets as icons, with tooltips.

### Fixed

- Downloading a folder no longer writes outside the folder you chose when a bucket holds keys such as `../name` or absolute paths; such keys are skipped. Keys with backslashes, and Windows drive paths, are also refused when downloading a folder, building an archive, and in live folder sync.
- Live folder sync no longer treats a remote file with an unreadable modification time as dating from 1970, which could make "newer wins" overwrite the newer copy; it reports a conflict instead.
- Job history, favourites and live sync rules are saved safely, so several jobs finishing at once can no longer leave one of these files half-written and lost.
- Cancelling the upload file or folder picker no longer reports "Upload failed".
- Switching quickly between buckets or tabs no longer shows the previous bucket's files.
- Dialogs are no longer blurry under fractional display scaling.
- The status bar no longer runs under the sidebar.
- The tray menu no longer shows a live folder sync as paused after it has resumed.
- Rows in the file table highlight on hover again, and favourites in the sidebar show their pin star clearly.

### Removed

- The sidebar can no longer be resized by dragging its edge.

## 1.3.1 — 2026-06-22

1.3.0 was tagged but never released, so this is the first release with its changes.

### Fixed

- The release builds again: the Tauri version in the app now matches the version of its interface library.

## 1.3.0 — 2026-06-22

### Changed

- object0's interface is rebuilt on shadcn/ui (Base UI) with Lucide icons, replacing daisyUI and Font Awesome, in a new blue and cyan palette with an animated particle background.
- Your light or dark choice carries over.
- Some interface animations are gone.

## 1.2.0 — 2026-02-21

### Added

- **Persist Share History** in Settings, off by default. Share history is recorded only while it is on; turning it off, or updating to 1.2.0 with it off, clears the history.
- Live folder sync shows its conflicts: a count, the recent conflicts in the panel, and **Clear conflicts**. A file in conflict is listed once, and at most 200 are kept.
- object0 is published to the AUR as `object0-bin`.

### Changed

- The app's window runs under a content security policy.
- Secondary panels load when first opened, so object0 starts faster.

### Fixed

- **Page Size** in Settings now sets how many objects each page lists.
- Editing a profile without re-entering its keys keeps the stored keys instead of clearing them.

## 1.1.0 — 2026-02-11

### Added

- object0, a desktop S3 bucket manager for macOS, Linux and Windows, built on Tauri.
- Profiles for AWS S3, Cloudflare R2, DigitalOcean Spaces, MinIO, Backblaze B2 and other S3-compatible providers, kept in a vault encrypted with AES-256-GCM and unlocked with a passphrase, which the OS keychain can remember, or with a recovery key. A connection test and a default bucket per profile.
- A file browser with table and grid views, breadcrumbs, tabs and favourites, multi-select, details, rename, delete and new folders.
- Uploads and downloads of files and folders, archive downloads, and copies and moves between buckets and profiles, run as jobs in a queue with progress, speed, time left, cancelling and a saved history.
- Bucket-to-bucket sync with a preview, and live folder sync rules that run in the background, with a tray icon.
- Time-limited share links with QR codes and a share history.
- A light and a dark theme, a command palette, keyboard shortcuts and notifications.
- Updates for the AppImage, the `.deb` and `.rpm` packages and the Windows installers, downloaded in the background, checked against a signing key, and installed when you select **Update to v*X.Y.Z***.
