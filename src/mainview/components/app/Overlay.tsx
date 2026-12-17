import { HelpCircle, XClose } from "@untitledui/icons";
import { type ReactNode, useId, useRef } from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";
import { cn } from "@/lib/utils";
import { Button } from "./Button";
import { useInitialFocus } from "./useInitialFocus";

/*
 * Relicensed MIT from FleetDeck by its author. FleetDeck's SlideOver and
 * ModalDialog, adapted for object0: the title takes any node, the close
 * button and backdrop dismissal can be turned off (alert dialogs), and the
 * role can be `alertdialog`.
 */

interface OverlayProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  widthClass?: string;
  /** Draws the header's close (×) button. Default true. */
  showCloseButton?: boolean;
  /** Closes on a click outside. Escape always closes. Default true. */
  isDismissable?: boolean;
  /** `alertdialog` for confirmations. Default `dialog`. */
  role?: "dialog" | "alertdialog";
  /** Extra classes for the scrolling body. */
  bodyClassName?: string;
  /** Hides the header (the title is still read out to screen readers). */
  hideHeader?: boolean;
}

function OverlayHeader({
  title,
  description,
  descriptionId,
  hidden,
  padForClose,
}: {
  title: ReactNode;
  description?: ReactNode;
  descriptionId: string;
  hidden: boolean;
  padForClose: boolean;
}) {
  if (hidden) {
    return (
      <>
        <Heading slot="title" className="sr-only">
          {title}
        </Heading>
        {description && (
          <div id={descriptionId} className="sr-only">
            {description}
          </div>
        )}
      </>
    );
  }
  return (
    <div
      className={cn("border-b border-border px-6 py-4", padForClose && "pr-14")}
    >
      <Heading
        slot="title"
        className="flex items-center gap-2 text-base font-semibold text-foreground"
      >
        {title}
      </Heading>
      {description && (
        <div
          id={descriptionId}
          className="mt-0.5 text-xs text-muted-foreground"
        >
          {description}
        </div>
      )}
    </div>
  );
}

/**
 * The dialog's inside. The close button comes last in the DOM (drawn in the
 * top-right corner) and useInitialFocus focuses the first tabbable element
 * on open, so focus lands on the first field as it did with Base UI
 * (react-aria alone focuses the dialog element); an `autoFocus` child wins.
 */
function OverlayBody({
  title,
  description,
  onClose,
  showCloseButton,
  hideHeader,
  bodyClassName,
  children,
  footer,
}: Pick<
  OverlayProps,
  "title" | "description" | "onClose" | "bodyClassName" | "children" | "footer"
> & { showCloseButton: boolean; hideHeader: boolean }) {
  const descriptionId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  useInitialFocus(rootRef);
  return (
    <div ref={rootRef} className="contents">
      <OverlayHeader
        title={title}
        description={description}
        descriptionId={descriptionId}
        hidden={hideHeader}
        padForClose={showCloseButton}
      />
      <div
        className={cn(
          "min-h-0 flex-1 overflow-y-auto px-6 py-5",
          bodyClassName,
        )}
      >
        {children}
      </div>
      {footer && (
        <div className="flex items-center justify-end gap-2 border-t border-border bg-sidebar/80 px-6 py-4">
          {footer}
        </div>
      )}
      {showCloseButton && (
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3"
        >
          <XClose className="size-4" />
        </Button>
      )}
      <DescribedBy id={description ? descriptionId : undefined} />
    </div>
  );
}

/** Points the enclosing dialog's aria-describedby at its description. */
function DescribedBy({ id }: { id?: string }) {
  return id ? (
    <span
      hidden
      ref={(el) => {
        el?.closest("[role=dialog],[role=alertdialog]")?.setAttribute(
          "aria-describedby",
          id,
        );
      }}
    />
  ) : null;
}

/**
 * Untitled UI React Aria slide-over (`ModalOverlay` + `Modal` + `Dialog`)
 * from the right edge, with focus trapping, scroll locking, and Escape and
 * backdrop dismissal.
 */
export function SlideOver({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  widthClass = "max-w-md",
  showCloseButton = true,
  isDismissable = true,
  role = "dialog",
  bodyClassName,
  hideHeader = false,
}: OverlayProps) {
  return (
    <ModalOverlay
      isOpen={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      isDismissable={isDismissable}
      className={({ isEntering, isExiting }) =>
        cn(
          "fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]",
          isEntering &&
            "animate-[fd-overlay-in_240ms_cubic-bezier(0.16,1,0.3,1)_both]",
          isExiting && "animate-[fd-overlay-out_180ms_ease-in_both]",
        )
      }
    >
      <Modal
        className={({ isEntering, isExiting }) =>
          cn(
            "relative z-10 flex h-full w-full flex-col border-l border-border bg-card text-card-foreground shadow-2xl outline-none will-change-transform",
            widthClass,
            isEntering &&
              "animate-[fd-drawer-in_280ms_cubic-bezier(0.16,1,0.3,1)_both]",
            isExiting && "animate-[fd-drawer-out_200ms_ease-in_both]",
          )
        }
      >
        <Dialog
          role={role}
          className="relative flex h-full flex-col outline-none"
        >
          <OverlayBody
            title={title}
            description={description}
            onClose={onClose}
            showCloseButton={showCloseButton}
            hideHeader={hideHeader}
            bodyClassName={bodyClassName}
            footer={footer}
          >
            {children}
          </OverlayBody>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

/**
 * Untitled UI React Aria centred modal (`ModalOverlay` + `Modal` + `Dialog`)
 * with the same overlay, focus trapping and dismissal as `SlideOver`.
 */
export function ModalDialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  widthClass = "max-w-md",
  showCloseButton = true,
  isDismissable = true,
  role = "dialog",
  bodyClassName,
  hideHeader = false,
}: OverlayProps) {
  return (
    <ModalOverlay
      isOpen={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      isDismissable={isDismissable}
      className={({ isEntering, isExiting }) =>
        cn(
          "fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 backdrop-blur-[2px]",
          isEntering &&
            "animate-[fd-overlay-in_180ms_cubic-bezier(0.16,1,0.3,1)_both]",
          isExiting && "animate-[fd-overlay-out_140ms_ease-in_both]",
        )
      }
    >
      <Modal
        className={({ isEntering, isExiting }) =>
          cn(
            "flex max-h-[85vh] w-full flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl outline-none will-change-transform",
            widthClass,
            isEntering &&
              "animate-[fd-modal-in_200ms_cubic-bezier(0.16,1,0.3,1)_both]",
            isExiting && "animate-[fd-modal-out_140ms_ease-in_both]",
          )
        }
      >
        <Dialog
          role={role}
          className="relative flex min-h-0 flex-col outline-none"
        >
          <OverlayBody
            title={title}
            description={description}
            onClose={onClose}
            showCloseButton={showCloseButton}
            hideHeader={hideHeader}
            bodyClassName={bodyClassName}
            footer={footer}
          >
            {children}
          </OverlayBody>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

/**
 * Subtle inline help-circle icon backed by the Untitled UI `Tooltip`, so
 * dense explanations stay tucked into hover hints.
 */
export function InfoTooltip({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <Tooltip title={title} description={description} arrow delay={180}>
      <TooltipTrigger
        aria-label={title}
        className="inline-flex cursor-help items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <HelpCircle className="size-3.5" />
      </TooltipTrigger>
    </Tooltip>
  );
}
