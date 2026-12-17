import type { S3Object, S3Prefix } from "@shared/s3.types";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { useUIStore } from "@/stores";
import { key, press, render } from "@/test/render";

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

function renderTable() {
  return render(
    <ObjectTable
      objects={objects}
      prefixes={prefixes}
      selectedKeys={new Set()}
      sortField="key"
      sortDir="asc"
      loading={false}
      onNavigate={() => {}}
      onSort={() => {}}
      onToggleSelect={() => {}}
      onSelectAll={() => {}}
      onClearSelection={() => {}}
    />,
  );
}

const menuItems = () =>
  Array.from(document.body.querySelectorAll('[role="menuitem"]')).map((el) =>
    el.textContent?.trim(),
  );

describe("ObjectContextMenu", () => {
  it("opens for the focused row on Shift+F10, as useObjectTableKeyboard dispatches it", async () => {
    const { container } = await renderTable();
    const table = container.querySelector("[tabindex='0']") as HTMLElement;
    table.focus();

    // Row 0 is the folder: no Details or Share.
    await key({ key: "ArrowDown" }, table);
    await key({ key: "F10", shiftKey: true }, table);
    expect(menuItems()).toEqual([
      "Download",
      "Rename",
      "Copy to Bucket",
      "Move to Bucket",
      "Copy Key",
      "Delete",
    ]);

    // Arrow keys inside the menu don't move the table's focused row.
    const focusedRow = () =>
      container.querySelector("tr.outline")?.getAttribute("data-row-index");
    expect(focusedRow()).toBe("0");
    await key({ key: "ArrowDown" }, document.activeElement as HTMLElement);
    expect(focusedRow()).toBe("0");

    // Escape closes it and gives focus back to the table.
    await key({ key: "Escape" }, document.activeElement as HTMLElement);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 400));
    });
    expect(document.body.querySelectorAll("[role=menuitem]")).toHaveLength(0);
    expect(document.activeElement).toBe(table);
  });

  it("opens for the right-clicked row and runs the chosen item", async () => {
    const { container } = await renderTable();
    const fileRow = container.querySelector(
      '[data-row-index="1"]',
    ) as HTMLElement;
    await act(async () => {
      fileRow.querySelector("td")?.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          cancelable: true,
          clientX: 40,
          clientY: 60,
        }),
      );
    });
    expect(menuItems()).toEqual([
      "Details",
      "Download",
      "Share",
      "Rename",
      "Copy to Bucket",
      "Move to Bucket",
      "Copy Key",
      "Delete",
    ]);

    const details = Array.from(
      document.body.querySelectorAll('[role="menuitem"]'),
    ).find((el) => el.textContent?.includes("Details")) as HTMLElement;
    await press(details);
    expect(useUIStore.getState().detailKey).toBe("notes.txt");
    expect(menuItems()).toEqual([]);
  });
});
