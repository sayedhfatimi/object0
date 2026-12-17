import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Built for object0: a pulsing placeholder on the tertiary surface. */
export function Skeleton({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-tertiary", className)}
      {...props}
    />
  );
}
