# object0 — Development Guidelines

object0 is a FOSS desktop S3 bucket manager built with Tauri 2, Vite, React 19,
Tailwind v4, and Untitled UI React (react-aria-components). The UI lives under
`src/mainview/`; the Rust backend under `src-tauri/`.

## Package Manager

Use **`bun`** exclusively. Never run `npm`, `pnpm`, or `yarn`.

```fish
bun install                # install deps
bun add <pkg>              # runtime dep
bun add -d <pkg>           # dev dep
bun run <script>           # run a package.json script
```

## Quality Checks

Run before every commit:

| Command | What it does |
|---|---|
| `bun run check` | Biome check (lint + format, no fix), then Vitest |
| `bun run lint` | Biome lint |
| `bun run format` | Biome auto-fix (run instead of fighting Biome) |
| `bun run test:web` | Vitest (webview: stores, theme, components) |
| `bun run test:rust` | `cargo test` |
| `bun run build` | `tsc && vite build` — typecheck + bundle |
| `cd src-tauri && cargo check` | Rust typecheck |
| `bun run check:all` | check (Biome + Vitest) + build + cargo check + cargo test |

Biome: 2-space indent.

## Commit Convention

**Conventional Commits are required.** Prefixes: `feat` (minor), `fix` (patch),
`chore`, `refactor`, `docs`, `test`, `perf`, `ci`, `style`. Breaking changes →
major. Release notes come from `CHANGELOG.md`, not from the commits.

### Implementation vs. Bump Commits

Never mix implementation changes with version bumps.

1. Implementation lands as `feat`/`fix`/`refactor`/… commits.
2. Add the release's section to `CHANGELOG.md` first: `## X.Y.Z — YYYY-MM-DD`,
   newest first, with `### Added` / `### Changed` / `### Fixed` / `### Removed`
   in plain user-facing prose. The release job publishes that section as the
   GitHub release notes (`scripts/release/changelog-section.mjs`) and fails
   before publishing anything if the tag has none. A pre-release tag
   (`vX.Y.Z-rc.N`) needs its own `## X.Y.Z-rc.N — …` section.
3. A **separate** bump commit touches only the version files:
   `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`
   (+ `bun.lock`). Sync them from the target tag:

   ```fish
   bun run release:sync-version --version vX.Y.Z
   git add package.json src-tauri/tauri.conf.json src-tauri/Cargo.toml bun.lock
   git commit -m "chore: bump to X.Y.Z"
   ```

4. Tag the bump commit and push:

   ```fish
   git tag vX.Y.Z
   git push && git push --tags
   ```

**The tag is the source of truth.** CI re-runs `sync-version.mjs` from the tag at
build time, so the bump commit and tag must agree — a mismatch ships the wrong
version.

## Build & Release (GitHub Actions)

Pushing a `v*` tag (`vX.Y.Z` or `vX.Y.Z-rc.N`) triggers
`.github/workflows/release.yml`:

1. Takes the release notes from the tag's `CHANGELOG.md` section (the run fails if
   there is none) and creates or updates the GitHub Release.
2. Matrix-builds Tauri bundles: macOS dmg (arm64 + x64), Linux deb/rpm/appimage,
   Windows nsis/msi — plus standalone `--no-bundle` binaries and signed updater JSON.
3. Publishes `object0-bin` to the AUR for non-prerelease tags (no `-` in the tag).

A release runs once per tag: the Release workflow refuses a tag whose release is
already published, so repair a published release with the "Rebuild Tauri Bundles"
workflow (`tauri-publish.yml`), which rebuilds the installers but leaves the macOS
update archives and their feed entries as they are.

`origin` is SSH, so commits touching `.github/workflows/**` push without the HTTPS
`workflow`-scope limitation.

## Updater Manifest

`bun run updater:manifest` / `bun run updater:verify` maintain the static update feed.

## Conventions

- Failed CI runs and superseded tags stay as historical record — no force-push, no
  tag deletion.
- UI: Untitled UI React (MIT), vendored under `src/mainview/components/{base,application,foundations,shared-assets}/`
  (as FleetDeck vendors it). Adding a component means vendoring its source there from Untitled UI React,
  not installing a package. App code imports object0's wrappers in `src/mainview/components/app/`
  (Button, Overlay dialogs and slide-overs, Controls, Command (cmdk), Sidebar, …). Icons come from
  `@untitledui/icons` through `src/mainview/lib/icons.ts`. Theming: FleetDeck's Valeon token bridge
  (`src/mainview/styles/uui-theme.css`) and colour themes (`lib/colorThemes.ts`), with a System / Light /
  Dark mode in `useThemeStore`; under the bridge `bg-primary` is a surface and `text-primary` body text,
  so brand colour is `bg-brand-solid` / `text-fg-brand-primary`.

## External design memory (dev vault)

All design memory for this repo lives in the private GitHub repo **`sayedhfatimi/dev-vault`**: specs, plans, decisions, session logs and the issue tracker. Locally it is cloned at `~/Projects/dev-vault`. In a cloud session, attach it as a second repository next to this one. It is the only durable store; Claude's local memory doesn't reach other devices or cloud sessions.

This repo's folder there is **`projects/object0/`**.

**Before non-trivial work, read `_meta/claude-protocol.md` in the vault and follow it.** It covers pulling, what to read (including the owner's standing rules in `_shared/working-rules.md`), the mandatory end-of-session update, and committing and pushing the vault. If the vault isn't available, say so before starting work.

**Specs and implementation plans live in the vault, never in this repo.** This overrides any skill's default location (e.g. superpowers' `docs/superpowers/specs/`).

Changes to this repo's own `CLAUDE.md` are committed and pushed normally, with no version bump or release.
