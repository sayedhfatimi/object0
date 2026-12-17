import type React from "react";
import { EmptyState as UuiEmptyState } from "@/components/app/EmptyState";
import { IconLightbulb } from "@/lib/icons";

interface EmptyStateProps {
  /** An icon element, drawn in an Untitled UI featured icon (24px). */
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  hint?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  hint,
}: EmptyStateProps) {
  return (
    <UuiEmptyState
      className="py-16"
      icon={icon}
      title={title}
      description={description}
      action={
        action || hint ? (
          <>
            {action}
            {hint && (
              <p className="mt-6 text-[10px] text-foreground/30">
                <IconLightbulb className="mr-1 inline size-3" />
                {hint}
              </p>
            )}
          </>
        ) : undefined
      }
    />
  );
}
