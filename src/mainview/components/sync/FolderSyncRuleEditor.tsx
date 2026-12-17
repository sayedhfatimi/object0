import type {
  ConflictResolution,
  FolderSyncRule,
  FolderSyncRuleInput,
  SyncDirection,
} from "@shared/folder-sync.types";
import { useCallback, useEffect, useId, useState } from "react";
import { Button } from "@/components/app/Button";
import { Input, Label, Select, Textarea } from "@/components/app/Controls";
import { IconFolderOpen, IconSpinner } from "@/lib/icons";
import { rpcCall } from "@/lib/rpc-client";
import { useFolderSyncStore, useVaultStore } from "@/stores";
import { toast } from "../common/Toast";

const DEFAULT_POLL_INTERVAL_MS = 30000;
const DEFAULT_EXCLUDE_PATTERNS = [
  ".DS_Store",
  "Thumbs.db",
  ".object0-tmp",
  "desktop.ini",
];

interface FolderSyncRuleEditorProps {
  editRule?: FolderSyncRule;
  onDone: () => void;
}

export function FolderSyncRuleEditor({
  editRule,
  onDone,
}: FolderSyncRuleEditorProps) {
  const profiles = useVaultStore((s) => s.profiles);
  const addRule = useFolderSyncStore((s) => s.addRule);
  const updateRule = useFolderSyncStore((s) => s.updateRule);
  const pickFolder = useFolderSyncStore((s) => s.pickFolder);

  const [profileId, setProfileId] = useState(editRule?.profileId ?? "");
  const [bucket, setBucket] = useState(editRule?.bucket ?? "");
  const [bucketPrefix, setBucketPrefix] = useState(
    editRule?.bucketPrefix ?? "",
  );
  const [localPath, setLocalPath] = useState(editRule?.localPath ?? "");
  const [direction, setDirection] = useState<SyncDirection>(
    editRule?.direction ?? "bidirectional",
  );
  const [conflictResolution, setConflictResolution] =
    useState<ConflictResolution>(editRule?.conflictResolution ?? "newer-wins");
  const [pollIntervalMs, setPollIntervalMs] = useState(
    editRule?.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS,
  );
  const [excludePatterns, setExcludePatterns] = useState(
    editRule?.excludePatterns?.join("\n") ??
      DEFAULT_EXCLUDE_PATTERNS.join("\n"),
  );

  const [buckets, setBuckets] = useState<string[]>([]);
  const [loadingBuckets, setLoadingBuckets] = useState(false);
  const [saving, setSaving] = useState(false);
  const labelId = useId();

  const loadBuckets = useCallback(async (pid: string) => {
    setLoadingBuckets(true);
    try {
      const result = await rpcCall("buckets:list", { profileId: pid });
      setBuckets(result.map((b) => b.name));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Unknown error");
    }
    setLoadingBuckets(false);
  }, []);

  useEffect(() => {
    if (profileId) {
      loadBuckets(profileId);
    }
  }, [profileId, loadBuckets]);

  const handlePickFolder = async () => {
    const path = await pickFolder();
    if (path) setLocalPath(path);
  };

  const handleSave = async () => {
    if (!profileId || !bucket || !localPath) {
      toast.error("Please fill in all required fields");
      return;
    }

    setSaving(true);
    try {
      const input: FolderSyncRuleInput = {
        profileId,
        bucket,
        bucketPrefix,
        localPath,
        direction,
        conflictResolution,
        pollIntervalMs,
        excludePatterns: excludePatterns
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
      };

      if (editRule) {
        await updateRule({ ...input, id: editRule.id });
        toast.success("Sync rule updated");
      } else {
        await addRule(input);
        toast.success("Sync rule created");
      }
      onDone();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Unknown error");
    }
    setSaving(false);
  };

  return (
    <div className="space-y-3">
      <div className="rounded border border-success/30 bg-success/10 p-2 text-xs">
        <p className="font-semibold text-success">Live sync rule</p>
        <p className="text-foreground/70">
          This runs continuously in the background between a local folder and an
          S3 path.
        </p>
      </div>

      {/* Profile */}
      <div className="space-y-1.5">
        <Label id={`${labelId}-profile`} className="text-xs">
          Profile
        </Label>
        <Select
          value={profileId}
          onValueChange={(v) => {
            setProfileId(v);
            setBucket("");
          }}
          size="sm"
          className="w-full"
          placeholder="Select profile..."
          aria-labelledby={`${labelId}-profile`}
          options={profiles.map((p) => ({ value: p.id, label: p.name }))}
        />
      </div>

      {/* Bucket */}
      <div className="space-y-1.5">
        <Label id={`${labelId}-bucket`} className="text-xs">
          Bucket
        </Label>
        <Select
          value={bucket}
          onValueChange={setBucket}
          disabled={!profileId || loadingBuckets}
          size="sm"
          className="w-full"
          placeholder={loadingBuckets ? "Loading..." : "Select bucket..."}
          aria-labelledby={`${labelId}-bucket`}
          options={buckets.map((b) => ({ value: b, label: b }))}
        />
      </div>

      {/* Bucket prefix */}
      <div className="space-y-1.5">
        <Label className="text-xs">Bucket Prefix (optional)</Label>
        <Input
          className="h-7 text-xs w-full"
          placeholder="e.g. photos/ (leave empty for entire bucket)"
          value={bucketPrefix}
          onChange={(e) => setBucketPrefix(e.target.value)}
        />
      </div>

      {/* Local folder */}
      <div className="space-y-1.5">
        <Label className="text-xs">Local Folder</Label>
        <div className="flex gap-2">
          <Input
            className="h-7 text-xs flex-1"
            placeholder="/path/to/folder"
            value={localPath}
            onChange={(e) => setLocalPath(e.target.value)}
          />
          <Button variant="outline" size="sm" onClick={handlePickFolder}>
            <IconFolderOpen className="size-3.5" />
            Browse
          </Button>
        </div>
      </div>

      {/* Direction */}
      <div className="space-y-1.5">
        <Label id={`${labelId}-direction`} className="text-xs">
          Sync Direction (continuous rule)
        </Label>
        <Select
          value={direction}
          onValueChange={(v) => setDirection(v as SyncDirection)}
          size="sm"
          className="w-full"
          aria-labelledby={`${labelId}-direction`}
          options={[
            {
              value: "bidirectional",
              label: "Bidirectional — sync both ways",
            },
            {
              value: "local-to-remote",
              label: "Upload only — local → remote",
            },
            {
              value: "remote-to-local",
              label: "Download only — remote → local",
            },
          ]}
        />
      </div>

      {/* Conflict resolution */}
      <div className="space-y-1.5">
        <Label id={`${labelId}-conflict`} className="text-xs">
          Conflict Resolution
        </Label>
        <Select
          value={conflictResolution}
          onValueChange={(v) => setConflictResolution(v as ConflictResolution)}
          size="sm"
          className="w-full"
          aria-labelledby={`${labelId}-conflict`}
          options={[
            { value: "newer-wins", label: "Newer wins (compare timestamps)" },
            { value: "local-wins", label: "Local always wins" },
            { value: "remote-wins", label: "Remote always wins" },
            { value: "keep-both", label: "Keep both (mark as conflict)" },
          ]}
        />
      </div>

      {/* Poll interval */}
      <div className="space-y-1.5">
        <Label id={`${labelId}-poll`} className="text-xs">
          Poll Interval (for remote changes)
        </Label>
        <Select
          value={String(pollIntervalMs)}
          onValueChange={(v) => setPollIntervalMs(Number(v))}
          size="sm"
          className="w-full"
          aria-labelledby={`${labelId}-poll`}
          options={[
            { value: "15000", label: "15 seconds" },
            { value: "30000", label: "30 seconds" },
            { value: "60000", label: "1 minute" },
            { value: "300000", label: "5 minutes" },
            { value: "600000", label: "10 minutes" },
            { value: "1800000", label: "30 minutes" },
          ]}
        />
      </div>

      {/* Exclude patterns */}
      <div className="space-y-1.5">
        <Label className="text-xs">Exclude Patterns (one per line)</Label>
        <Textarea
          className="font-mono text-xs w-full"
          rows={4}
          placeholder={".DS_Store\nThumbs.db\n.git/**\nnode_modules/**"}
          value={excludePatterns}
          onChange={(e) => setExcludePatterns(e.target.value)}
        />
      </div>

      {/* Actions */}
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button
          size="sm"
          onClick={handleSave}
          disabled={saving || !profileId || !bucket || !localPath}
        >
          {saving ? (
            <IconSpinner className="size-3.5 animate-spin" />
          ) : editRule ? (
            "Save Changes"
          ) : (
            "Create Rule"
          )}
        </Button>
      </div>
    </div>
  );
}
