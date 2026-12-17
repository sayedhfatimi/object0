import { COLOR_THEMES, type ColorThemeId, type ThemeMode } from "./colorThemes";

/*
 * Relicensed MIT from FleetDeck by its author: the palette's theme commands
 * (FleetDeck's src/lib/commandPalette.ts). Its filterCommands isn't brought
 * over: object0's palette keeps cmdk's own filtering and ranking.
 */

/** One palette action per colour theme ("Colour theme: Nord", …). */
export function colorThemeCommands(current: ColorThemeId): {
  id: string;
  label: string;
  themeId: ColorThemeId;
  hint?: string;
}[] {
  return COLOR_THEMES.map((theme) => ({
    id: `color-theme-${theme.id}`,
    label: `Colour theme: ${theme.name}`,
    themeId: theme.id,
    hint: theme.id === current ? "Current" : undefined,
  }));
}

/**
 * The palette's three mode commands. Under a single-variant theme they are
 * disabled and carry the note as `note`: shown in place of the hint, and not
 * part of the text the palette searches.
 */
export function modeCommands(note: string | null): {
  id: string;
  label: string;
  mode: ThemeMode;
  note?: string;
  disabled: boolean;
}[] {
  return (
    [
      ["system", "Theme: Follow OS System"],
      ["light", "Theme: Light Mode"],
      ["dark", "Theme: Dark Mode"],
    ] as const
  ).map(([mode, label]) => ({
    id: `theme-${mode}`,
    label,
    mode,
    ...(note === null ? {} : { note }),
    disabled: note !== null,
  }));
}
