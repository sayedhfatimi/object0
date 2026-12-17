import type { UpdateMode } from "@shared/rpc-schema";

/**
 * The status-bar notice for a copy that only hears a new version exists: the
 * package manager or the user installs it, so there is no apply action.
 */
export function updateNotice(
  mode: UpdateMode | null,
  updateAvailable: boolean,
  version: string | null,
): string | null {
  if (!updateAvailable || !version) return null;
  switch (mode) {
    case "packageManager":
      return `object0 v${version} is available. This copy was installed with a package manager, so update it there (on Arch, object0-bin from the AUR).`;
    case "manual":
      return `object0 v${version} is available. This copy can't update itself, so download the new version from github.com/sayedhfatimi/object0/releases.`;
    default:
      return null;
  }
}
