import { useId } from "react";
import { Button } from "@/components/app/Button";
import { ColorThemeSwatch } from "@/components/app/ColorThemeSwatch";
import { Select, Switch } from "@/components/app/Controls";
import { SlideOver } from "@/components/app/Overlay";
import { ThemeModeGroup } from "@/components/app/ThemeModeGroup";
import { COLOR_THEMES, type ColorThemeId } from "@/lib/colorThemes";
import { CONCURRENCY_OPTIONS, PAGE_SIZES } from "@/lib/constants";
import { IconGear, IconSpinner, IconTrashCan, IconXmark } from "@/lib/icons";
import { rpcCall } from "@/lib/rpc-client";
import { useShareHistoryStore, useThemeStore, useUIStore } from "@/stores";
import { useKeychainStatus } from "./useKeychainStatus";

const COLOR_THEME_OPTIONS = COLOR_THEMES.map((theme) => ({
  value: theme.id,
  label: theme.name,
  leading: <ColorThemeSwatch theme={theme} />,
}));

export function SettingsPanel() {
  const settingsOpen = useUIStore((s) => s.settingsOpen);
  const setSettingsOpen = useUIStore((s) => s.setSettingsOpen);
  const colorTheme = useThemeStore((s) => s.colorTheme);
  const setColorTheme = useThemeStore((s) => s.setColorTheme);
  const ids = {
    colorTheme: useId(),
    view: useId(),
    pageSize: useId(),
    concurrency: useId(),
  };
  const viewMode = useUIStore((s) => s.viewMode);
  const setViewMode = useUIStore((s) => s.setViewMode);
  const pageSize = useUIStore((s) => s.pageSize);
  const setPageSize = useUIStore((s) => s.setPageSize);
  const desktopNotifications = useUIStore((s) => s.desktopNotifications);
  const setDesktopNotifications = useUIStore((s) => s.setDesktopNotifications);
  const persistShareHistory = useUIStore((s) => s.persistShareHistory);
  const setPersistShareHistory = useUIStore((s) => s.setPersistShareHistory);
  const jobConcurrency = useUIStore((s) => s.jobConcurrency);
  const setJobConcurrency = useUIStore((s) => s.setJobConcurrency);
  const clearShareHistory = useShareHistoryStore((s) => s.clearAll);
  const {
    hasStoredPassphrase,
    keychainAvailable,
    keychainBusy,
    keychainMessage,
    keychainError,
    keychainStatusText,
    keychainBadge,
    keychainBadgeClass,
    forgetStoredPassphrase,
  } = useKeychainStatus();

  return (
    <SlideOver
      open={settingsOpen}
      onClose={() => setSettingsOpen(false)}
      title="Settings"
      hideHeader
      showCloseButton={false}
      widthClass="w-[360px] max-w-none"
      bodyClassName="flex flex-col p-0 overflow-hidden"
    >
      {/* Header: Close comes first, so it takes focus on open as before. */}
      <div className="flex shrink-0 flex-row items-center justify-between gap-2 border-border border-b px-4 py-3">
        <div
          aria-hidden="true"
          className="flex min-w-0 items-center gap-2 font-semibold text-sm"
        >
          <IconGear className="size-4 shrink-0 text-foreground/60" />
          <span className="truncate">Settings</span>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-foreground/50 hover:text-foreground"
            onClick={() => setSettingsOpen(false)}
            title="Close"
          >
            <IconXmark className="size-4" />
          </Button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <div className="flex flex-col gap-6">
          {/* Appearance */}
          <section>
            <h4 className="mb-3 font-semibold text-foreground/50 text-xs uppercase tracking-wider">
              Appearance
            </h4>
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-2">
                <span className="text-sm">Theme</span>
                <ThemeModeGroup />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span id={ids.colorTheme} className="text-sm">
                  Colour Theme
                </span>
                <Select
                  value={colorTheme}
                  onValueChange={(v) => setColorTheme(v as ColorThemeId)}
                  size="sm"
                  className="w-40"
                  aria-labelledby={ids.colorTheme}
                  options={COLOR_THEME_OPTIONS}
                />
              </div>
              <div className="flex items-center justify-between">
                <span id={ids.view} className="text-sm">
                  Default View
                </span>
                <Select
                  value={viewMode}
                  onValueChange={(v) => setViewMode(v as "table" | "grid")}
                  size="sm"
                  className="w-32"
                  aria-labelledby={ids.view}
                  options={[
                    { value: "table", label: "Table" },
                    { value: "grid", label: "Grid" },
                  ]}
                />
              </div>
            </div>
          </section>

          {/* Browsing */}
          <section>
            <h4 className="mb-3 font-semibold text-foreground/50 text-xs uppercase tracking-wider">
              Browsing
            </h4>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <span id={ids.pageSize} className="text-sm">
                    Page Size
                  </span>
                  <p className="text-[10px] text-foreground/40">
                    Objects loaded per page
                  </p>
                </div>
                <Select
                  value={String(pageSize)}
                  onValueChange={(v) => setPageSize(Number(v))}
                  size="sm"
                  className="w-32"
                  aria-labelledby={ids.pageSize}
                  options={PAGE_SIZES.map((n) => ({
                    value: String(n),
                    label: String(n),
                  }))}
                />
              </div>
            </div>
          </section>

          {/* Notifications */}
          <section>
            <h4 className="mb-3 font-semibold text-foreground/50 text-xs uppercase tracking-wider">
              Notifications
            </h4>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm">Desktop Notifications</span>
                  <p className="text-[10px] text-foreground/40">
                    Notify when jobs complete
                  </p>
                </div>
                <Switch
                  checked={desktopNotifications}
                  onCheckedChange={setDesktopNotifications}
                  aria-label="Desktop Notifications"
                />
              </div>
            </div>
          </section>

          {/* Privacy */}
          <section>
            <h4 className="mb-3 font-semibold text-foreground/50 text-xs uppercase tracking-wider">
              Privacy
            </h4>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm">Persist Share History</span>
                  <p className="text-[10px] text-foreground/40">
                    Save generated share URLs locally between app restarts
                  </p>
                </div>
                <Switch
                  aria-label="Persist Share History"
                  checked={persistShareHistory}
                  onCheckedChange={(enabled) => {
                    setPersistShareHistory(enabled);
                    if (!enabled) clearShareHistory();
                  }}
                />
              </div>
            </div>
          </section>

          {/* Transfers */}
          <section>
            <h4 className="mb-3 font-semibold text-foreground/50 text-xs uppercase tracking-wider">
              Transfers
            </h4>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <span id={ids.concurrency} className="text-sm">
                    Concurrent Jobs
                  </span>
                  <p className="text-[10px] text-foreground/40">
                    Max parallel transfers (default 3)
                  </p>
                </div>
                <Select
                  value={String(jobConcurrency)}
                  onValueChange={(v) => {
                    const n = Number(v);
                    setJobConcurrency(n);
                    rpcCall("jobs:set-concurrency", { concurrency: n });
                  }}
                  size="sm"
                  className="w-32"
                  aria-labelledby={ids.concurrency}
                  options={CONCURRENCY_OPTIONS.map((n) => ({
                    value: String(n),
                    label: String(n),
                  }))}
                />
              </div>
            </div>
          </section>

          {/* Vault */}
          <section>
            <h4 className="mb-3 font-semibold text-foreground/50 text-xs uppercase tracking-wider">
              Vault
            </h4>
            <div className="flex flex-col gap-3">
              <div className="space-y-2 rounded-md border border-border/70 bg-card/35 p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-sm">Stored Passphrase</span>
                    <p className="text-[10px] text-foreground/40">
                      {keychainStatusText}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-1.5 py-px text-[9px] ${keychainBadgeClass}`}
                  >
                    {keychainBadge.label}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="xs"
                    className="w-full"
                    disabled={
                      keychainBusy ||
                      keychainAvailable === false ||
                      hasStoredPassphrase === null ||
                      !hasStoredPassphrase
                    }
                    onClick={forgetStoredPassphrase}
                  >
                    {keychainBusy ? (
                      <IconSpinner className="size-3.5 animate-spin" />
                    ) : (
                      <>
                        <IconTrashCan className="size-3.5" />
                        Forget Stored Passphrase
                      </>
                    )}
                  </Button>
                </div>
                <p className="text-[10px] text-foreground/35">
                  Removes the saved passphrase from your OS keychain.
                </p>

                {keychainMessage && (
                  <p className="text-[10px] text-success">{keychainMessage}</p>
                )}
                {keychainError && (
                  <p className="text-[10px] text-destructive">
                    {keychainError}
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </SlideOver>
  );
}
