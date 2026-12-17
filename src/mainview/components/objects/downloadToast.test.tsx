import type { S3Object, S3Prefix } from "@shared/s3.types";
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
const FOLDER = "photos/";

const objects: S3Object[] = [
  { key: KEY, size: 1, lastModified: "2026-01-01T00:00:00.000Z", etag: "x" },
];
const prefixes: S3Prefix[] = [{ prefix: FOLDER }];

const mockedRpc = vi.mocked(rpcCall);

/** Answers `transfer:download` and `transfer:download-folder`. */
function answer(responses: {
  download?: () => unknown;
  folder?: () => unknown;
}) {
  mockedRpc.mockImplementation((async (method: string) => {
    if (method === "transfer:download") {
      return (
        responses.download ?? (() => ({ jobId: "j", fileName: SAVED }))
      )();
    }
    if (method === "transfer:download-folder") {
      return (responses.folder ?? (() => ({ jobIds: ["a", "b"] })))();
    }
    return { jobIds: [] };
  }) as unknown as typeof rpcCall);
}

beforeEach(() => {
  vi.clearAllMocks();
  answer({});
  useProfileStore.setState({ activeProfileId: "profile-1" });
  useBucketStore.setState({ selectedBucket: "bucket-1" });
  useObjectStore.setState({ selectedKeys: new Set() });
});

function call(method: string) {
  return mockedRpc.mock.calls.find(([name]) => name === method);
}

/** Right-clicks the row for `key` in the object table and picks Download. */
async function downloadFromContextMenu(key: string) {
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
      onToggleSelect={() => {}}
      onSelectAll={() => {}}
      onClearSelection={() => {}}
    />,
  );
  // Folders are listed first.
  const index = key === FOLDER ? 0 : 1;
  const row = container.querySelector(
    `[data-row-index="${index}"]`,
  ) as HTMLElement;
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
}

/** Selects `key` and presses the toolbar's Download button. */
async function downloadFromToolbar(key: string) {
  useObjectStore.setState({ selectedKeys: new Set([key]) });
  const { container } = await render(<ObjectToolbar />);
  await press(
    container.querySelector('button[title="Download selected"]') as HTMLElement,
  );
  await act(async () => {});
}

const callers = [
  ["context menu", downloadFromContextMenu],
  ["toolbar", downloadFromToolbar],
] as const;

// Tauri rejects with the backend's error string, not an Error.
const NO_HOME =
  "Couldn't find your Downloads folder: neither HOME nor USERPROFILE is set to a full path";

describe.each(callers)("download toasts, from the %s", (_, download) => {
  it("names the file the backend saved", async () => {
    await download(KEY);

    expect(call("transfer:download")?.[1]).toEqual({
      profileId: "profile-1",
      bucket: "bucket-1",
      key: KEY,
    });
    expect(toast.info).toHaveBeenCalledWith(`Downloading ${SAVED}`);
  });

  it("shows the backend's error", async () => {
    answer({
      download: () => {
        throw NO_HOME;
      },
    });
    await download(KEY);

    expect(toast.error).toHaveBeenCalledWith(NO_HOME);
  });

  it("says so when a folder queues nothing", async () => {
    // A folder holding only empty-folder markers: the backend skips them all.
    answer({ folder: () => ({ jobIds: [] }) });
    await download(FOLDER);

    expect(call("transfer:download-folder")).toBeDefined();
    expect(toast.info).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith("Folder is empty");
  });

  it("stays quiet when the folder pick is cancelled", async () => {
    answer({
      folder: () => {
        throw "No destination folder selected";
      },
    });
    await download(FOLDER);

    expect(call("transfer:download-folder")).toBeDefined();
    expect(toast.info).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });
});

describe("toolbar download of several keys", () => {
  it("carries on after a cancelled folder pick", async () => {
    answer({
      folder: () => {
        throw "No destination folder selected";
      },
    });
    useObjectStore.setState({ selectedKeys: new Set([FOLDER, KEY]) });
    const { container } = await render(<ObjectToolbar />);
    await press(
      container.querySelector(
        'button[title="Download selected"]',
      ) as HTMLElement,
    );
    await act(async () => {});

    expect(call("transfer:download")?.[1]).toEqual({
      profileId: "profile-1",
      bucket: "bucket-1",
      key: KEY,
    });
    expect(toast.info).toHaveBeenCalledWith(`Downloading ${SAVED}`);
    expect(toast.error).not.toHaveBeenCalled();
  });
});
