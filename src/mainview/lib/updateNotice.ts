import type { UpdateMode } from "@shared/rpc-schema";
import type { Platform } from "@shared/ui.types";

/**
 * The status-bar notice for a copy that only hears a new version exists: the
 * package manager or the user installs it, so there is no apply action. On
 * macOS a `manual` copy may be an app opened from its disk image, which can
 * update itself once moved to Applications.
 */
export function updateNotice(
  mode: UpdateMode | null,
  updateAvailable: boolean,
  version: string | null,
  platform: Platform | null,
): string | null {
  if (!updateAvailable || !version) return null;
  const available = `object0 v${version} is available.`;
  switch (mode) {
    case "packageManager":
      return `${available} This copy was installed with a package manager, so update it there (on Arch, object0-bin from the AUR).`;
    case "manual":
      return platform === "macos"
        ? `${available} This copy can't update itself. Download the new version from github.com/sayedhfatimi/object0/releases, or if you opened object0 from its disk image, move it to Applications first.`
        : `${available} This copy can't update itself. Download the new version from github.com/sayedhfatimi/object0/releases.`;
    default:
      return null;
  }
}
