import { act, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { key, render } from "@/test/render";
import { Sidebar, SidebarInset, SidebarProvider } from "./Sidebar";

const originalWidth = window.innerWidth;

function setWidth(width: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: width,
  });
}

afterEach(() => setWidth(originalWidth));

function Layout({ onCollapse }: { onCollapse: (open: boolean) => void }) {
  const [open, setOpen] = useState(true);
  return (
    <SidebarProvider
      open={open}
      onOpenChange={(next) => {
        onCollapse(next);
        setOpen(next);
      }}
    >
      <Sidebar>
        <p>Profiles list</p>
      </Sidebar>
      <SidebarInset>Content</SidebarInset>
    </SidebarProvider>
  );
}

const settle = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 250));
  });

describe("Sidebar below 768px", () => {
  it("leaves the layout and opens off-canvas on Ctrl+B, as before", async () => {
    setWidth(700);
    const onCollapse = vi.fn();
    await render(<Layout onCollapse={onCollapse} />);
    expect(document.body.textContent).not.toContain("Profiles list");

    await key({ key: "b", ctrlKey: true });
    const panel = document.body.querySelector("[data-mobile=true]");
    expect(panel?.textContent).toContain("Profiles list");
    expect(panel?.getAttribute("role")).toBe("dialog");
    // The desktop collapse state is left alone.
    expect(onCollapse).not.toHaveBeenCalled();

    await key({ key: "Escape" }, document.activeElement as Element);
    await settle();
    expect(document.body.textContent).not.toContain("Profiles list");

    await key({ key: "b", metaKey: true });
    expect(document.body.textContent).toContain("Profiles list");
    await key({ key: "b", ctrlKey: true });
    await settle();
    expect(document.body.textContent).not.toContain("Profiles list");
  });
});

describe("Sidebar at 768px and wider", () => {
  it("stays docked, and Ctrl+B collapses it to the icon rail", async () => {
    setWidth(1024);
    const onCollapse = vi.fn();
    const { container } = await render(<Layout onCollapse={onCollapse} />);
    expect(container.textContent).toContain("Profiles list");
    expect(document.body.querySelector("[data-mobile=true]")).toBeNull();
    await key({ key: "b", ctrlKey: true });
    expect(onCollapse).toHaveBeenCalledWith(false);
    expect(
      container.querySelector("[data-collapsible=icon]")?.textContent,
    ).toContain("Profiles list");
  });
});
