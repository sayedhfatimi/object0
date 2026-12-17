# Tray and window

This page explains object0's tray icon, what closing the window does, and how the window's title bar works on each system.

## The tray icon

object0 puts an icon in the system tray (the menu bar on macOS) while it runs. Right-click it for its menu, which has four items:

- **A status line**, which can't be selected: "No active sync rules", "Watching N rule(s)", "Syncing N rule(s)...", or "Paused (N rule(s))", followed by the number of rules in error, if any.
- **Open object0** shows the window and brings it to the front.
- **Pause All Syncing** while any live folder sync rule is watching or syncing; otherwise **Resume All Syncing**, which does nothing when no rule is paused. These act on every running rule, as **Pause All** and **Resume All** do in the live sync panel: see [Sync](sync.md#pausing-and-removing-rules).
- **Quit** stops every sync rule and exits object0.

Left-clicking the icon shows the window on macOS and Windows. On Linux, tray icons only offer their menu, so use **Open object0**.

Where the system shows a title beside tray icons, such as the macOS menu bar, it reads "object0", or "object0 • syncing" while a rule is syncing.

## Closing the window

What closing the window does depends on live folder sync:

- **No rule is running** (none set up, all disabled, or the vault is locked): object0 quits.
- **At least one enabled rule is running**, even one paused with **Pause All** or one stuck in error: the window hides and object0 keeps running in the tray, so syncing carries on. Bring it back with **Open object0**, and use **Quit** from the tray menu to exit.

Uploads, downloads and other [jobs](jobs.md) don't keep object0 running: if no sync rule is running, closing the window quits, and queued or running jobs are lost.

## Window controls on each system

- **macOS** keeps its own window buttons (close, minimise, full screen) at the top left, over object0's top bar.
- **Windows and Linux** draw object0's own title bar, with minimise, maximise (or restore) and close buttons at the top right. Drag the top bar to move the window, and double-click it to maximise or restore. On Linux, object0 also draws its own resize edges, so the window's edges can be dragged to resize it.

On Windows and Linux, the setup, unlock and recovery screens have a slim title bar of their own, so the window can be moved and closed there too.
