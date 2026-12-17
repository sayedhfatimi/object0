import { Button } from "@/components/app/Button";
import { ModalDialog } from "@/components/app/Overlay";

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
}

/**
 * An alert dialog: Escape cancels, a click outside doesn't (as the Base UI
 * alert dialog behaved).
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  destructive = false,
}: ConfirmDialogProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={title}
      role="alertdialog"
      isDismissable={false}
      showCloseButton={false}
      widthClass="max-w-sm"
      footer={
        <>
          <Button variant="outline" autoFocus onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-tertiary">{message}</p>
    </ModalDialog>
  );
}
