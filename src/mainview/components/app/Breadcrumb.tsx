import { ChevronRight, DotsHorizontal } from "@untitledui/icons";
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  LiHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

/*
 * Built for object0: free Untitled UI React has no breadcrumb. A semantic
 * nav/ol trail in Untitled UI's breadcrumb styling (tertiary links, chevron
 * separators, the current page in the secondary colour).
 */

export function Breadcrumb({
  className,
  ...props
}: HTMLAttributes<HTMLElement>) {
  return <nav aria-label="breadcrumb" className={className} {...props} />;
}

export function BreadcrumbList({
  className,
  ...props
}: HTMLAttributes<HTMLOListElement>) {
  return (
    <ol
      className={cn(
        "flex flex-wrap items-center gap-1.5 text-sm break-words text-tertiary",
        className,
      )}
      {...props}
    />
  );
}

export function BreadcrumbItem({
  className,
  ...props
}: LiHTMLAttributes<HTMLLIElement>) {
  return (
    <li
      className={cn("inline-flex items-center gap-1", className)}
      {...props}
    />
  );
}

/** A crumb that navigates: a button, since crumbs here aren't URLs. */
export function BreadcrumbLink({
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={cn(
        "cursor-pointer rounded-sm transition-colors hover:text-tertiary_hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring",
        className,
      )}
      {...props}
    />
  );
}

export function BreadcrumbPage({
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      aria-current="page"
      className={cn("font-normal text-secondary", className)}
      {...props}
    />
  );
}

export function BreadcrumbSeparator({
  className,
  ...props
}: LiHTMLAttributes<HTMLLIElement>) {
  return (
    <li
      role="presentation"
      aria-hidden="true"
      className={cn("text-fg-quaternary [&>svg]:size-3.5", className)}
      {...props}
    >
      <ChevronRight />
    </li>
  );
}

export function BreadcrumbEllipsis({
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      aria-hidden="true"
      className={cn("flex size-5 items-center justify-center", className)}
      {...props}
    >
      <DotsHorizontal className="size-4" />
      <span className="sr-only">More</span>
    </span>
  );
}
