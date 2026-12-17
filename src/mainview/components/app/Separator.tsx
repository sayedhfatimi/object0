import { Separator as AriaSeparator } from "react-aria-components";
import { cn } from "@/lib/utils";

/** Built for object0 on react-aria's Separator, in the secondary border colour. */
export function Separator({
  orientation = "horizontal",
  className,
}: {
  orientation?: "horizontal" | "vertical";
  className?: string;
}) {
  return (
    <AriaSeparator
      orientation={orientation}
      className={cn(
        "shrink-0 border-none bg-border-secondary",
        orientation === "horizontal"
          ? "h-px w-full"
          : "h-full w-px self-stretch",
        className,
      )}
    />
  );
}
