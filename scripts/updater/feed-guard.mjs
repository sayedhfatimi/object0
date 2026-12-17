// tauri-plugin-updater 2.10.1 looks a copy up in the feed as
// `{os}-{arch}-{installer}`, then `{os}-{arch}`. tauri-utils 2.9.3 reports
// every macOS binary as an app, bare or bundled, so every macOS copy,
// including v1.5.0's bare binaries that install over their own folder,
// looks up `darwin-<arch>-app`, then `darwin-<arch>`. A feed must never carry
// a macOS key that lookup can reach.
const INSTALLERS = ["app", "appimage", "deb", "rpm", "msi", "nsis"];
const PATTERN = new RegExp(`^darwin-[^-]+(?:-(?:${INSTALLERS.join("|")}))?$`);

/** Whether the plugin's default lookup can reach this macOS feed key. */
export function isDefaultLookupDarwinKey(key) {
  return PATTERN.test(key);
}

/** The macOS keys in a feed that the plugin's default lookup can reach. */
export function defaultLookupDarwinKeys(manifest) {
  const platforms = manifest?.platforms;
  if (!platforms || typeof platforms !== "object") return [];
  return Object.keys(platforms).filter(isDefaultLookupDarwinKey);
}
