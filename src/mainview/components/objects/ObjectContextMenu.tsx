import {
  ContextMenuOverlay,
  useContextMenu,
} from "@/components/base/dropdown/context-menu";
import { Dropdown } from "@/components/base/dropdown/dropdown";
import {
  IconArrowRightArrowLeft,
  IconCircleInfo,
  IconClipboard,
  IconCloudArrowDown,
  IconCopy,
  IconPen,
  IconShareNodes,
  IconTrashCan,
} from "@/lib/icons";
import { rpcCall } from "@/lib/rpc-client";
import {
  useBucketStore,
  useObjectStore,
  useProfileStore,
  useUIStore,
} from "@/stores";
import { toast } from "../common/Toast";

/** The row or cell a context menu was opened on. */
export interface ObjectMenuTarget {
  /** The object key or folder prefix for this item */
  key: string;
  /** Whether this item is a folder (prefix ending in /) */
  isFolder: boolean;
}

/**
 * One context menu for a whole table or grid. Spread
 * `menu.getTriggerProps(target).onContextMenu` on each row or cell: a
 * right-click, or the synthetic `contextmenu` event Shift+F10 /
 * the ContextMenu key dispatches on the focused row, opens the menu at the
 * event's clientX/clientY for that target.
 */
export function useObjectContextMenu() {
  return useContextMenu<ObjectMenuTarget>();
}

export type ObjectContextMenuState = ReturnType<typeof useObjectContextMenu>;

interface ObjectContextMenuProps {
  menu: ObjectContextMenuState;
  /** Callback to open the rename UI for this key */
  onRename: (key: string) => void;
}

export function ObjectContextMenu({ menu, onRename }: ObjectContextMenuProps) {
  const objectKey = menu.data?.key ?? "";
  const isFolder = menu.data?.isFolder ?? false;
  const profileId = useProfileStore((s) => s.activeProfileId);
  const bucket = useBucketStore((s) => s.selectedBucket);
  const openShareDialog = useUIStore((s) => s.openShareDialog);
  const setDetailKey = useUIStore((s) => s.setDetailKey);
  const openTransferDialog = useUIStore((s) => s.openTransferDialog);

  const fileName = objectKey.split("/").filter(Boolean).pop() ?? objectKey;

  const handleCopyKey = async () => {
    try {
      await navigator.clipboard.writeText(objectKey);
      toast.success("Key copied to clipboard");
    } catch {
      toast.error("Failed to copy");
    }
  };

  const handleDownload = async () => {
    if (!profileId || !bucket) return;
    try {
      if (isFolder) {
        const result = await rpcCall("transfer:download-folder", {
          profileId,
          bucket,
          prefix: objectKey,
        });
        if (result.jobIds.length > 0) {
          useUIStore.getState().setJobPanelOpen(true);
          toast.info(`Downloading folder (${result.jobIds.length} files)`);
        } else {
          // Only empty-folder markers (or nothing safe to write) were found.
          toast.error("Folder is empty");
        }
      } else {
        const { fileName: savedAs } = await rpcCall("transfer:download", {
          profileId,
          bucket,
          key: objectKey,
        });
        useUIStore.getState().setJobPanelOpen(true);
        toast.info(`Downloading ${savedAs}`);
      }
    } catch (err: unknown) {
      // Tauri rejects with the raw error string, not an Error instance.
      const message = err instanceof Error ? err.message : String(err);
      if (message === "No destination folder selected") return;
      toast.error(message);
    }
  };

  const handleShare = () => {
    if (isFolder || !profileId || !bucket) return;
    openShareDialog({ key: objectKey, bucket, profileId });
  };

  const handleDetails = () => {
    setDetailKey(objectKey);
  };

  const handleRename = () => {
    onRename(objectKey);
  };

  const handleDelete = async () => {
    if (!profileId || !bucket) return;
    try {
      await rpcCall("objects:delete", {
        profileId,
        bucket,
        keys: [objectKey],
      });
      toast.success(`Deleted "${fileName}"`);
      const prefix = useObjectStore.getState().currentPrefix;
      useObjectStore.getState().loadObjects(profileId, bucket, prefix);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Unknown error");
    }
  };

  const actions: Record<string, () => void> = {
    details: handleDetails,
    download: () => void handleDownload(),
    share: handleShare,
    rename: handleRename,
    "copy-to-bucket": () =>
      openTransferDialog({ keys: [objectKey], defaultMode: "copy" }),
    "move-to-bucket": () =>
      openTransferDialog({ keys: [objectKey], defaultMode: "move" }),
    "copy-key": () => void handleCopyKey(),
    delete: () => void handleDelete(),
  };

  return (
    <ContextMenuOverlay
      isOpen={menu.isOpen}
      onOpenChange={menu.setOpen}
      point={menu.point}
      anchorRef={menu.anchorRef}
      ariaLabel="Object actions"
      className="w-52"
      onAction={(key) => {
        if (!menu.data) return;
        actions[String(key)]?.();
      }}
    >
      {/* Details (files only) */}
      {!isFolder && (
        <Dropdown.Item id="details" icon={IconCircleInfo}>
          Details
        </Dropdown.Item>
      )}

      {/* Download */}
      <Dropdown.Item id="download" icon={IconCloudArrowDown}>
        Download
      </Dropdown.Item>

      {/* Share (files only) */}
      {!isFolder && (
        <Dropdown.Item id="share" icon={IconShareNodes}>
          Share
        </Dropdown.Item>
      )}

      {/* Rename */}
      <Dropdown.Item id="rename" icon={IconPen}>
        Rename
      </Dropdown.Item>

      {/* Copy to bucket */}
      <Dropdown.Item id="copy-to-bucket" icon={IconCopy}>
        Copy to Bucket
      </Dropdown.Item>

      {/* Move to bucket */}
      <Dropdown.Item id="move-to-bucket" icon={IconArrowRightArrowLeft}>
        Move to Bucket
      </Dropdown.Item>

      {/* Copy key */}
      <Dropdown.Item id="copy-key" icon={IconClipboard}>
        Copy Key
      </Dropdown.Item>

      <Dropdown.Separator />

      {/* Delete */}
      <Dropdown.Item id="delete" icon={IconTrashCan} destructive>
        Delete
      </Dropdown.Item>
    </ContextMenuOverlay>
  );
}
