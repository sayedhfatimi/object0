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

/** A real mouse sequence (pointer, mouse and click events), as a user's click. */
export async function mouseClick(el: Element) {
  const opts = {
    bubbles: true,
    cancelable: true,
    button: 0,
    pointerId: 1,
    pointerType: "mouse",
  };
  await act(async () => {
    el.dispatchEvent(new PointerEvent("pointerdown", opts));
    el.dispatchEvent(new MouseEvent("mousedown", opts));
    el.dispatchEvent(new PointerEvent("pointerup", opts));
    el.dispatchEvent(new MouseEvent("mouseup", opts));
    el.dispatchEvent(new MouseEvent("click", opts));
  });
}
