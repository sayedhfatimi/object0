import { Check, SearchLg } from "@untitledui/icons";
import { Command as CommandPrimitive } from "cmdk";
import { type ComponentProps, type ReactNode, useId, useRef } from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { cn } from "@/lib/utils";
import { useInitialFocus } from "./useInitialFocus";

/*
 * cmdk, kept for its filtering and keyboard model (no Untitled UI equivalent
 * matches it), drawn in Untitled UI styles on the bridge tokens. The dialog
 * is a React Aria modal like components/app/Overlay.tsx.
 */

export function Command({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive>) {
  return (
    <CommandPrimitive
      data-slot="command"
      className={cn(
        "flex size-full flex-col overflow-hidden rounded-xl bg-popover p-1 text-popover-foreground",
        className,
      )}
      {...props}
    />
  );
}

export function CommandDialog({
  open,
  onOpenChange,
  title = "Command Palette",
  description = "Search for a command to run...",
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  className?: string;
  children: ReactNode;
}) {
  const descriptionId = useId();
  return (
    <ModalOverlay
      isOpen={open}
      onOpenChange={onOpenChange}
      isDismissable
      className={({ isEntering, isExiting }) =>
        cn(
          "fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-[20vh] backdrop-blur-[2px]",
          isEntering &&
            "animate-[fd-overlay-in_160ms_cubic-bezier(0.16,1,0.3,1)_both]",
          isExiting && "animate-[fd-overlay-out_120ms_ease-in_both]",
        )
      }
    >
      <Modal
        className={({ isEntering, isExiting }) =>
          cn(
            "w-full max-w-lg overflow-hidden rounded-xl border border-border bg-popover shadow-2xl outline-none",
            isEntering &&
              "animate-[fd-modal-in_180ms_cubic-bezier(0.16,1,0.3,1)_both]",
            isExiting && "animate-[fd-modal-out_120ms_ease-in_both]",
            className,
          )
        }
      >
        <Dialog className="outline-none" aria-describedby={descriptionId}>
          <Heading slot="title" className="sr-only">
            {title}
          </Heading>
          <p id={descriptionId} className="sr-only">
            {description}
          </p>
          <CommandDialogBody>{children}</CommandDialogBody>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

/** Focuses the search box on open (react-aria would focus the dialog). */
function CommandDialogBody({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useInitialFocus(ref);
  return (
    <div ref={ref} className="contents">
      {children}
    </div>
  );
}

export function CommandInput({
  className,
  autoFocus = true,
  ...props
}: ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <div data-slot="command-input-wrapper" className="p-1 pb-0">
      <div className="flex h-9 items-center gap-2 rounded-lg bg-primary px-2.5 shadow-xs ring-1 ring-primary ring-inset focus-within:ring-2 focus-within:ring-brand">
        <SearchLg className="size-4 shrink-0 text-fg-quaternary" />
        <CommandPrimitive.Input
          data-slot="command-input"
          autoFocus={autoFocus}
          className={cn(
            "w-full bg-transparent text-sm text-primary outline-hidden placeholder:text-placeholder disabled:cursor-not-allowed disabled:opacity-50",
            className,
          )}
          {...props}
        />
      </div>
    </div>
  );
}

export function CommandList({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      data-slot="command-list"
      className={cn(
        "max-h-72 scroll-py-1 overflow-x-hidden overflow-y-auto outline-none",
        className,
      )}
      {...props}
    />
  );
}

export function CommandEmpty({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Empty>) {
  return (
    <CommandPrimitive.Empty
      data-slot="command-empty"
      className={cn("py-6 text-center text-sm text-tertiary", className)}
      {...props}
    />
  );
}

export function CommandGroup({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      data-slot="command-group"
      className={cn(
        "overflow-hidden p-1 text-foreground **:[[cmdk-group-heading]]:px-2 **:[[cmdk-group-heading]]:py-1.5 **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:font-medium **:[[cmdk-group-heading]]:text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export function CommandSeparator({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive.Separator>) {
  return (
    <CommandPrimitive.Separator
      data-slot="command-separator"
      className={cn("-mx-1 h-px bg-border", className)}
      {...props}
    />
  );
}

export function CommandItem({
  className,
  children,
  ...props
}: ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      data-slot="command-item"
      className={cn(
        "group/command-item relative flex cursor-default items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-popover-foreground outline-hidden select-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 data-[selected=true]:bg-sidebar-accent data-[selected=true]:text-sidebar-accent-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      {children}
      <Check className="ml-auto size-4 text-fg-brand-primary opacity-0 group-has-data-[slot=command-shortcut]/command-item:hidden group-data-[checked=true]/command-item:opacity-100" />
    </CommandPrimitive.Item>
  );
}

export function CommandShortcut({
  className,
  ...props
}: ComponentProps<"span">) {
  return (
    <span
      data-slot="command-shortcut"
      className={cn(
        "ml-auto text-xs tracking-widest text-muted-foreground group-data-[selected=true]/command-item:text-sidebar-accent-foreground",
        className,
      )}
      {...props}
    />
  );
}
