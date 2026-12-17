import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/*
 * Cards on the Untitled UI surface tokens. FleetDeck's Card (relicensed MIT
 * from FleetDeck by its author) with object0's compound header, title,
 * description and content parts.
 */

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 overflow-hidden rounded-xl border border-border-secondary bg-bg-primary/92 py-4 text-sm text-card-foreground shadow-2xs backdrop-blur-[2px]",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("grid auto-rows-min items-start gap-1 px-4", className)}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "font-heading text-base leading-snug font-semibold text-primary",
        className,
      )}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("text-sm text-tertiary", className)} {...props} />;
}

export function CardContent({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-4", className)} {...props} />;
}
