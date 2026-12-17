import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { ProfileInfo } from "@shared/profile.types";
import { describe, expect, it, vi } from "vitest";
import { useFavoritesStore } from "@/stores";
import { render } from "@/test/render";

vi.mock("@/lib/rpc-client", () => ({
  rpcCall: vi.fn(() => Promise.resolve(null)),
  onEvent: vi.fn(() => () => {}),
}));

const { ProfileList } = await import("./profiles/ProfileList");
const { BucketList } = await import("./buckets/BucketList");
const { SidebarFavorites } = await import("./layout/SidebarFavorites");
const { SidebarProvider } = await import("./app/Sidebar");

/**
 * A selected list row draws on the bridge's selected-item fill, and
 * everything on it (name, provider badge, icons, pin star) uses the fill's
 * foreground, the pair textContrast.test.ts holds to AA in every theme
 * ("o0-selected-list-row"). No status or provider colour on the fill.
 */
const FILL = "bg-sidebar-accent";
const ON_FILL = "text-sidebar-accent-foreground";
const OFF_THEME =
  /\b(text|bg|fill)-(info|warning|success|destructive|accent)\b|utility-|\btext-foreground\/\d+|\btext-muted-foreground/;

function classesUnder(el: Element): string[] {
  return [el, ...el.querySelectorAll("*")].map(
    (node) => node.getAttribute("class") ?? "",
  );
}

const profile = (id: string, provider: ProfileInfo["provider"]) =>
  ({ id, name: id, provider }) as ProfileInfo;

describe("selected list rows", () => {
  it("draw the selected profile, its badge and icon on the fill", async () => {
    const { container } = await render(
      <ProfileList
        profiles={[profile("obsidian", "r2"), profile("other", "aws")]}
        activeId="obsidian"
        onSelect={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
      />,
    );
    const [selected, other] = container.querySelectorAll("li > button");
    expect(selected.className).toContain(FILL);
    expect(selected.className).toContain(ON_FILL);
    for (const cls of classesUnder(selected)) {
      expect(cls).not.toMatch(OFF_THEME);
    }
    expect(other.className).not.toContain(` ${FILL}`);
    for (const cls of classesUnder(other)) {
      expect(cls).not.toMatch(OFF_THEME);
    }
  });

  it("draw the selected bucket and its pin star on the fill", async () => {
    useFavoritesStore.setState({ favorites: new Set(["p1:photos"]) });
    const { container } = await render(
      <BucketList
        buckets={[
          { name: "photos", creationDate: "" },
          { name: "logs", creationDate: "" },
        ]}
        loading={false}
        selectedBucket="photos"
        profileId="p1"
        onSelect={() => {}}
      />,
    );
    const row = [...container.querySelectorAll("li > div")].find((el) =>
      el.textContent?.includes("photos"),
    ) as HTMLElement;
    expect(row.className).toContain(FILL);
    expect(row.className).toContain(ON_FILL);
    const star = row.querySelector(
      'button[title="Unpin bucket"]',
    ) as HTMLElement;
    expect(star.className).toContain(ON_FILL);
    for (const cls of classesUnder(row)) {
      expect(cls).not.toMatch(OFF_THEME);
    }
  });
});

describe("selected favourite", () => {
  it("draws its name, profile line and star on the fill", async () => {
    const { container } = await render(
      <SidebarProvider open onOpenChange={() => {}}>
        <SidebarFavorites
          entries={[
            { profileId: "p1", bucket: "photos" },
            { profileId: "p1", bucket: "logs" },
          ]}
          profiles={[profile("p1", "r2")]}
          activeProfileId="p1"
          selectedBucket="photos"
          onSelect={() => {}}
          onToggleFavorite={() => {}}
        />
      </SidebarProvider>,
    );
    const item = [...container.querySelectorAll("li")].find((li) =>
      li.textContent?.includes("photos"),
    ) as HTMLElement;
    for (const cls of classesUnder(item)) {
      expect(cls).not.toMatch(OFF_THEME);
    }
    const star = item.querySelector(
      'button[title="Unpin bucket"]',
    ) as HTMLElement;
    expect(star.className).toContain(ON_FILL);
    const profileLine = [...item.querySelectorAll("span")].find(
      (el) => el.textContent === "p1",
    ) as HTMLElement;
    expect(profileLine.className).toContain(ON_FILL);
  });
});

describe("app code", () => {
  // Under the token bridge, accent is the theme's signature colour (Valeon's
  // gold), not shadcn's subtle highlight: selection and hover use the
  // sidebar-accent fill.
  it("never uses the bridge's accent as a fill or text colour", () => {
    const root = path.resolve(process.cwd(), "src/mainview");
    const vendored =
      /components\/(base|application|foundations|shared-assets)\//;
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const file = path.join(dir, name);
        if (statSync(file).isDirectory()) walk(file);
        else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) {
          if (vendored.test(file)) continue;
          const src = readFileSync(file, "utf8");
          if (
            /(?<![\w-])(?:[\w:[\]&>*/-]*:)?(?:bg|text)-accent(?:-foreground)?\b/.test(
              src,
            )
          ) {
            offenders.push(path.relative(root, file));
          }
        }
      }
    };
    walk(root);
    expect(offenders).toEqual([]);
  });
});
