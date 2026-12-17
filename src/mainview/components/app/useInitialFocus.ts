import { type RefObject, useLayoutEffect } from "react";

const TABBABLE = [
  "input:not([disabled]):not([type=hidden])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "button:not([disabled])",
  "a[href]",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/**
 * Focuses the first tabbable element inside `ref` once an overlay opens, as
 * Base UI's dialogs did; react-aria's Dialog focuses the dialog element
 * itself. Runs after react-aria's own focus. An element that took focus
 * inside before that (an `autoFocus` field) gets it back, as Base UI kept it.
 */
export function useInitialFocus(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    // This layout effect runs before react-aria's Dialog (a parent) moves focus to
    // itself, so an autoFocus field still holds focus here.
    const root = ref.current;
    const autoFocused =
      root && document.activeElement && root.contains(document.activeElement)
        ? (document.activeElement as HTMLElement)
        : null;
    // react-aria focuses the dialog in an animation frame; go after it.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(focusInitial, 0);
    });
    function focusInitial() {
      const root = ref.current;
      if (!root) return;
      if (autoFocused?.isConnected) {
        autoFocused.focus();
        return;
      }
      const active = document.activeElement;
      if (active && root.contains(active)) return;
      const first = [...root.querySelectorAll<HTMLElement>(TABBABLE)].find(
        (el) => !el.closest("[aria-hidden='true'],[inert]"),
      );
      first?.focus();
    }
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [ref]);
}
