"use client";

import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useRef,
  useState,
} from "react";
import type { Key, PopoverProps } from "react-aria-components";
import { cx } from "@/utils/cx";
import { Dropdown } from "./dropdown";

export type ContextMenuPoint = {
  x: number;
  y: number;
};

/**
 * Stateful hook powering Untitled UI's Context Menu pattern:
 * right-click (`onContextMenu`) or keyboard (`ContextMenu` / `Shift+F10`) opens
 * a cursor-anchored React Aria `Dropdown.Popover` + `Dropdown.Menu`.
 *
 * Works seamlessly on table rows (`<tr>`) where wrapping in a `<div>` is invalid HTML.
 */
export function useContextMenu<T = void>() {
  const [state, setState] = useState<{
    open: boolean;
    point: ContextMenuPoint;
    data: T | null;
  }>({
    open: false,
    point: { x: 0, y: 0 },
    data: null,
  });

  const anchorRef = useRef<HTMLDivElement>(null);

  const openAt = useCallback((x: number, y: number, data: T) => {
    setState({ open: true, point: { x, y }, data });
  }, []);

  const close = useCallback(() => {
    setState((prev) => (prev.open ? { ...prev, open: false } : prev));
  }, []);

  const getTriggerProps = useCallback(
    (data: T) => ({
      onContextMenu: (event: MouseEvent<HTMLElement>) => {
        event.preventDefault();
        event.stopPropagation();
        openAt(event.clientX, event.clientY, data);
      },
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        if (
          event.key === "ContextMenu" ||
          (event.shiftKey && event.key === "F10")
        ) {
          event.preventDefault();
          const rect = event.currentTarget.getBoundingClientRect();
          openAt(rect.left + Math.min(rect.width / 2, 120), rect.bottom, data);
        }
      },
    }),
    [openAt],
  );

  return {
    isOpen: state.open,
    point: state.point,
    data: state.data,
    anchorRef,
    openAt,
    close,
    setOpen: (open: boolean) => setState((prev) => ({ ...prev, open })),
    getTriggerProps,
  };
}

export interface ContextMenuOverlayProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  point: ContextMenuPoint;
  anchorRef: React.RefObject<HTMLDivElement | null>;
  ariaLabel?: string;
  onAction?: (key: Key) => void;
  className?: string;
  popoverProps?: Omit<
    PopoverProps,
    "isOpen" | "onOpenChange" | "triggerRef" | "children"
  >;
  children: ReactNode;
}

/**
 * Cursor-positioned Untitled UI Context Menu built directly on official
 * `Dropdown.Popover` and `Dropdown.Menu`.
 */
export function ContextMenuOverlay({
  isOpen,
  onOpenChange,
  point,
  anchorRef,
  ariaLabel = "Context menu",
  onAction,
  className,
  popoverProps,
  children,
}: ContextMenuOverlayProps) {
  return (
    <>
      <div
        ref={anchorRef}
        aria-hidden="true"
        className="pointer-events-none fixed z-[80] size-0"
        style={{ left: point.x, top: point.y }}
      />
      <Dropdown.Popover
        {...popoverProps}
        triggerRef={anchorRef}
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        placement="bottom start"
        offset={2}
        className={cx("z-[80] w-60", className)}
      >
        <Dropdown.Menu
          aria-label={ariaLabel}
          // object0: focus the first item on open, so arrow keys work at once
          // (as the Base UI context menus did).
          autoFocus="first"
          onAction={(key) => {
            onAction?.(key);
            onOpenChange(false);
          }}
        >
          {children}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </>
  );
}

/**
 * Convenience wrapper for block elements (cards, panels) that renders its own
 * right-click / Shift+F10 surface alongside an Untitled UI Context Menu.
 */
export function ContextMenu({
  children,
  menu,
  ariaLabel = "Context menu",
  onAction,
  className,
}: {
  children: ReactNode;
  menu: ReactNode;
  ariaLabel?: string;
  onAction?: (key: Key) => void;
  className?: string;
}) {
  const ctx = useContextMenu<undefined>();
  return (
    <>
      <div {...ctx.getTriggerProps(undefined)} className={className}>
        {children}
      </div>
      <ContextMenuOverlay
        isOpen={ctx.isOpen}
        onOpenChange={ctx.setOpen}
        point={ctx.point}
        anchorRef={ctx.anchorRef}
        ariaLabel={ariaLabel}
        onAction={onAction}
      >
        {menu}
      </ContextMenuOverlay>
    </>
  );
}

export { Dropdown };
