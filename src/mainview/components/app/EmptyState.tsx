import type { ReactNode } from "react";
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";
import { BackgroundPattern } from "@/components/shared-assets/background-patterns";
import { cn } from "@/lib/utils";

/**
 * Relicensed MIT from FleetDeck by its author. Untitled UI empty state: a
 * featured icon on a background pattern, a title, a description and an
 * optional action.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex flex-col items-center justify-center overflow-hidden px-6 py-12 text-center",
        className,
      )}
    >
      <div className="relative mb-4 flex items-center justify-center">
        <BackgroundPattern
          pattern="circle"
          size="sm"
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-border-secondary opacity-60"
        />
        <FeaturedIcon
          theme="modern"
          color="gray"
          size="lg"
          icon={icon}
          className="relative z-10"
        />
      </div>
      <h4 className="relative z-10 text-sm font-semibold text-foreground">
        {title}
      </h4>
      {description && (
        <div className="relative z-10 mt-1 max-w-sm text-xs text-muted-foreground">
          {description}
        </div>
      )}
      {action && <div className="relative z-10 mt-4">{action}</div>}
    </div>
  );
}
