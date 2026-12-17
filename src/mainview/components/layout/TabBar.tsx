import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/app/Button";
import { IconBucket, IconXmark } from "@/lib/icons";
import { cn } from "@/lib/utils";
import { useTabStore } from "@/stores";

/*
 * A plain `role="tablist"` in Untitled UI's underline-tab styling rather
 * than the vendored react-aria Tabs: react-aria's TabList is a collection
 * that only renders `Tab` items, so the per-tab close button could only go
 * inside the tab (a button nested in a button). Here each close button stays
 * a sibling of its tab, as before.
 *
 * Keyboard behaviour follows the Base UI Tabs it replaces: roving focus
 * (only one tab is in the Tab order), Left/Right move focus with wrap-around
 * (also from a focused close button), Home/End jump to the ends, and
 * Enter/Space/click activate (manual activation; focusing a tab doesn't
 * select it).
 */
export function TabBar() {
  const tabs = useTabStore((s) => s.tabs);
  const activeTabId = useTabStore((s) => s.activeTabId);
  const setActiveTab = useTabStore((s) => s.setActiveTab);
  const removeTab = useTabStore((s) => s.removeTab);

  const listRef = useRef<HTMLDivElement>(null);
  // The tab holding the roving tab stop. Follows the active tab when the
  // selection changes while focus is outside the list.
  const [highlightedId, setHighlightedId] = useState<string | null>(
    activeTabId,
  );

  useEffect(() => {
    if (!activeTabId) return;
    if (listRef.current?.contains(document.activeElement)) return;
    setHighlightedId(activeTabId);
  }, [activeTabId]);

  if (tabs.length === 0) return null;

  const tabStopId = tabs.some((t) => t.id === highlightedId)
    ? highlightedId
    : (activeTabId ?? tabs[0]?.id);

  const focusTab = (index: number) => {
    const tab = tabs[index];
    if (!tab) return;
    setHighlightedId(tab.id);
    listRef.current
      ?.querySelector<HTMLElement>(`[data-tab-id="${CSS.escape(tab.id)}"]`)
      ?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    const current = tabs.findIndex((t) => t.id === tabStopId);
    const last = tabs.length - 1;
    let next: number;
    switch (event.key) {
      case "ArrowRight":
        next = current >= last ? 0 : current + 1;
        break;
      case "ArrowLeft":
        next = current <= 0 ? last : current - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = last;
        break;
      default:
        return;
    }
    if (next === current) return;
    event.preventDefault();
    focusTab(next);
  };

  return (
    <div className="flex items-center border-border border-b bg-card/30">
      <div
        ref={listRef}
        role="tablist"
        aria-orientation="horizontal"
        onKeyDown={handleKeyDown}
        className="flex w-full items-center justify-start overflow-x-auto overflow-y-hidden"
      >
        {tabs.map((tab) => {
          const label = tab.prefix
            ? `${tab.bucket}/${tab.prefix.split("/").filter(Boolean).pop()}`
            : tab.bucket;
          const isActive = tab.id === activeTabId;

          return (
            // Outer div groups the tab + close button; close is a sibling
            // of the tab — NOT nested inside it (avoids button-in-button).
            <div
              key={tab.id}
              className={cn(
                "group/tab relative flex max-w-52 shrink-0 items-center border-border border-r text-[11px] transition-colors",
                isActive
                  ? "bg-background text-brand-secondary"
                  : "bg-card/50 text-quaternary hover:bg-card hover:text-secondary",
              )}
            >
              <button
                type="button"
                role="tab"
                data-tab-id={tab.id}
                aria-selected={isActive}
                tabIndex={tab.id === tabStopId ? 0 : -1}
                title={`${tab.profileName} / ${tab.bucket}${tab.prefix ? `/${tab.prefix}` : ""}`}
                onClick={() => {
                  if (!isActive) setActiveTab(tab.id);
                }}
                onFocus={() => setHighlightedId(tab.id)}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-none px-3 py-2 font-medium text-[11px] outline-focus-ring focus-visible:outline-2 focus-visible:-outline-offset-2"
              >
                <IconBucket className="size-[11px] shrink-0" />
                <span className="truncate">{label}</span>
              </button>

              {/* Close button is a sibling, not nested inside the tab */}
              <Button
                variant="ghost"
                size="icon-xs"
                className={cn(
                  "mr-1.5 shrink-0 transition-opacity",
                  isActive
                    ? "opacity-75"
                    : "opacity-55 group-hover/tab:opacity-100",
                )}
                onClick={(e) => {
                  e.stopPropagation();
                  removeTab(tab.id);
                }}
                title="Close tab"
                aria-label={`Close tab ${label}`}
              >
                <IconXmark className="size-[11px]" />
              </Button>

              {/* Underline: brand for the active tab, a faint rule on hover */}
              <div
                className={cn(
                  "pointer-events-none absolute inset-x-0 -bottom-px h-0.5 transition-colors",
                  isActive
                    ? "bg-brand-solid"
                    : "bg-transparent group-hover/tab:bg-border",
                )}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
