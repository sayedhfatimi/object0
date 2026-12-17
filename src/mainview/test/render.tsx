import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach } from "vitest";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const mounted: { root: Root; el: HTMLElement }[] = [];

afterEach(() => {
  for (const { root, el } of mounted.splice(0)) {
    act(() => root.unmount());
    el.remove();
  }
});

/** Renders into a detached container for a test; unmounted after it. */
export async function render(node: ReactNode) {
  const el = document.createElement("div");
  document.body.append(el);
  const root = createRoot(el);
  mounted.push({ root, el });
  await act(async () => {
    root.render(node);
  });
  return {
    container: el,
    rerender: (next: ReactNode) =>
      act(async () => {
        root.render(next);
      }),
  };
}

export async function press(el: Element) {
  await act(async () => {
    (el as HTMLElement).click();
  });
}

export async function key(
  init: KeyboardEventInit,
  target: EventTarget = window,
) {
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, ...init }),
    );
  });
}
