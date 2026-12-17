import { type ReactNode, useRef } from "react";
import { useInteractOutside } from "react-aria";
import {
  Popover as AriaPopover,
  type PopoverProps as AriaPopoverProps,
  Dialog,
  DialogTrigger,
} from "react-aria-components";
import { cn } from "@/lib/utils";

/**
 * Built for object0 on react-aria's DialogTrigger and Popover (free Untitled
 * UI React has none outside its menus), styled as Untitled UI's dropdown
 * surface. `trigger` must be a react-aria pressable, e.g. components/app
 * Button.
 *
 * Non-modal, as the Base UI popover it replaces: the rest of the app stays
 * interactive, and a click outside closes the popover and still reaches
 * what was clicked. Escape closes it too.
 */
export function Popover({
  open,
  onOpenChange,
  trigger,
  children,
  placement = "bottom end",
  offset = 8,
  className,
  "aria-label": ariaLabel = "Popover",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  children: ReactNode;
  placement?: AriaPopoverProps["placement"];
  offset?: number;
  className?: string;
  "aria-label"?: string;
}) {
  const popoverRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLSpanElement>(null);

  useInteractOutside({
    ref: popoverRef,
    isDisabled: !open,
    onInteractOutside: (e) => {
      // The trigger toggles on its own press; don't close it here first.
      if (triggerRef.current?.contains(e.target as Node)) return;
      onOpenChange(false);
    },
  });

  return (
    <DialogTrigger isOpen={open} onOpenChange={onOpenChange}>
      <span ref={triggerRef} className="contents">
        {trigger}
      </span>
      <AriaPopover
        ref={popoverRef}
        isNonModal
        placement={placement}
        offset={offset}
        className={({ isEntering, isExiting }) =>
          cn(
            "z-50 origin-(--trigger-anchor-point) rounded-xl border border-border bg-popover text-popover-foreground shadow-xl outline-none will-change-transform",
            isEntering &&
              "animate-[fd-popover-in_150ms_cubic-bezier(0.16,1,0.3,1)_both]",
            isExiting && "animate-[fd-popover-out_110ms_ease-in_both]",
            className,
          )
        }
      >
        <Dialog
          aria-label={ariaLabel}
          className="flex min-h-0 flex-col outline-none"
        >
          {children}
        </Dialog>
      </AriaPopover>
    </DialogTrigger>
  );
}
