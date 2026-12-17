import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/app/Command";
import {
  cycleThemeItem,
  getColorTheme,
  onlyVariantNote,
} from "@/lib/colorThemes";
import { colorThemeCommands, modeCommands } from "@/lib/commandPalette";
import {
  IconArrowRightArrowLeft,
  IconArrowsRotate,
  IconBarsProgress,
  IconClockRotateLeft,
  IconCloudArrowDown,
  IconCloudArrowUp,
  IconCodeCompare,
  type IconComponent,
  IconFolder,
  IconFolderOpen,
  IconFolderPlus,
  IconGear,
  IconGrip,
  IconLock,
  IconMagnifyingGlass,
  IconMonitor,
  IconMoon,
  IconPalette,
  IconRotate,
  IconShareNodes,
  IconSidebar,
  IconSun,
  IconTableList,
  IconTrashCan,
} from "@/lib/icons";
import {
  dispatchObjectToolbarEvent,
  OBJECT_TOOLBAR_EVENTS,
} from "@/lib/object-toolbar-events";
import {
  useBucketStore,
  useObjectStore,
  useProfileStore,
  useThemeStore,
  useUIStore,
  useVaultStore,
} from "@/stores";

interface PaletteCommand {
  id: string;
  label: string;
  Icon: IconComponent;
  section: string;
  shortcut?: string;
  /** Shown at the right and searched ("Current"). */
  hint?: string;
  /** Shown in place of the hint and not searched (why it's disabled). */
  note?: string;
  disabled?: boolean;
  action: () => void;
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);

  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const setJobPanelOpen = useUIStore((s) => s.setJobPanelOpen);
  const jobPanelOpen = useUIStore((s) => s.jobPanelOpen);
  const setShareHistoryOpen = useUIStore((s) => s.setShareHistoryOpen);
  const shareHistoryOpen = useUIStore((s) => s.shareHistoryOpen);
  const setSettingsOpen = useUIStore((s) => s.setSettingsOpen);
  const settingsOpen = useUIStore((s) => s.settingsOpen);
  const openSyncChooser = useUIStore((s) => s.openSyncChooser);
  const setFolderSyncPanelOpen = useUIStore((s) => s.setFolderSyncPanelOpen);
  const folderSyncPanelOpen = useUIStore((s) => s.folderSyncPanelOpen);
  const setViewMode = useUIStore((s) => s.setViewMode);
  const themeMode = useThemeStore((s) => s.theme);
  const setThemeMode = useThemeStore((s) => s.setTheme);
  const colorTheme = useThemeStore((s) => s.colorTheme);
  const setColorTheme = useThemeStore((s) => s.setColorTheme);
  const cycleTheme = useThemeStore((s) => s.toggle);
  const lock = useVaultStore((s) => s.lock);
  const activeProfile = useProfileStore((s) => s.activeProfile);
  const activeProfileId = useProfileStore((s) => s.activeProfileId);
  const bucket = useBucketStore((s) => s.selectedBucket);
  const selectedKeys = useObjectStore((s) => s.selectedKeys);
  const selectedCount = selectedKeys.size;
  const shareableSelection =
    selectedCount === 1 && !Array.from(selectedKeys)[0]?.endsWith("/");

  const commands: PaletteCommand[] = useMemo(() => {
    const baseCommands: PaletteCommand[] = [
      {
        id: "toggle-sidebar",
        label: "Toggle Sidebar",
        Icon: IconSidebar,
        section: "View",
        shortcut: "Ctrl+B",
        action: toggleSidebar,
      },
      {
        id: "toggle-jobs",
        label: jobPanelOpen ? "Hide Job Panel" : "Show Job Panel",
        Icon: IconBarsProgress,
        section: "View",
        shortcut: "Ctrl+J",
        action: () => setJobPanelOpen(!jobPanelOpen),
      },
      {
        id: "toggle-share-history",
        label: shareHistoryOpen ? "Hide Share History" : "Show Share History",
        Icon: IconClockRotateLeft,
        section: "View",
        action: () => setShareHistoryOpen(!shareHistoryOpen),
      },
      {
        id: "view-table",
        label: "Switch to Table View",
        Icon: IconTableList,
        section: "View",
        action: () => setViewMode("table"),
      },
      {
        id: "view-grid",
        label: "Switch to Grid View",
        Icon: IconGrip,
        section: "View",
        action: () => setViewMode("grid"),
      },
      {
        id: "open-settings",
        label: settingsOpen ? "Close Settings" : "Open Settings",
        Icon: IconGear,
        section: "App",
        action: () => setSettingsOpen(!settingsOpen),
      },
      {
        id: "lock-vault",
        label: "Lock Vault",
        Icon: IconLock,
        section: "App",
        action: lock,
      },
      {
        id: "toggle-live-folder-sync",
        label: folderSyncPanelOpen
          ? "Hide Live Folder Sync"
          : "Show Live Folder Sync",
        Icon: IconFolderOpen,
        section: "Sync",
        action: () => setFolderSyncPanelOpen(!folderSyncPanelOpen),
      },
      {
        id: "choose-sync-type",
        label: "Choose Sync Type",
        Icon: IconCodeCompare,
        section: "Sync",
        action: openSyncChooser,
      },
    ];

    // FleetDeck's theme commands: the three modes (disabled, with a note,
    // under a single-variant colour theme) and every colour theme.
    const note = onlyVariantNote(getColorTheme(colorTheme));
    // Ctrl+\ in the palette: System → Light → Dark, FleetDeck's cycle.
    const cycle = cycleThemeItem(themeMode, getColorTheme(colorTheme));
    baseCommands.push({
      id: "theme-cycle",
      label: "Cycle Theme Mode",
      Icon: IconMonitor,
      section: "Theme",
      shortcut: "Ctrl+\\",
      hint: cycle.disabled ? undefined : cycle.addon,
      note: cycle.disabled ? (note ?? undefined) : undefined,
      disabled: cycle.disabled,
      action: cycleTheme,
    });
    const MODE_ICONS = {
      system: IconMonitor,
      light: IconSun,
      dark: IconMoon,
    } as const;
    for (const cmd of modeCommands(note)) {
      baseCommands.push({
        id: cmd.id,
        label: cmd.label,
        Icon: MODE_ICONS[cmd.mode],
        section: "Theme",
        hint: cmd.mode === themeMode ? "Current" : undefined,
        note: cmd.note,
        disabled: cmd.disabled,
        action: () => setThemeMode(cmd.mode),
      });
    }
    for (const cmd of colorThemeCommands(colorTheme)) {
      baseCommands.push({
        id: cmd.id,
        label: cmd.label,
        Icon: IconPalette,
        section: "Theme",
        hint: cmd.hint,
        action: () => setColorTheme(cmd.themeId),
      });
    }

    if (!activeProfileId || !bucket) {
      return baseCommands;
    }

    const objectCommands: PaletteCommand[] = [
      {
        id: "obj-search",
        label: "Search Objects",
        Icon: IconMagnifyingGlass,
        section: "Objects",
        shortcut: "Ctrl+F",
        action: () =>
          dispatchObjectToolbarEvent(OBJECT_TOOLBAR_EVENTS.OPEN_SEARCH),
      },
      {
        id: "obj-refresh",
        label: "Refresh Objects",
        Icon: IconArrowsRotate,
        section: "Objects",
        action: () =>
          dispatchObjectToolbarEvent(OBJECT_TOOLBAR_EVENTS.REFRESH_OBJECTS),
      },
      {
        id: "obj-upload-files",
        label: "Upload Files",
        Icon: IconCloudArrowUp,
        section: "Objects",
        action: () =>
          dispatchObjectToolbarEvent(OBJECT_TOOLBAR_EVENTS.UPLOAD_FILES),
      },
      {
        id: "obj-upload-folder",
        label: "Upload Folder",
        Icon: IconFolderPlus,
        section: "Objects",
        action: () =>
          dispatchObjectToolbarEvent(OBJECT_TOOLBAR_EVENTS.UPLOAD_FOLDER),
      },
      {
        id: "obj-new-folder",
        label: "Create Folder",
        Icon: IconFolder,
        section: "Objects",
        action: () =>
          dispatchObjectToolbarEvent(OBJECT_TOOLBAR_EVENTS.NEW_FOLDER),
      },
      {
        id: "obj-sync",
        label: "Open Sync (Default)",
        Icon: IconRotate,
        section: "Objects",
        action: () =>
          dispatchObjectToolbarEvent(OBJECT_TOOLBAR_EVENTS.OPEN_SYNC),
      },
    ];

    if (selectedCount > 0) {
      objectCommands.push(
        {
          id: "obj-download-selection",
          label: `Download Selected (${selectedCount})`,
          Icon: IconCloudArrowDown,
          section: "Objects",
          action: () =>
            dispatchObjectToolbarEvent(
              OBJECT_TOOLBAR_EVENTS.DOWNLOAD_SELECTION,
            ),
        },
        {
          id: "obj-transfer-selection",
          label: `Transfer Selected (${selectedCount})`,
          Icon: IconArrowRightArrowLeft,
          section: "Objects",
          action: () =>
            dispatchObjectToolbarEvent(OBJECT_TOOLBAR_EVENTS.OPEN_TRANSFER),
        },
        {
          id: "obj-delete-selection",
          label: `Delete Selected (${selectedCount})`,
          Icon: IconTrashCan,
          section: "Objects",
          action: () =>
            dispatchObjectToolbarEvent(OBJECT_TOOLBAR_EVENTS.DELETE_SELECTION),
        },
      );
    }

    if (shareableSelection) {
      objectCommands.push({
        id: "obj-share-selection",
        label: "Share Selected File",
        Icon: IconShareNodes,
        section: "Objects",
        action: () =>
          dispatchObjectToolbarEvent(OBJECT_TOOLBAR_EVENTS.SHARE_SELECTION),
      });
    }

    return [...baseCommands, ...objectCommands];
  }, [
    themeMode,
    setThemeMode,
    colorTheme,
    setColorTheme,
    cycleTheme,
    toggleSidebar,
    jobPanelOpen,
    setJobPanelOpen,
    shareHistoryOpen,
    setShareHistoryOpen,
    setViewMode,
    lock,
    settingsOpen,
    setSettingsOpen,
    openSyncChooser,
    setFolderSyncPanelOpen,
    folderSyncPanelOpen,
    activeProfileId,
    bucket,
    selectedCount,
    shareableSelection,
  ]);

  const execute = useCallback((cmd: PaletteCommand) => {
    setOpen(false);
    cmd.action();
  }, []);

  // Global shortcut to open
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // Group commands by section for rendering
  // cmdk owns filtering + hides empty groups; we pass all sections unfiltered.
  const sections = useMemo(() => {
    const map = new Map<string, PaletteCommand[]>();
    for (const cmd of commands) {
      const list = map.get(cmd.section) ?? [];
      list.push(cmd);
      map.set(cmd.section, list);
    }
    return map;
  }, [commands]);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <Command>
        <CommandInput placeholder="Type a command…" />
        <CommandList>
          <CommandEmpty>No matching commands</CommandEmpty>
          {Array.from(sections.entries()).map(([section, cmds]) => (
            <CommandGroup key={section} heading={section}>
              {cmds.map((cmd) => (
                <CommandItem
                  key={cmd.id}
                  value={`${cmd.section} ${cmd.label}${cmd.hint ? ` ${cmd.hint}` : ""}`}
                  disabled={cmd.disabled}
                  onSelect={() => execute(cmd)}
                >
                  <cmd.Icon className="size-4" />
                  <span className="flex-1">{cmd.label}</span>
                  {(cmd.note ?? cmd.hint) && (
                    <span className="text-xs text-muted-foreground group-data-[selected=true]/command-item:text-sidebar-accent-foreground">
                      {cmd.note ?? cmd.hint}
                    </span>
                  )}
                  {cmd.shortcut && (
                    <CommandShortcut>{cmd.shortcut}</CommandShortcut>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
        {activeProfile && bucket && (
          <div className="border-t px-3 py-2 text-[11px] text-muted-foreground">
            {`${activeProfile.name} / ${bucket}`}
          </div>
        )}
      </Command>
    </CommandDialog>
  );
}
