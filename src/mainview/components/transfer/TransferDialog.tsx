import type { TransferMode } from "@shared/s3.types";
import { useCallback, useId, useState } from "react";
import { Button } from "@/components/app/Button";
import { Input, Label, Select } from "@/components/app/Controls";
import { ModalDialog } from "@/components/app/Overlay";
import {
  IconArrowRightArrowLeft,
  IconCopy,
  IconFile,
  IconFolder,
  IconSpinner,
  IconTriangleExclamation,
} from "@/lib/icons";
import { rpcCall } from "@/lib/rpc-client";
import {
  useBucketStore,
  useObjectStore,
  useProfileStore,
  useUIStore,
  useVaultStore,
} from "@/stores";
import { toast } from "../common/Toast";

export function TransferDialog() {
  const open = useUIStore((s) => s.transferDialogOpen);
  const target = useUIStore((s) => s.transferTarget);
  const closeDialog = useUIStore((s) => s.closeTransferDialog);
  const profiles = useVaultStore((s) => s.profiles);
  const currentProfileId = useProfileStore((s) => s.activeProfileId);
  const currentBucket = useBucketStore((s) => s.selectedBucket);
  const currentPrefix = useObjectStore((s) => s.currentPrefix);

  const [destProfileId, setDestProfileId] = useState("");
  const [destBucket, setDestBucket] = useState("");
  const [destPrefix, setDestPrefix] = useState("");
  const [mode, setMode] = useState<TransferMode>(target?.defaultMode ?? "copy");
  const [destBuckets, setDestBuckets] = useState<string[]>([]);
  const [loadingBuckets, setLoadingBuckets] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const modeLabelId = useId();
  const profileLabelId = useId();
  const bucketLabelId = useId();
  const prefixLabelId = useId();

  // Reset mode when target changes
  const effectiveMode = target?.defaultMode ?? mode;

  const keys = target?.keys ?? [];
  const fileCount = keys.filter((k) => !k.endsWith("/")).length;
  const folderCount = keys.filter((k) => k.endsWith("/")).length;

  const loadDestBuckets = useCallback(async (profileId: string) => {
    setLoadingBuckets(true);
    try {
      const buckets = await rpcCall("buckets:list", { profileId });
      setDestBuckets(buckets.map((b) => b.name));
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load buckets",
      );
    }
    setLoadingBuckets(false);
  }, []);

  const handleDestProfileChange = (id: string) => {
    setDestProfileId(id);
    setDestBucket("");
    if (id) {
      loadDestBuckets(id);
    }
  };

  const runCrossBucketTransfer = async () => {
    if (!currentProfileId || !currentBucket || !destProfileId || !destBucket)
      return;
    if (keys.length === 0) return;

    setTransferring(true);
    try {
      const result = await rpcCall("transfer:cross-bucket", {
        sourceProfileId: currentProfileId,
        sourceBucket: currentBucket,
        keys,
        sourcePrefix: currentPrefix,
        destProfileId,
        destBucket,
        destPrefix,
        mode: effectiveMode,
      });

      if (result.jobIds.length > 0) {
        useUIStore.getState().setJobPanelOpen(true);
        toast.success(
          `${effectiveMode === "move" ? "Moving" : "Copying"} ${result.jobIds.length} object(s)`,
        );
      }

      closeDialog();

      // If moving, refresh the source listing
      if (effectiveMode === "move") {
        useObjectStore
          .getState()
          .loadObjects(currentProfileId, currentBucket, currentPrefix);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Transfer failed");
    }
    setTransferring(false);
  };

  const handleClose = () => {
    closeDialog();
    setDestProfileId("");
    setDestBucket("");
    setDestPrefix("");
    setDestBuckets([]);
  };

  const summaryParts: string[] = [];
  if (fileCount > 0) summaryParts.push(`${fileCount} file(s)`);
  if (folderCount > 0) summaryParts.push(`${folderCount} folder(s)`);
  const summary = summaryParts.join(" and ") || "0 items";

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      showCloseButton={false}
      widthClass="max-w-lg"
      title={`${effectiveMode === "move" ? "Move" : "Copy"} to Bucket`}
      description={
        effectiveMode === "move"
          ? "Move the selected items to another bucket, deleting the originals after a successful transfer."
          : "Copy the selected items to another bucket, keeping the originals."
      }
      footer={
        <>
          <Button variant="outline" size="sm" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={runCrossBucketTransfer}
            disabled={
              transferring || !destProfileId || !destBucket || keys.length === 0
            }
          >
            {transferring ? (
              <IconSpinner className="size-3.5 animate-spin" />
            ) : effectiveMode === "move" ? (
              <>
                <IconArrowRightArrowLeft className="size-3.5" /> Move
              </>
            ) : (
              <>
                <IconCopy className="size-3.5" /> Copy
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Source summary */}
        <div className="rounded bg-muted p-2 text-xs">
          <span className="font-semibold">Source:</span> {currentBucket}
          {currentPrefix ? `/${currentPrefix}` : ""} — {summary}
          {keys.length <= 5 && (
            <ul className="mt-1 ml-2 list-inside list-disc text-foreground/60">
              {keys.map((k) => (
                <li key={k} className="truncate">
                  {k.endsWith("/") ? (
                    <IconFolder className="mr-1 inline size-[10px]" />
                  ) : (
                    <IconFile className="mr-1 inline size-[10px]" />
                  )}
                  {k}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Transfer mode */}
        <div className="space-y-1.5">
          <Label id={modeLabelId} className="text-xs">
            Mode
          </Label>
          <Select
            aria-labelledby={modeLabelId}
            value={effectiveMode}
            onValueChange={(v) => setMode(v as TransferMode)}
            size="sm"
            className="w-full"
            options={[
              { value: "copy", label: "Copy — keep original files" },
              {
                value: "move",
                label: "Move — delete originals after transfer",
              },
            ]}
          />
        </div>

        {/* Destination profile */}
        <div className="space-y-1.5">
          <Label id={profileLabelId} className="text-xs">
            Destination Profile
          </Label>
          <Select
            aria-labelledby={profileLabelId}
            value={destProfileId}
            onValueChange={handleDestProfileChange}
            size="sm"
            className="w-full"
            placeholder="Select profile..."
            options={profiles.map((p) => ({ value: p.id, label: p.name }))}
          />
        </div>

        {/* Destination bucket */}
        <div className="space-y-1.5">
          <Label id={bucketLabelId} className="text-xs">
            Destination Bucket
          </Label>
          <Select
            aria-labelledby={bucketLabelId}
            value={destBucket}
            onValueChange={setDestBucket}
            disabled={!destProfileId || loadingBuckets}
            size="sm"
            className="w-full"
            placeholder={loadingBuckets ? "Loading..." : "Select bucket..."}
            options={destBuckets.map((b) => ({ value: b, label: b }))}
          />
        </div>

        {/* Destination prefix */}
        <div className="space-y-1.5">
          <Label id={prefixLabelId} className="text-xs">
            Destination Path (optional)
          </Label>
          <Input
            aria-labelledby={prefixLabelId}
            className="h-7 text-xs"
            placeholder="e.g. backups/2026/"
            value={destPrefix}
            onChange={(e) => setDestPrefix(e.target.value)}
          />
          <p className="mt-1 text-[10px] text-foreground/50">
            Files will be placed under this prefix in the destination bucket.
          </p>
        </div>

        {/* Move warning */}
        {effectiveMode === "move" && (
          <div className="rounded border border-warning/30 bg-warning/10 p-2 text-warning text-xs">
            <IconTriangleExclamation className="mr-1 inline size-3.5" />
            Move will delete the original files from{" "}
            <span className="font-semibold">{currentBucket}</span> after
            successful transfer.
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
