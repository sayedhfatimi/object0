import { getCurrentWindow } from "@tauri-apps/api/window";
import { lazy, Suspense } from "react";
import { Button } from "@/components/app/Button";
import { Popover } from "@/components/app/Popover";
import { Badge } from "@/components/base/badges/badges";
import {
  IconClockRotateLeft,
  IconFolderOpen,
  IconGear,
  IconListCheck,
  IconMoon,
  IconSun,
} from "@/lib/icons";
import { cn } from "@/lib/utils";
import {
  useBucketStore,
  useFolderSyncStore,
  useJobStore,
  useProfileStore,
  useResolvedTheme,
  useShareHistoryStore,
  useThemeStore,
  useUIStore,
} from "@/stores";
import { ObjectBreadcrumb } from "../objects/ObjectBreadcrumb";
import { ObjectToolbar } from "../objects/ObjectToolbar";
import { KeyboardShortcutsDialog } from "./KeyboardShortcutsDialog";
import { WindowControls } from "./WindowControls";

const JobPanel = lazy(() =>
  import("../jobs/JobPanel").then((m) => ({ default: m.JobPanel })),
);

/** Count badge pinned to the top-right corner of a title-bar icon button. */
const TOPBAR_BADGE =
  "absolute -top-1 -right-1 h-4 min-w-4 justify-center px-1 py-0 text-[10px] leading-none tabular-nums";

export function TopBar() {
  const activeProfile = useProfileStore((s) => s.activeProfile);
  const bucket = useBucketStore((s) => s.selectedBucket);
  const toggleTheme = useThemeStore((s) => s.toggle);
  const theme = useResolvedTheme();
  const jobPanelOpen = useUIStore((s) => s.jobPanelOpen);
  const setJobPanelOpen = useUIStore((s) => s.setJobPanelOpen);
  const jobs = useJobStore((s) => s.jobs);
  const activeJobCount = jobs.filter(
    (j) => j.status === "running" || j.status === "queued",
  ).length;

  const shareHistoryOpen = useUIStore((s) => s.shareHistoryOpen);
  const setShareHistoryOpen = useUIStore((s) => s.setShareHistoryOpen);
  const shareHistoryCount = useShareHistoryStore((s) => s.entries.length);
  const folderSyncPanelOpen = useUIStore((s) => s.folderSyncPanelOpen);
  const setFolderSyncPanelOpen = useUIStore((s) => s.setFolderSyncPanelOpen);
  const syncingCount = useFolderSyncStore((s) => s.getSyncingCount);
  const activeCount = useFolderSyncStore((s) => s.getActiveCount);
  const settingsOpen = useUIStore((s) => s.settingsOpen);
  const setSettingsOpen = useUIStore((s) => s.setSettingsOpen);
  const platform = useUIStore((s) => s.platform);

  return (
    // Custom title bar. `data-tauri-drag-region` makes the empty surface
    // draggable on all platforms (unlike the `-webkit-app-region` CSS, which
    // does not work on Linux/WebKitGTK). Interactive children are separate
    // pointer targets, so they don't drag.
    // biome-ignore lint/a11y/noStaticElementInteractions: window title-bar drag/maximize chrome, not content
    <div
      data-tauri-drag-region
      className="flex flex-col border-border border-b bg-card/50"
      onDoubleClick={(e) => {
        // macOS/Windows get native double-click-to-maximize from the drag
        // region; Linux needs an explicit handler. Only fire on the drag
        // surface itself, never on a child control.
        if (platform !== "linux") return;
        if (!(e.target as HTMLElement).hasAttribute("data-tauri-drag-region")) {
          return;
        }
        getCurrentWindow().toggleMaximize();
      }}
    >
      {/* Top row: breadcrumb + global actions */}
      <div data-tauri-drag-region className="flex items-center gap-2 px-3 py-2">
        <div
          className={cn(
            "group/breadcrumb flex min-w-0 items-center",
            // Clear the native macOS traffic lights, which float over the bar.
            platform === "macos" && "pl-[72px]",
          )}
        >
          {activeProfile && bucket ? (
            <ObjectBreadcrumb
              profileName={activeProfile.name}
              bucket={bucket}
            />
          ) : (
            <span className="text-foreground/40 text-sm">
              {activeProfile ? "Select a bucket" : "Select a profile to begin"}
            </span>
          )}
        </div>

        {/* Dedicated drag surface: a plain spacer with nothing layered on top,
            so the whole middle of the title bar reliably drags the window
            (the breadcrumb's own nav elements aren't drag targets). */}
        <div data-tauri-drag-region className="h-7 flex-1 self-stretch" />

        <Button
          variant="ghost"
          size="icon-sm"
          className="no-drag"
          onClick={toggleTheme}
          title="Toggle Theme (Ctrl+\\)"
          aria-label="Toggle theme"
        >
          {theme === "dark" ? (
            <IconSun className="size-4" />
          ) : (
            <IconMoon className="size-4" />
          )}
        </Button>

        <div className="no-drag relative">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setShareHistoryOpen(!shareHistoryOpen)}
            title="Share History"
            aria-label="Toggle share history"
          >
            <IconClockRotateLeft className="size-4" />
          </Button>
          {shareHistoryCount > 0 && (
            <Badge
              type="pill-color"
              size="sm"
              color="gray"
              className={TOPBAR_BADGE}
            >
              {shareHistoryCount}
            </Badge>
          )}
        </div>

        <div className="no-drag relative">
          <Popover
            open={jobPanelOpen}
            onOpenChange={setJobPanelOpen}
            placement="bottom end"
            offset={8}
            className="flex w-[400px] flex-col gap-0 overflow-hidden p-0"
            aria-label="Jobs"
            trigger={
              <Button
                variant="ghost"
                size="icon-sm"
                title="Toggle Jobs Panel (Ctrl+J)"
                aria-label="Toggle jobs panel"
              >
                <IconListCheck className="size-4" />
              </Button>
            }
          >
            <Suspense fallback={null}>
              <JobPanel />
            </Suspense>
          </Popover>
          {activeJobCount > 0 && (
            <Badge
              type="pill-color"
              size="sm"
              color="blue"
              className={cn(
                TOPBAR_BADGE,
                "bg-info text-info-foreground ring-transparent",
              )}
            >
              {activeJobCount}
            </Badge>
          )}
        </div>

        <div className="no-drag relative">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setFolderSyncPanelOpen(!folderSyncPanelOpen)}
            title="Live Folder Sync (continuous local <-> bucket)"
            aria-label="Toggle live folder sync panel"
          >
            <IconFolderOpen
              className={`size-4 ${syncingCount() > 0 ? "text-info" : ""}`}
            />
          </Button>
          {activeCount() > 0 && (
            <Badge
              type="pill-color"
              size="sm"
              color="success"
              className={cn(
                TOPBAR_BADGE,
                "bg-success text-success-foreground ring-transparent",
              )}
            >
              {activeCount()}
            </Badge>
          )}
        </div>

        <KeyboardShortcutsDialog />

        <Button
          variant="ghost"
          size="icon-sm"
          className="no-drag"
          onClick={() => setSettingsOpen(!settingsOpen)}
          title="Settings (Ctrl+,)"
          aria-label="Toggle settings panel"
        >
          <IconGear className="size-4" />
        </Button>

        {/* Custom min/maximize/close controls — Windows & Linux only; macOS
            uses its native traffic lights. */}
        {platform && platform !== "macos" && <WindowControls />}
      </div>

      {/* Toolbar row (when viewing objects) */}
      {activeProfile && bucket && <ObjectToolbar />}
    </div>
  );
}
