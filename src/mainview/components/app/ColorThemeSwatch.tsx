import type { ColorTheme } from "@/lib/colorThemes";

/**
 * Relicensed MIT from FleetDeck by its author. A theme's 2–3 signature
 * colours as overlapping dots, drawn from the registry's fixed hex values so
 * every option shows its own colours whichever theme is active.
 */
export function ColorThemeSwatch({ theme }: { theme: ColorTheme }) {
  return (
    <span aria-hidden="true" className="flex shrink-0 items-center -space-x-1">
      {theme.swatch.map((hex) => (
        <span
          key={hex}
          className="size-3.5 rounded-full ring-1 ring-border"
          style={{ backgroundColor: hex }}
        />
      ))}
    </span>
  );
}
