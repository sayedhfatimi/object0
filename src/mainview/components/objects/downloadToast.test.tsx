import type { S3Object } from "@shared/s3.types";
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { rpcCall } from "@/lib/rpc-client";
import { useBucketStore, useObjectStore, useProfileStore } from "@/stores";
import { press, render } from "@/test/render";
import { toast } from "../common/Toast";

vi.mock("@/lib/rpc-client", () => ({ rpcCall: vi.fn() }));
vi.mock("../common/Toast", () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}));

const { ObjectTable } = await import("./ObjectTable");
const { ObjectToolbar } = await import("./ObjectToolbar");

// The key's last segment is not what lands on disk: the backend picks the
// saved name (here as it would on Windows) and the toast must show that one.
const KEY = "reports/CON.txt";
const SAVED = "_CON.txt";

const objects: S3Object[] = [
  { key: KEY, size: 1, lastModified: "2026-01-01T00:00:00.000Z", etag: "x" },
];

const mockedRpc = vi.mocked(rpcCall);

beforeEach(() => {
  vi.clearAllMocks();
  mockedRpc.mockImplementation((async (method: string) =>
    method === "transfer:download"
      ? { jobId: "job-1", fileName: SAVED }
      : { jobIds: [] }) as unknown as typeof rpcCall);
  useProfileStore.setState({ activeProfileId: "profile-1" });
  useBucketStore.setState({ selectedBucket: "bucket-1" });
  useObjectStore.setState({ selectedKeys: new Set() });
});

function downloadCall() {
  return mockedRpc.mock.calls.find(
    ([method]) => method === "transfer:download",
  );
}

describe("single-file download toast", () => {
  it("names the file the backend saved, from the context menu", async () => {
    const { container } = await render(
      <ObjectTable
        objects={objects}
        prefixes={[]}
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
    const row = container.querySelector('[data-row-index="0"]') as HTMLElement;
    await act(async () => {
      row.querySelector("td")?.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          cancelable: true,
          clientX: 40,
          clientY: 60,
        }),
      );
    });
    const download = Array.from(
      document.body.querySelectorAll('[role="menuitem"]'),
    ).find((el) => el.textContent?.trim() === "Download") as HTMLElement;
    await press(download);
    await act(async () => {});

    expect(downloadCall()?.[1]).toEqual({
      profileId: "profile-1",
      bucket: "bucket-1",
      key: KEY,
    });
    expect(toast.info).toHaveBeenCalledWith(`Downloading ${SAVED}`);
  });

  it("names the file the backend saved, from the toolbar", async () => {
    useObjectStore.setState({ selectedKeys: new Set([KEY]) });
    const { container } = await render(<ObjectToolbar />);
    const button = container.querySelector(
      'button[title="Download selected"]',
    ) as HTMLElement;
    await press(button);
    await act(async () => {});

    expect(downloadCall()?.[1]).toEqual({
      profileId: "profile-1",
      bucket: "bucket-1",
      key: KEY,
    });
    expect(toast.info).toHaveBeenCalledWith(`Downloading ${SAVED}`);
  });

  // Tauri rejects with the backend's error string, not an Error.
  const NO_HOME =
    "Couldn't find your Downloads folder: neither HOME nor USERPROFILE is set to a full path";

  function rejectDownloads() {
    mockedRpc.mockImplementation((async (method: string) => {
      if (method === "transfer:download") throw NO_HOME;
      return { jobIds: [] };
    }) as unknown as typeof rpcCall);
  }

  it("shows the backend's error, from the context menu", async () => {
    rejectDownloads();
    const { container } = await render(
      <ObjectTable
        objects={objects}
        prefixes={[]}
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
    const row = container.querySelector('[data-row-index="0"]') as HTMLElement;
    await act(async () => {
      row.querySelector("td")?.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          cancelable: true,
          clientX: 40,
          clientY: 60,
        }),
      );
    });
    const download = Array.from(
      document.body.querySelectorAll('[role="menuitem"]'),
    ).find((el) => el.textContent?.trim() === "Download") as HTMLElement;
    await press(download);
    await act(async () => {});

    expect(toast.error).toHaveBeenCalledWith(NO_HOME);
  });

  it("shows the backend's error, from the toolbar", async () => {
    rejectDownloads();
    useObjectStore.setState({ selectedKeys: new Set([KEY]) });
    const { container } = await render(<ObjectToolbar />);
    await press(
      container.querySelector(
        'button[title="Download selected"]',
      ) as HTMLElement,
    );
    await act(async () => {});

    expect(toast.error).toHaveBeenCalledWith(NO_HOME);
  });
});
