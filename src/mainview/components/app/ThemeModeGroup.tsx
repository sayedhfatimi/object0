import {
  ButtonGroup,
  ButtonGroupItem,
} from "@/components/base/button-group/button-group";
import { getColorTheme, onlyVariantNote } from "@/lib/colorThemes";
import { IconMonitor, IconMoon, IconSun } from "@/lib/icons";
import { cn } from "@/lib/utils";
import { type Theme, useThemeStore } from "@/stores/useThemeStore";

const MODES = [
  { id: "system", label: "System", Icon: IconMonitor },
  { id: "light", label: "Light", Icon: IconSun },
  { id: "dark", label: "Dark", Icon: IconMoon },
] as const;

/**
 * FleetDeck's System / Light / Dark button group. Disabled, with FleetDeck's
 * note, while the colour theme ships a single variant. `compact` draws icons
 * only (the title bar); otherwise labels and the note show (Settings).
 */
export function ThemeModeGroup({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const colorTheme = useThemeStore((s) => s.colorTheme);
  const note = onlyVariantNote(getColorTheme(colorTheme));

  const group = (
    <ButtonGroup
      size="sm"
      aria-label="Theme preference"
      isDisabled={note !== null}
      disallowEmptySelection
      selectedKeys={[theme]}
      onSelectionChange={(keys) => {
        const first = Array.from(keys)[0];
        if (first === "system" || first === "light" || first === "dark") {
          setTheme(first as Theme);
        }
      }}
      className={cn(!compact && "grid w-full grid-cols-3", className)}
    >
      {MODES.map(({ id, label, Icon }) => (
        <ButtonGroupItem
          key={id}
          id={id}
          aria-label={compact ? `${label} theme` : undefined}
          className={cn(
            compact
              ? "h-7 justify-center px-2 py-0 not-last:pr-2 data-icon-only:px-2"
              : "justify-center px-2 py-1.5 text-xs",
          )}
          iconLeading={<Icon className="size-3.5 shrink-0" />}
        >
          {compact ? undefined : label}
        </ButtonGroupItem>
      ))}
    </ButtonGroup>
  );

  if (compact) {
    // Disabled buttons show no tooltip; the wrapper's hint carries the note.
    return (
      <span title={note ?? "Theme (Ctrl+\\ cycles)"} className="inline-flex">
        {group}
      </span>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      {group}
      {note && (
        <p className="text-center text-[11px] text-muted-foreground">{note}</p>
      )}
    </div>
  );
}
