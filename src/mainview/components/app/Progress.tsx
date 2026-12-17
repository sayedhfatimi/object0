import { ProgressBar } from "react-aria-components";
import { cn } from "@/lib/utils";

/**
 * Built for object0 on react-aria's ProgressBar (free Untitled UI React has
 * no progress bar): a track and a brand fill, as Untitled UI's progress
 * indicators draw them.
 */
export function Progress({
  value,
  className,
  indicatorClassName,
  "aria-label": ariaLabel = "Progress",
}: {
  /** 0–100. */
  value: number;
  className?: string;
  indicatorClassName?: string;
  "aria-label"?: string;
}) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <ProgressBar
      value={clamped}
      aria-label={ariaLabel}
      className={cn(
        "relative h-1 w-full overflow-hidden rounded-full bg-tertiary",
        className,
      )}
    >
      <div
        className={cn(
          "h-full rounded-full bg-brand-solid transition-all",
          indicatorClassName,
        )}
        style={{ width: `${clamped}%` }}
      />
    </ProgressBar>
  );
}
