import {
  type ColorTheme,
  cssVarsFor,
  hexToHsl,
  type ThemeVariant,
} from "./colorThemes";

/**
 * Relicensed MIT from FleetDeck by its author.
 *
 * Every text colour the app draws on a theme surface, one row per pair, with
 * a place it is drawn. The rows and their `where` notes come from FleetDeck,
 * which shares this token bridge and these components; the pairs are token
 * pairs, so the check holds for object0's use of the same tokens. `textContrast.test.ts` holds each row to WCAG AA for
 * normal text (4.5:1) in every variant of the nine colour themes, resolving
 * the tokens through uui-theme.css with the variant's palette applied, so
 * light/dark differences in the stylesheet (e.g. --uui-util-brand-700) are
 * followed exactly.
 *
 * Icons (`text-fg-*`), disabled text and decorative dots are not text and are
 * left out.
 */

/** A surface: a CSS variable, optionally translucent over another surface. */
export interface Layer {
  token: string;
  /** Extra opacity from a Tailwind modifier such as `bg-card/92`. */
  alpha?: number;
  /** What a translucent layer sits on (default: the page background). */
  over?: Layer;
}

export interface TextPair {
  /** Stable id: keys the 54d4dd9 floors. */
  id: string;
  /** Component and the file:line where the pair is drawn. */
  where: string;
  /** A CSS variable, or `#ffffff` for the tooltip's literal `text-white`. */
  text: string;
  /** Extra opacity from a modifier such as `text-sidebar-foreground/80`. */
  textAlpha?: number;
  on: Layer;
  /**
   * Valeon's own ratio where Valeon fails 4.5:1 at this place. Such a row is
   * held to its value at 54d4dd9 instead of 4.5:1 in that variant.
   */
  exempt?: Partial<Record<ThemeVariant, number>>;
}

const PAGE: Layer = { token: "--background" };
/** `Card`: `bg-bg-primary/92` over the page. */
const CARD: Layer = { token: "--card", alpha: 0.92, over: PAGE };
/** Opaque cards: dialogs, slide-overs, toasts, buttons, badges. */
const CARD_SOLID: Layer = { token: "--card" };
const POPOVER: Layer = { token: "--popover" };
/** The sidebar: `bg-sidebar/92` over the page. */
const SIDEBAR: Layer = { token: "--sidebar", alpha: 0.92, over: PAGE };
/** The selected-item fill. */
const FILL: Layer = { token: "--sidebar-accent" };
/** Update and sandbox bars: `bg-bg-brand-primary/95` over the page. */
const BAR: Layer = { token: "--sidebar-accent", alpha: 0.95, over: PAGE };
/** Hovered buttons and menu items (`bg-primary_hover`). */
const HOVER: Layer = { token: "--secondary" };
/** `bg-muted` / `bg-tertiary`. */
const MUTED: Layer = { token: "--muted" };
/** Inputs and selects: `bg-background/70` inside a card. */
const INPUT: Layer = { token: "--background", alpha: 0.7, over: CARD };

const tint = (token: string, over: Layer): Layer => ({ token, over });

export const TEXT_PAIRS: readonly TextPair[] = [
  // Page
  {
    id: "page-title",
    where: "Page title (InstancesPage.tsx:370)",
    text: "--uui-text-primary",
    on: PAGE,
  },
  {
    id: "page-subtitle",
    where: "Page subtitle (InstancesPage.tsx:373)",
    text: "--uui-text-tertiary",
    on: PAGE,
    exempt: { light: 3.86 },
  },
  {
    id: "unselected-tab",
    where: "Unselected tab (tabs.tsx:244)",
    text: "--uui-text-quaternary",
    on: PAGE,
    exempt: { light: 3.86 },
  },
  {
    id: "selected-underline-tab",
    where: "Selected underline tab (tabs.tsx:77)",
    text: "--uui-text-brand-secondary",
    on: PAGE,
  },
  {
    id: "tab-count-neutral-badge",
    where: "Tab count, neutral badge (badges.tsx:22)",
    text: "--uui-util-neutral-700",
    on: { token: "--uui-util-neutral-50" },
  },
  {
    id: "warning-callout",
    where: "Warning callout (UsagePage.tsx:168, DashboardPage.tsx:331)",
    text: "--uui-text-warning-primary",
    on: tint("--uui-bg-warning-primary", PAGE),
  },
  {
    id: "start-up-error-callout",
    where: "Start-up error callout (App.tsx:467)",
    text: "--uui-text-error-primary",
    on: tint("--uui-bg-error-primary", PAGE),
    exempt: { light: 3.82, dark: 3.68 },
  },
  {
    id: "start-up-error-details",
    where: "Start-up error details (App.tsx:382)",
    text: "--status-error",
    on: MUTED,
    exempt: { light: 4.16, dark: 3.75 },
  },
  {
    id: "tertiary-button",
    where: "Tertiary button (button.tsx:78)",
    text: "--uui-text-tertiary",
    on: PAGE,
    exempt: { light: 3.86 },
  },

  // Cards
  {
    id: "card-title",
    where: "Card title (Card.tsx:41)",
    text: "--uui-text-primary",
    on: CARD,
  },
  {
    id: "card-description",
    where: "Card description (Card.tsx:43)",
    text: "--uui-text-tertiary",
    on: CARD,
    exempt: { light: 4.13 },
  },
  {
    id: "quaternary-text",
    where: "Quaternary text (UsagePage.tsx:233)",
    text: "--uui-text-quaternary",
    on: CARD,
    exempt: { light: 4.13 },
  },
  {
    id: "field-label",
    where: "Field label (Controls.tsx:39)",
    text: "--secondary-foreground",
    on: CARD,
  },
  {
    id: "inline-error",
    where: "Inline error (InstancesPage.tsx:651)",
    text: "--uui-text-error-primary",
    on: CARD,
    exempt: { dark: 3.91 },
  },
  {
    id: "copied-confirmation",
    where: "Copied confirmation (DashboardPage.tsx:504)",
    text: "--uui-text-success-primary",
    on: CARD,
  },
  {
    id: "link-button",
    where: "Link button (button.tsx:85)",
    text: "--uui-text-brand-secondary",
    on: CARD,
  },
  {
    id: "link-button-hover",
    where: "Link button hover (button.tsx:85)",
    text: "--uui-text-brand-secondary-hover",
    on: CARD,
  },
  {
    id: "neutral-badge-on-a-card",
    where: "Neutral badge on a card (ResourceBadge.tsx:49)",
    text: "--uui-util-neutral-700",
    on: { token: "--uui-util-neutral-50" },
  },
  {
    id: "brand-badge",
    where: "Brand badge (badges.tsx:28)",
    text: "--uui-util-brand-700",
    on: { token: "--uui-util-brand-50" },
  },
  {
    id: "success-badge",
    where: "Success badge (badges.tsx:46)",
    text: "--uui-util-green-700",
    on: tint("--uui-util-green-50", CARD),
    exempt: { light: 4.26 },
  },
  {
    id: "warning-badge",
    where: "Warning badge, e.g. Missing (InstancesPage.tsx:502)",
    text: "--uui-util-yellow-700",
    on: tint("--uui-util-yellow-50", CARD),
  },
  {
    id: "error-badge",
    where: "Error badge (badges.tsx:34, ActivityPage.tsx:160)",
    text: "--uui-util-red-700",
    on: tint("--uui-util-red-50", CARD),
    exempt: { light: 4.09, dark: 3.39 },
  },
  {
    id: "status-badge-with-dot",
    where: "Status badge with dot (badges.tsx:140)",
    text: "--uui-text-secondary",
    on: CARD_SOLID,
  },
  {
    id: "server-status-badge",
    where: "Server status badge (ResourceBadge.tsx:37)",
    text: "--foreground",
    on: CARD_SOLID,
  },
  {
    id: "secondary-button",
    where: "Secondary button (button.tsx:71)",
    text: "--uui-text-secondary",
    on: CARD_SOLID,
  },
  {
    id: "secondary-button-hover",
    where: "Secondary button hover (button.tsx:71)",
    text: "--uui-text-secondary-hover",
    on: HOVER,
  },
  {
    id: "tertiary-button-hover",
    where: "Tertiary button hover (button.tsx:78)",
    text: "--uui-text-tertiary-hover",
    on: HOVER,
  },
  {
    id: "destructive-secondary-button",
    where: "Destructive secondary button (button.tsx:112)",
    text: "--uui-text-error-primary",
    on: CARD_SOLID,
    exempt: { dark: 3.88 },
  },
  {
    id: "destructive-secondary-button-hover",
    where: "Destructive button hover (button.tsx:112)",
    text: "--uui-text-error-primary-hover",
    on: tint("--uui-bg-error-primary", CARD_SOLID),
  },
  {
    id: "error-callout-in-a-card",
    where: "Error callout in a card (SettingsPage.tsx:824)",
    text: "--uui-text-error-primary",
    on: tint("--uui-bg-error-primary", CARD),
    exempt: { light: 4.09, dark: 3.39 },
  },
  {
    id: "input-and-select-text",
    where: "Input and select text (Controls.tsx:196, :266)",
    text: "--foreground",
    on: INPUT,
  },
  {
    id: "textarea-placeholder",
    where: "Textarea placeholder (Controls.tsx:266)",
    text: "--placeholder",
    on: INPUT,
    exempt: { light: 2.63 },
  },
  {
    id: "input-placeholder",
    where: "Input placeholder (input.tsx:171)",
    text: "--uui-text-placeholder",
    on: CARD_SOLID,
    exempt: { light: 4.16 },
  },

  // Popovers, menus, dialogs, palette, toasts
  {
    id: "menu-item",
    where: "Menu item (dropdown.tsx:164)",
    text: "--uui-text-secondary",
    on: POPOVER,
  },
  {
    id: "focused-menu-item",
    where: "Focused menu item (dropdown.tsx:165)",
    text: "--uui-text-secondary-hover",
    on: HOVER,
  },
  {
    id: "menu-item-addon",
    where: "Menu item addon (dropdown.tsx:174)",
    text: "--uui-text-quaternary",
    on: POPOVER,
    exempt: { light: 4.16 },
  },
  {
    id: "menu-item-addon-focused",
    where:
      "Menu item addon on a focused or hovered item, e.g. the context menu's shortcuts and firewall preset summaries (dropdown.tsx:174 on :128, :130; AppShell.tsx:421, InfrastructurePage.tsx:390)",
    text: "--uui-text-quaternary",
    on: HOVER,
    exempt: { light: 3.54 },
  },
  {
    id: "destructive-menu-item-focused",
    where: "Destructive menu item, focused (dropdown.tsx:166)",
    text: "--uui-text-error-primary-hover",
    on: tint("--uui-bg-error-primary", POPOVER),
  },
  {
    id: "palette-and-select-row",
    where: "Palette and select row (CommandPalette.tsx:320, Controls.tsx:237)",
    text: "--popover-foreground",
    on: POPOVER,
  },
  {
    id: "palette-row-hint",
    where: "Palette row hint (CommandPalette.tsx:326)",
    text: "--muted-foreground",
    on: POPOVER,
    exempt: { light: 4.16 },
  },
  {
    id: "focused-palette-and-select-row",
    where:
      "Focused palette and select row (CommandPalette.tsx:320, Controls.tsx:237)",
    text: "--sidebar-accent-foreground",
    on: FILL,
  },
  {
    id: "focused-palette-row-hint",
    where: "Focused palette row hint (CommandPalette.tsx:326)",
    text: "--muted-foreground",
    on: FILL,
    exempt: { light: 3.3 },
  },
  {
    id: "palette-shortcut-key",
    where: "Palette shortcut key (CommandPalette.tsx:296)",
    text: "--muted-foreground",
    on: MUTED,
    exempt: { light: 3.61 },
  },
  {
    id: "dialog-title",
    where: "Dialog title (Overlay.tsx:64)",
    text: "--foreground",
    on: CARD_SOLID,
  },
  {
    id: "dialog-description",
    where: "Dialog description (Overlay.tsx:69)",
    text: "--muted-foreground",
    on: CARD_SOLID,
    exempt: { light: 4.16 },
  },
  {
    id: "error-callout-in-a-dialog",
    where: "Error callout in a dialog (AdoptDialog.tsx:126)",
    text: "--uui-text-error-primary",
    on: tint("--uui-bg-error-primary", CARD_SOLID),
    exempt: { light: 4.11, dark: 3.36 },
  },
  {
    id: "toast",
    where: "Toast (Toast.tsx:19)",
    text: "--card-foreground",
    on: CARD_SOLID,
  },

  // Sidebar
  {
    id: "nav-item",
    where: "Nav item (AppShell.tsx:262)",
    text: "--sidebar-foreground",
    textAlpha: 0.8,
    on: SIDEBAR,
  },
  {
    id: "selected-nav-item",
    where: "Selected nav item (AppShell.tsx:261)",
    text: "--sidebar-accent-foreground",
    on: FILL,
  },
  {
    id: "hovered-nav-item",
    where: "Hovered nav item (AppShell.tsx:262)",
    text: "--sidebar-foreground",
    on: { token: "--sidebar-accent", alpha: 0.6, over: SIDEBAR },
  },
  {
    id: "running-count",
    where: "Running count (AppShell.tsx:270)",
    text: "--uui-text-secondary",
    on: MUTED,
  },
  {
    id: "single-variant-note",
    where: "Single-variant note (AppShell.tsx:342)",
    text: "--muted-foreground",
    on: SIDEBAR,
    exempt: { light: 3.7 },
  },
  {
    id: "mode-buttons",
    where: "Mode buttons (button-group.tsx:24)",
    text: "--uui-text-secondary",
    on: CARD_SOLID,
  },
  {
    id: "selected-mode-button",
    where: "Selected mode button (button-group.tsx:30)",
    text: "--uui-text-secondary-hover",
    on: HOVER,
  },

  // The selected-item fill: bars, banners, focused rows
  {
    id: "update-bar",
    where: "Update bar (AppShell.tsx:357)",
    text: "--uui-text-primary",
    on: BAR,
  },
  {
    id: "sandbox-bar",
    where: "Sandbox bar (AppShell.tsx:386)",
    text: "--uui-text-secondary",
    on: BAR,
  },
  {
    id: "bar-tertiary-button",
    where: "Bar tertiary button, e.g. Sandbox Tools (AppShell.tsx:363, :392)",
    text: "--uui-text-tertiary",
    on: BAR,
    exempt: { light: 3.33 },
  },
  {
    id: "onboarding-prompt-title",
    where: "Onboarding prompt title (DashboardPage.tsx:299)",
    text: "--uui-text-primary",
    on: FILL,
  },
  {
    id: "onboarding-prompt-text",
    where: "Onboarding prompt text (DashboardPage.tsx:302)",
    text: "--uui-text-secondary",
    on: FILL,
  },
  {
    id: "settings-update-card",
    where: "Settings update card (SettingsPage.tsx:831, :835)",
    text: "--uui-text-secondary",
    on: FILL,
  },
  {
    id: "settings-notice-and-selected-mode",
    where: "Settings notice and selected mode (SettingsPage.tsx:285, :591)",
    text: "--uui-text-brand-primary",
    on: FILL,
  },
  {
    id: "focused-activity-row-text",
    where: "Focused activity row text (ActivityPage.tsx:463)",
    text: "--uui-text-primary",
    on: FILL,
  },
  {
    id: "focused-activity-row-detail",
    where: "Focused activity row detail (ActivityPage.tsx:466)",
    text: "--uui-text-tertiary",
    on: FILL,
    exempt: { light: 3.3 },
  },
  {
    id: "focused-activity-row-time",
    where: "Focused activity row time (ActivityPage.tsx:471)",
    text: "--uui-text-quaternary",
    on: FILL,
    exempt: { light: 3.3 },
  },
  {
    id: "selected-tab-pill",
    where: "Selected tab pill (tabs.tsx:51)",
    text: "--uui-text-brand-secondary",
    on: FILL,
  },

  // Brand and destructive fills, tooltips
  {
    id: "primary-button",
    where: "Primary button (button.tsx:62)",
    text: "--uui-text-primary-on-brand",
    on: { token: "--primary" },
  },
  {
    id: "primary-button-hover",
    where: "Primary button hover (button.tsx:62)",
    text: "--uui-text-primary-on-brand",
    on: { token: "--brand-solid-hover" },
  },
  {
    id: "destructive-button",
    where: "Destructive button (button.tsx:103)",
    text: "--destructive-foreground",
    on: { token: "--destructive" },
    exempt: { dark: 3.88 },
  },
  {
    id: "destructive-button-hover",
    where: "Destructive button hover (button.tsx:103)",
    text: "--destructive-foreground",
    on: { token: "--destructive-solid-hover" },
    exempt: { dark: 3.17 },
  },
  {
    id: "tooltip-title",
    where: "Tooltip title (tooltip.tsx:116)",
    text: "#ffffff",
    on: { token: "--uui-bg-primary-solid" },
  },
  {
    id: "tooltip-text",
    where: "Tooltip text (tooltip.tsx:119)",
    text: "--uui-tooltip-supporting",
    on: { token: "--uui-bg-primary-solid" },
  },
  // Added after review: places the first inventory missed
  {
    id: "quick-actions-button",
    where: "Quick actions… button (AppShell.tsx:237)",
    text: "--muted-foreground",
    on: { token: "--card", alpha: 0.7, over: SIDEBAR },
    exempt: { light: 4.02 },
  },
  {
    id: "dialog-footer-text",
    where: "Slide-over and dialog footer (Overlay.tsx:86, :174)",
    text: "--muted-foreground",
    on: { token: "--sidebar", alpha: 0.8, over: CARD_SOLID },
    exempt: { light: 3.78 },
  },
  {
    id: "select-placeholder",
    where: "Select placeholder (Controls.tsx:204)",
    text: "--muted-foreground",
    on: INPUT,
    exempt: { light: 3.94 },
  },
  {
    id: "palette-search-placeholder",
    where: "Palette search placeholder (CommandPalette.tsx:294)",
    text: "--muted-foreground",
    on: POPOVER,
    exempt: { light: 4.16 },
  },
  {
    id: "background-panel-text",
    where:
      "Secondary text on a background panel (SettingsPage.tsx:592, ActivityPage.tsx:488, RegionsPage.tsx:48, InstancesPage.tsx:930)",
    text: "--uui-text-secondary",
    on: PAGE,
  },
  {
    id: "hovered-menu-item",
    where: "Hovered, not focused, menu item (dropdown.tsx:128 with :164)",
    text: "--uui-text-secondary",
    on: HOVER,
  },
  // Added in the third review: hovered rows, empty states, hovers
  {
    id: "table-header",
    where: "Table header (CatalogPage.tsx:169, :235, UsagePage.tsx:194)",
    text: "--uui-text-tertiary",
    on: PAGE,
    exempt: { light: 3.86 },
  },
  {
    id: "hovered-instance-row-text",
    where: "Hovered instance row, name (InstancesPage.tsx:469)",
    text: "--uui-text-primary",
    on: { token: "--background", alpha: 0.7, over: CARD },
  },
  {
    id: "hovered-instance-row-secondary",
    where:
      "Hovered instance row, IP and rate (InstancesPage.tsx:469 with :506, :509)",
    text: "--uui-text-secondary",
    on: { token: "--background", alpha: 0.7, over: CARD },
  },
  {
    id: "hovered-instance-row-muted",
    where:
      "Hovered instance row, location and age (InstancesPage.tsx:469 with :485, :493, :517)",
    text: "--uui-text-tertiary",
    on: { token: "--background", alpha: 0.7, over: CARD },
    exempt: { light: 3.94 },
  },
  {
    id: "hovered-table-row-text",
    where:
      "Hovered table row, Dashboard, Usage and Catalog (DashboardPage.tsx:444, UsagePage.tsx:226, CatalogPage.tsx:184)",
    text: "--uui-text-primary",
    on: { token: "--background", alpha: 0.6, over: CARD },
  },
  {
    id: "hovered-table-row-secondary",
    where:
      "Hovered table row, secondary cells (DashboardPage.tsx:467, UsagePage.tsx:231, CatalogPage.tsx:192)",
    text: "--uui-text-secondary",
    on: { token: "--background", alpha: 0.6, over: CARD },
  },
  {
    id: "hovered-table-row-muted",
    where:
      "Hovered table row, muted cells (DashboardPage.tsx:456, UsagePage.tsx:251, CatalogPage.tsx:196)",
    text: "--uui-text-tertiary",
    on: { token: "--background", alpha: 0.6, over: CARD },
    exempt: { light: 3.97 },
  },
  {
    id: "empty-state-title",
    where:
      "Empty state title in a card (Overlay.tsx:234 on :219; InstancesPage.tsx:422)",
    text: "--foreground",
    on: { token: "--background", alpha: 0.4, over: CARD },
  },
  {
    id: "empty-state-description",
    where:
      "Empty state description in a card (Overlay.tsx:237 on :219; InstancesPage.tsx:422)",
    text: "--muted-foreground",
    on: { token: "--background", alpha: 0.4, over: CARD },
    exempt: { light: 4.02 },
  },
  {
    id: "empty-state-description-in-slide-over",
    where:
      "Empty state description in a slide-over (Overlay.tsx:237 on :219; NoProvidersState in AdoptDialog.tsx:122)",
    text: "--muted-foreground",
    on: { token: "--background", alpha: 0.4, over: CARD_SOLID },
    exempt: { light: 4.03 },
  },
  {
    id: "hovered-destructive-menu-item",
    where:
      "Hovered, not focused, destructive menu item (dropdown.tsx:127 with :164)",
    text: "--uui-text-error-primary",
    on: tint("--uui-bg-error-primary", POPOVER),
    exempt: { light: 4.11, dark: 3.36 },
  },
  {
    id: "quick-actions-button-hover",
    where: "Quick actions… button, hovered (AppShell.tsx:237)",
    text: "--foreground",
    on: { token: "--card", alpha: 0.7, over: SIDEBAR },
  },
  // object0's sidebar lists (opaque bg-sidebar). A selected profile,
  // bucket or favourite row uses the selected-item fill, and everything on
  // it (name, provider badge and icon, pin star) uses its foreground.
  {
    id: "o0-list-row",
    where:
      "object0: profile and bucket rows (ProfileList.tsx:57, BucketList.tsx:59)",
    text: "--sidebar-foreground",
    on: { token: "--sidebar" },
  },
  {
    id: "o0-provider-badge",
    where:
      "object0: provider badge on a profile row, outlined, no fill (ProfileList.tsx)",
    text: "--sidebar-foreground",
    textAlpha: 0.85,
    on: { token: "--sidebar" },
  },
  {
    id: "o0-selected-list-row",
    where:
      "object0: selected profile, bucket or favourite row, with its outlined provider badge, icons and star (ProfileList.tsx, BucketList.tsx, SidebarFavorites.tsx)",
    text: "--sidebar-accent-foreground",
    on: FILL,
  },
  {
    id: "o0-hovered-profile-row",
    where:
      "object0: hovered profile row, name and badge (ProfileList.tsx:57, :76)",
    text: "--sidebar-accent-foreground",
    on: FILL,
  },
  {
    id: "o0-favourite-profile-line",
    where: "object0: a favourite's profile name (SidebarFavorites.tsx:64)",
    text: "--sidebar-foreground",
    textAlpha: 0.85,
    on: { token: "--sidebar" },
  },
  {
    id: "o0-bucket-section-label",
    where: "object0: Pinned and All Buckets labels (BucketList.tsx:102, :108)",
    text: "--sidebar-foreground",
    textAlpha: 0.85,
    on: { token: "--sidebar" },
  },
  {
    id: "o0-palette-selected-hint",
    where:
      "object0: hint and icons on the selected palette or search item (CommandPalette.tsx:384, ObjectSearchDialog.tsx:103, :123)",
    text: "--sidebar-accent-foreground",
    on: FILL,
  },
  {
    id: "o0-jobs-badge",
    where: "object0: running jobs count (TopBar.tsx:152)",
    text: "--background",
    on: { token: "--status-pending" },
  },
  {
    id: "o0-live-sync-badge",
    where: "object0: live sync count (TopBar.tsx:179)",
    text: "--background",
    on: { token: "--status-running" },
  },
  // Not listed: toast descriptions. Sonner draws them in its own fixed
  // colours, not theme tokens; the lowest is 8.23:1.
];

/**
 * object0's warning amber (`--warning`, src/mainview/index.css), one value
 * per light/dark variant for every colour theme: the bridge has no warning
 * hue. `warningContrast.test.ts` holds every pair below in every variant of
 * every theme: icons, and badge or callout text on an amber tint, to 3:1
 * (WCAG 1.4.11, the owner's requirement); amber text on a plain surface to
 * 4.5:1.
 */
export interface AmberPair {
  id: string;
  where: string;
  on: Layer;
  /** Extra opacity on the amber, from a modifier or a dimmed row. */
  textAlpha?: number;
  /** "icon" (icons, and text on an amber tint) needs 3:1; "text" 4.5:1. */
  kind: "icon" | "text";
}

const TABLE_SELECTED: Layer = { token: "--primary", alpha: 0.1, over: PAGE };
const TABLE_HOVER: Layer = { token: "--muted", alpha: 0.5, over: PAGE };
const TILE_SELECTED: Layer = { token: "--primary", alpha: 0.2, over: PAGE };
const ROW_HOVER_ON_POPOVER: Layer = {
  token: "--muted",
  alpha: 0.8,
  over: POPOVER,
};
const GHOST_HOVER_ON_CARD: Layer = { token: "--secondary", over: CARD_SOLID };
const amberTint = (alpha: number): Layer => ({
  token: "--warning",
  alpha,
  over: CARD_SOLID,
});

export const AMBER_PAIRS: readonly AmberPair[] = [
  {
    id: "amber-icon-table-row",
    where: "Folder icon on a table row (ObjectTable.tsx:267, FileIcon.tsx:107)",
    on: PAGE,
    kind: "icon",
  },
  {
    id: "amber-icon-table-row-selected",
    where: "Folder icon on a selected table row (ObjectTable.tsx:248)",
    on: TABLE_SELECTED,
    kind: "icon",
  },
  {
    id: "amber-icon-table-row-hovered",
    where: "Folder icon on a hovered table row (ObjectTable.tsx:249)",
    on: TABLE_HOVER,
    kind: "icon",
  },
  {
    id: "amber-icon-grid-tile",
    where: "Folder icon on a grid tile (ObjectGrid.tsx:121)",
    on: CARD_SOLID,
    kind: "icon",
  },
  {
    id: "amber-icon-grid-tile-selected",
    where: "Folder icon on a selected grid tile (ObjectGrid.tsx:120)",
    on: TILE_SELECTED,
    kind: "icon",
  },
  {
    id: "amber-icon-search",
    where: "Folder icon in object search (ObjectSearchDialog.tsx:103)",
    on: POPOVER,
    kind: "icon",
  },
  {
    id: "amber-icon-star",
    where:
      "Pinned bucket and favourite stars (BucketList.tsx:81, SidebarFavorites.tsx:81)",
    on: { token: "--sidebar" },
    kind: "icon",
  },
  {
    id: "amber-icon-done-job",
    where:
      "Cancelled or move icon on a finished job, dimmed to 80% (JobItem.tsx:167)",
    on: POPOVER,
    textAlpha: 0.8,
    kind: "icon",
  },
  {
    id: "amber-icon-done-job-hovered",
    where: "Finished job icon on a hovered row (JobItem.tsx:166)",
    on: ROW_HOVER_ON_POPOVER,
    kind: "icon",
  },
  {
    id: "amber-icon-ghost-hover",
    where:
      "Amber icon or label on a hovered ghost button (SyncRuleCard.tsx:304, FolderSyncPanel.tsx:190)",
    on: GHOST_HOVER_ON_CARD,
    kind: "icon",
  },
  {
    id: "amber-icon-muted",
    where: "Recovery warning icon on a muted panel (RecoveryFlow.tsx:102)",
    on: MUTED,
    kind: "icon",
  },
  {
    id: "amber-on-tint-10",
    where:
      "Warning callout text and icon on a 10% amber tint (SyncDialog.tsx:249, TransferDialog.tsx:258, RecoveryFlow.tsx:113)",
    on: amberTint(0.1),
    kind: "icon",
  },
  {
    id: "amber-on-tint-15",
    where:
      "Expired and conflict badges on a 15% amber tint (ShareHistory.tsx:176, SyncRuleCard.tsx:56)",
    on: amberTint(0.15),
    kind: "icon",
  },
  {
    id: "amber-on-tint-20",
    where:
      "Badges and the key icon on a 20% amber tint (FolderSyncPanel.tsx:152, SyncRuleCard.tsx:167, RecoveryKeyDisplay.tsx:61)",
    on: amberTint(0.2),
    kind: "icon",
  },
  {
    id: "amber-on-tint-5",
    where:
      "Recent conflicts block on a 5% amber tint (FolderSyncPanel.tsx:267)",
    on: amberTint(0.05),
    kind: "icon",
  },
  {
    id: "amber-on-tint-10-card92",
    where:
      "Recovery callout on a 10% amber tint in a 92% card (RecoveryFlow.tsx:113)",
    on: { token: "--warning", alpha: 0.1, over: CARD },
    kind: "icon",
  },
  {
    id: "amber-on-tint-15-hovered-row",
    where: "Expiry badge on a hovered share row (ShareHistory.tsx:176)",
    on: { token: "--warning", alpha: 0.15, over: GHOST_HOVER_ON_CARD },
    kind: "icon",
  },
  {
    id: "amber-text-muted",
    where: "Files-to-update count on a muted panel (SyncDialog.tsx:262)",
    on: MUTED,
    kind: "text",
  },
  {
    id: "amber-text-card",
    where:
      "Amber text on cards, dialogs and slide-overs: the status bar, the sync panel, rule cards (StatusBar.tsx, FolderSyncPanel.tsx, SyncRuleCard.tsx:314)",
    on: CARD_SOLID,
    kind: "text",
  },
];

// --- Resolving tokens through the stylesheet ---

export type Decls = Record<string, string>;

function block(css: string, selector: RegExp): Decls {
  const start = css.search(selector);
  if (start < 0) throw new Error(`No block for ${selector}`);
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  const body = css.slice(open + 1, close).replace(/\/\*[\s\S]*?\*\//g, "");
  const decls: Decls = {};
  for (const match of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    decls[match[1] as string] = (match[2] as string).trim();
  }
  return decls;
}

/**
 * The declarations in effect on `<html>` for a variant: `:root`, then
 * `.dark` for dark, then the theme's inline palette (Valeon has none).
 */
export function declsFor(
  css: string,
  theme: ColorTheme,
  variant: ThemeVariant,
): Decls {
  const root = block(css, /:root\s*\{/);
  const dark =
    variant === "dark" ? block(css, /\.dark,\s*\.dark-mode\s*\{/) : {};
  return { ...root, ...dark, ...cssVarsFor(theme, variant) };
}

function resolve(decls: Decls, value: string, depth = 0): string {
  if (depth > 20) throw new Error(`var() loop in ${value}`);
  return value.replace(/var\((--[\w-]+)\)/g, (_, name: string) => {
    const inner = decls[name];
    if (inner === undefined) throw new Error(`Undefined ${name}`);
    return resolve(decls, inner, depth + 1);
  });
}

/** A token as an HSL triplet, alpha folded in: `"h s% l% / a"`. */
function colourOf(decls: Decls, token: string, alpha = 1): string {
  if (token.startsWith("#")) return hexToHsl(token);
  const raw = decls[token];
  if (raw === undefined) throw new Error(`Undefined ${token}`);
  const value = resolve(decls, raw)
    .replace(/^hsl\((.*)\)$/, "$1")
    .trim();
  const [hsl, a] = value.split("/").map((s) => s.trim());
  const total = (a === undefined ? 1 : Number(a)) * alpha;
  return total === 1 ? (hsl ?? "") : `${hsl} / ${total}`;
}

type Rgb = [number, number, number];

/** An HSL triplet (with optional `/ alpha`) as unrounded 0–255 RGB + alpha. */
function parse(triplet: string): { rgb: Rgb; alpha: number } {
  const [hsl, a] = triplet.split("/").map((t) => t.trim());
  const [h0, s0, l0] = (hsl ?? "")
    .split(/\s+/)
    .map((t) => Number.parseFloat(t));
  const h = ((((h0 ?? 0) % 360) + 360) % 360) / 360;
  const s = (s0 ?? 0) / 100;
  const l = (l0 ?? 0) / 100;
  const k = (n: number) => (n + h * 12) % 12;
  const m = s * Math.min(l, 1 - l);
  const f = (n: number) =>
    (l - m * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))) * 255;
  return { rgb: [f(0), f(8), f(4)], alpha: a === undefined ? 1 : Number(a) };
}

function over(top: { rgb: Rgb; alpha: number }, under: Rgb): Rgb {
  return top.rgb.map(
    (c, i) => c * top.alpha + (under[i] ?? 0) * (1 - top.alpha),
  ) as Rgb;
}

/** A layer flattened to opaque RGB, without rounding. */
function flatten(decls: Decls, layer: Layer): Rgb {
  const top = parse(colourOf(decls, layer.token, layer.alpha));
  if (top.alpha >= 1) return top.rgb;
  return over(top, flatten(decls, layer.over ?? PAGE));
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The contrast ratio of a pair in the given declarations, computed exactly. */
export function pairRatio(decls: Decls, pair: TextPair): number {
  const surface = flatten(decls, pair.on);
  const text = over(parse(colourOf(decls, pair.text, pair.textAlpha)), surface);
  const a = luminance(text);
  const b = luminance(surface);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
