import { useState } from "react";
import { Button } from "@/components/app/Button";
import { ModalDialog } from "@/components/app/Overlay";
import { IconKeyboard } from "@/lib/icons";

const SHORTCUTS: { combo: string; label: string }[] = [
  { combo: "Ctrl+K", label: "Command Palette" },
  { combo: "Ctrl+B", label: "Toggle Sidebar" },
  { combo: "Ctrl+J", label: "Toggle Job Panel" },
  { combo: "Ctrl+\\", label: "Cycle Theme (System, Light, Dark)" },
  { combo: "Ctrl+,", label: "Open Settings" },
  { combo: "↑ / ↓", label: "Navigate rows" },
  { combo: "Space", label: "Toggle selection" },
  { combo: "Enter", label: "Open folder" },
  { combo: "F2", label: "Rename file" },
  { combo: "Ctrl+A", label: "Select all" },
  { combo: "Esc", label: "Clear selection" },
  { combo: "Backspace", label: "Go back" },
];

export function KeyboardShortcutsDialog() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        className="no-drag"
        onClick={() => setOpen(true)}
        title="Keyboard Shortcuts"
        aria-label="Keyboard shortcuts"
      >
        <IconKeyboard className="size-4" />
      </Button>
      <ModalDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Keyboard Shortcuts"
        description="Quick reference for available keyboard shortcuts."
        widthClass="max-w-md"
      >
        <div className="flex flex-col gap-1.5 text-sm">
          {SHORTCUTS.map((s) => (
            <div
              key={s.label}
              className="flex items-center justify-between gap-4"
            >
              <span className="text-foreground/60">{s.label}</span>
              <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground/70">
                {s.combo}
              </kbd>
            </div>
          ))}
        </div>
      </ModalDialog>
    </>
  );
}
