import type { S3Object, S3Prefix } from "@shared/s3.types";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { render } from "@/test/render";

vi.mock("@/lib/rpc-client", () => ({ rpcCall: vi.fn() }));

const { ObjectTable } = await import("./ObjectTable");

const prefixes: S3Prefix[] = [{ prefix: "photos/" }];
const objects: S3Object[] = [
  {
    key: "notes.txt",
    size: 12,
    lastModified: "2026-01-01T00:00:00.000Z",
    etag: "x",
  },
];

async function renderTable() {
  const onToggleSelect = vi.fn();
  const onSelectAll = vi.fn();
  const { container } = await render(
    <ObjectTable
      objects={objects}
      prefixes={prefixes}
      selectedKeys={new Set()}
      sortField="key"
      sortDir="asc"
      loading={false}
      onNavigate={() => {}}
      onSort={() => {}}
      onToggleSelect={onToggleSelect}
      onSelectAll={onSelectAll}
      onClearSelection={() => {}}
    />,
  );
  return { container, onToggleSelect, onSelectAll };
}

async function space(target: Element) {
  const event = new KeyboardEvent("keydown", {
    key: " ",
    bubbles: true,
    cancelable: true,
  });
  await act(async () => {
    target.dispatchEvent(event);
  });
  return event;
}

describe("object table keyboard", () => {
  it("toggles the focused row on Space from the table", async () => {
    const { container, onToggleSelect } = await renderTable();
    const table = container.querySelector("[tabindex='0']") as HTMLElement;
    table.focus();
    await act(async () => {
      table.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
      );
    });
    const event = await space(table);
    expect(event.defaultPrevented).toBe(true);
    expect(onToggleSelect).toHaveBeenCalledWith("photos/");
  });

  it("leaves Space on a checkbox to the checkbox", async () => {
    const { container, onToggleSelect } = await renderTable();
    const table = container.querySelector("[tabindex='0']") as HTMLElement;
    table.focus();
    await act(async () => {
      table.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
      );
    });
    for (const name of ["Select all", "Select photos/"]) {
      const input = container.querySelector(
        `input[aria-label="${name}"]`,
      ) as HTMLInputElement;
      expect(input, name).toBeTruthy();
      const event = await space(input);
      // Not cancelled, so the browser toggles the checkbox itself; and the
      // table doesn't toggle its focused row instead.
      expect(event.defaultPrevented, name).toBe(false);
    }
    expect(onToggleSelect).not.toHaveBeenCalled();
  });

  it("keeps Space on a header or name button for the table, as before", async () => {
    const { container, onToggleSelect } = await renderTable();
    const table = container.querySelector("[tabindex='0']") as HTMLElement;
    table.focus();
    await act(async () => {
      table.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
      );
    });
    const nameHeader = [...container.querySelectorAll("th button")].find((b) =>
      b.textContent?.includes("Name"),
    ) as HTMLElement;
    expect(nameHeader).toBeTruthy();
    const event = await space(nameHeader);
    expect(event.defaultPrevented).toBe(true);
    expect(onToggleSelect).toHaveBeenCalledWith("photos/");
  });
});
