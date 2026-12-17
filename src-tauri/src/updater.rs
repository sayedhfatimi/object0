//! Self-update: endpoint/channel config, version check, download + apply, and
//! the periodic background check loop.

use super::*;
use tauri::utils::config::BundleType;

const PACKAGE_MANAGER_UPDATE_REFUSAL: &str =
    "This copy of object0 is managed by your package manager. Update it there.";
const UNAVAILABLE_UPDATE_REFUSAL: &str = "Updates aren't available for this build of object0.";
const MANUAL_UPDATE_REFUSAL: &str = "This copy of object0 can't update itself. Download the new version from https://github.com/sayedhfatimi/object0/releases.";
const MACOS_MANUAL_UPDATE_REFUSAL: &str = "This copy of object0 can't update itself. Download the new version from https://github.com/sayedhfatimi/object0/releases, or if you opened object0 from its disk image, move it to Applications first.";

/// How this copy of object0 gets updated.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum UpdateMode {
    /// object0 downloads and installs updates itself.
    SelfUpdate,
    /// Installed by a system package manager (the AUR's `object0-bin` repackages
    /// the `.deb`): only tell the user a version exists.
    PackageManager,
    /// No update channel (dev runs, other systems): the update server is never
    /// contacted.
    Unavailable,
    /// A copy that can't replace itself, in a release build: the `--no-bundle`
    /// assets, and on macOS any copy outside an installed app bundle (a
    /// standalone binary, or an app on its disk image, another volume or
    /// translocated). Only tell the user a version exists, to download by hand.
    Manual,
}

/// Decides the update mode from the OS, how the binary was bundled, whether a
/// macOS copy can replace itself ([`macos_copy_can_replace_itself`]), and
/// whether it is a debug build.
///
/// A binary with no bundle marker (Linux, Windows) or outside an app bundle
/// (macOS) is a standalone release binary in a release build, and a dev run
/// in a debug build (`cfg!(debug_assertions)`).
///
/// On macOS the updater plugin replaces the `.app` around the executable when
/// it sits in `<name>.app/Contents/MacOS`, and otherwise replaces the
/// executable's own folder, so only an app bundle may update itself there.
pub(crate) fn update_mode(
    os: &str,
    bundle: Option<BundleType>,
    macos_can_replace_itself: bool,
    debug_build: bool,
) -> UpdateMode {
    match (os, bundle) {
        ("linux", Some(BundleType::AppImage)) => UpdateMode::SelfUpdate,
        ("linux", Some(BundleType::Deb | BundleType::Rpm)) => UpdateMode::PackageManager,
        ("windows", Some(BundleType::Nsis | BundleType::Msi)) => UpdateMode::SelfUpdate,
        ("macos", _) if macos_can_replace_itself => UpdateMode::SelfUpdate,
        // A dev run: no bundle, and a debug build.
        ("macos", _) | ("linux" | "windows", None) if debug_build => UpdateMode::Unavailable,
        // A standalone release binary (`--no-bundle`, or macOS outside a `.app`).
        ("macos", _) | ("linux" | "windows", None) => UpdateMode::Manual,
        _ => UpdateMode::Unavailable,
    }
}

/// Whether `executable` sits directly in `<name>.app/Contents/MacOS`, the
/// only place the updater plugin installs a macOS update to the `.app` rather
/// than to the executable's own folder. Looks at the path alone and never
/// follows a link: pass the resolved path the plugin itself uses.
pub(crate) fn is_macos_app_bundle_executable(executable: &Path) -> bool {
    let Some(macos) = executable.parent() else {
        return false;
    };
    let Some(contents) = macos.parent() else {
        return false;
    };
    let Some(app) = contents.parent() else {
        return false;
    };
    let named = |dir: &Path, name: &str| dir.file_name().and_then(|n| n.to_str()) == Some(name);
    let is_app = app
        .file_name()
        .and_then(|n| n.to_str())
        .and_then(|n| n.strip_suffix(".app"))
        .is_some_and(|stem| !stem.is_empty());
    named(macos, "MacOS") && named(contents, "Contents") && is_app
}

/// Whether a macOS copy runs from somewhere the updater plugin can't replace
/// it: a mounted disk image or any other volume under `/Volumes` (the plugin's
/// backup folder is on the startup disk, so the move crosses devices), or a
/// read-only Gatekeeper translocation (`…/AppTranslocation/…`). Moving the app
/// to Applications fixes both. Looks at the path alone.
pub(crate) fn is_macos_copy_to_move(executable: &Path) -> bool {
    let mut components = executable.components();
    let on_other_volume = components.next() == Some(std::path::Component::RootDir)
        && components.next() == Some(std::path::Component::Normal("Volumes".as_ref()))
        && components.next().is_some();
    let translocated = executable
        .components()
        .any(|part| part == std::path::Component::Normal("AppTranslocation".as_ref()));
    on_other_volume || translocated
}

/// Whether the updater plugin can safely replace this macOS copy: an app
/// bundle that isn't on a disk image, another volume or translocated.
pub(crate) fn macos_copy_can_replace_itself(executable: &Path) -> bool {
    is_macos_app_bundle_executable(executable) && !is_macos_copy_to_move(executable)
}

/// The update mode of the running binary.
pub(crate) fn current_update_mode() -> UpdateMode {
    // The same resolved path the updater plugin installs from; on macOS it is
    // an error when the path holds a symlink, and then the plugin can't
    // install either.
    let macos_can_replace_itself = tauri::utils::platform::current_exe()
        .map(|exe| macos_copy_can_replace_itself(&exe))
        .unwrap_or(false);
    update_mode(
        std::env::consts::OS,
        tauri::utils::platform::bundle_type(),
        macos_can_replace_itself,
        cfg!(debug_assertions),
    )
}

/// Why a copy in `mode` on `os` won't download or install an update, or `None`
/// when it updates itself. On macOS a `Manual` copy may be an app opened from
/// its disk image, which can update itself once moved to Applications.
pub(crate) fn update_refusal(mode: UpdateMode, os: &str) -> Option<&'static str> {
    match mode {
        UpdateMode::SelfUpdate => None,
        UpdateMode::PackageManager => Some(PACKAGE_MANAGER_UPDATE_REFUSAL),
        UpdateMode::Unavailable => Some(UNAVAILABLE_UPDATE_REFUSAL),
        UpdateMode::Manual if os == "macos" => Some(MACOS_MANUAL_UPDATE_REFUSAL),
        UpdateMode::Manual => Some(MANUAL_UPDATE_REFUSAL),
    }
}

/// Refuses anything that would download or install an update unless this copy
/// updates itself.
pub(crate) fn ensure_self_update(mode: UpdateMode) -> Result<(), String> {
    match update_refusal(mode, std::env::consts::OS) {
        None => Ok(()),
        Some(refusal) => Err(refusal.to_string()),
    }
}

/// What the background check does in each mode.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum BackgroundUpdateAction {
    /// Check, download and verify the update, then announce it as ready.
    Download,
    /// Check only, and announce a new version without downloading it.
    AnnounceOnly,
    /// Don't contact the update server.
    Skip,
}

pub(crate) fn background_update_action(mode: UpdateMode) -> BackgroundUpdateAction {
    match mode {
        UpdateMode::SelfUpdate => BackgroundUpdateAction::Download,
        UpdateMode::PackageManager | UpdateMode::Manual => BackgroundUpdateAction::AnnounceOnly,
        UpdateMode::Unavailable => BackgroundUpdateAction::Skip,
    }
}

/// The `update:available` payload. Only a self-updating copy is ever ready to
/// install.
pub(crate) fn update_available_payload(
    version: &str,
    update_available: bool,
    update_ready: bool,
    mode: UpdateMode,
) -> UpdateAvailableEventPayload {
    UpdateAvailableEventPayload {
        version: version.to_string(),
        update_available,
        update_ready: update_ready && mode == UpdateMode::SelfUpdate,
        mode,
    }
}

/// The `updater:check` response. Only a self-updating copy is ever ready to
/// install.
pub(crate) fn updater_check_response(
    mode: UpdateMode,
    version: String,
    update_available: bool,
    update_ready: bool,
    error: String,
) -> Value {
    json!({
        "version": version,
        "hash": "",
        "updateAvailable": update_available,
        "updateReady": update_ready && mode == UpdateMode::SelfUpdate,
        "error": error,
        "mode": mode,
    })
}

pub(crate) fn env_var_non_empty(key: &str) -> Option<String> {
    std::env::var(key)
        .ok()
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
}

/// Whether `OBJECT0_UPDATER_PUBKEY` and `OBJECT0_UPDATER_ENDPOINTS` may replace
/// the built-in signing key and update address. Only debug builds allow it, so
/// a release build always checks the official feed against the official key.
pub(crate) const UPDATER_OVERRIDES_ALLOWED: bool = cfg!(debug_assertions);

/// Reads a variable from the process environment: the lookup the running app
/// passes to the override functions (tests pass their own).
pub(crate) fn process_env(key: &str) -> Option<String> {
    std::env::var(key).ok()
}

fn updater_override(
    key: &str,
    allowed: bool,
    lookup: impl Fn(&str) -> Option<String>,
) -> Option<String> {
    if !allowed {
        return None;
    }
    lookup(key)
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
}

const UPDATER_OVERRIDE_VARS: [&str; 2] = ["OBJECT0_UPDATER_PUBKEY", "OBJECT0_UPDATER_ENDPOINTS"];

/// The one startup warning for override variables a release build ignores.
/// Names each variable that is set and never includes its value.
pub(crate) fn ignored_updater_overrides_warning(
    allowed: bool,
    lookup: impl Fn(&str) -> Option<String>,
) -> Option<String> {
    if allowed {
        return None;
    }
    let ignored: Vec<&str> = UPDATER_OVERRIDE_VARS
        .into_iter()
        .filter(|key| lookup(key).is_some_and(|value| !value.trim().is_empty()))
        .collect();
    if ignored.is_empty() {
        return None;
    }
    Some(format!(
        "Ignoring {}: release builds always use object0's own update signing key and feed.",
        ignored.join(" and ")
    ))
}

/// Logs [`ignored_updater_overrides_warning`] for the running build, once.
pub(crate) fn warn_about_ignored_updater_overrides() {
    if let Some(warning) = ignored_updater_overrides_warning(UPDATER_OVERRIDES_ALLOWED, process_env)
    {
        eprintln!("{warning}");
    }
}

pub(crate) fn updater_pubkey_override(
    allowed: bool,
    lookup: impl Fn(&str) -> Option<String>,
) -> Option<String> {
    updater_override("OBJECT0_UPDATER_PUBKEY", allowed, lookup)
}

pub(crate) fn updater_endpoints_override(
    allowed: bool,
    lookup: impl Fn(&str) -> Option<String>,
) -> Result<Option<Vec<Url>>, String> {
    let Some(raw) = updater_override("OBJECT0_UPDATER_ENDPOINTS", allowed, lookup) else {
        return Ok(None);
    };

    let mut endpoints = Vec::new();
    for candidate in raw
        .split([',', '\n', '\r'])
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        let parsed = Url::parse(candidate).map_err(|err| {
            format!("Invalid updater endpoint in OBJECT0_UPDATER_ENDPOINTS ({candidate}): {err}")
        })?;
        endpoints.push(parsed);
    }

    if endpoints.is_empty() {
        return Ok(None);
    }

    Ok(Some(endpoints))
}

pub(crate) fn updater_local_info_endpoint_for(
    allowed: bool,
    lookup: impl Fn(&str) -> Option<String>,
) -> String {
    let Some(raw) = updater_override("OBJECT0_UPDATER_ENDPOINTS", allowed, lookup) else {
        return DEFAULT_UPDATER_ENDPOINT.to_string();
    };

    raw.split([',', '\n', '\r'])
        .map(str::trim)
        .find(|value| !value.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| DEFAULT_UPDATER_ENDPOINT.to_string())
}

pub(crate) fn updater_local_info_endpoint() -> String {
    updater_local_info_endpoint_for(UPDATER_OVERRIDES_ALLOWED, process_env)
}

pub(crate) fn updater_local_info_base_url() -> String {
    let endpoint = updater_local_info_endpoint();
    let Ok(parsed) = Url::parse(&endpoint) else {
        return endpoint;
    };

    let Some(host) = parsed.host_str() else {
        return endpoint;
    };

    match parsed.port() {
        Some(port) => format!("{}://{}:{}", parsed.scheme(), host, port),
        None => format!("{}://{}", parsed.scheme(), host),
    }
}

pub(crate) fn updater_channel() -> String {
    env_var_non_empty("OBJECT0_UPDATER_CHANNEL")
        .unwrap_or_else(|| DEFAULT_UPDATER_CHANNEL.to_string())
}

/// The feed key a copy reads instead of the plugin's default lookup, if any.
///
/// The plugin looks a copy up as `{os}-{arch}-{installer}`, then
/// `{os}-{arch}`, and tauri-utils reports every macOS binary as an app, bare
/// or bundled. So v1.5.0's bare macOS binaries, which install over the folder
/// they sit in, would find `darwin-<arch>-app` or `darwin-<arch>`. The feed
/// publishes macOS updates only as `darwin-<arch>-bundle`, which no default
/// lookup reaches, and 2.0's macOS copies read that key: an app bundle updates
/// from it, any other copy only reads its version. Linux and Windows keep the
/// default lookup.
pub(crate) fn updater_feed_target(mode: UpdateMode, os: &str, arch: &str) -> Option<String> {
    match (mode, os) {
        (UpdateMode::Unavailable, _) => None,
        (_, "macos") => Some(format!("darwin-{arch}-bundle")),
        _ => None,
    }
}

pub(crate) fn configured_updater(
    app: &AppHandle,
    mode: UpdateMode,
) -> Result<tauri_plugin_updater::Updater, String> {
    let mut builder = app.updater_builder();

    if let Some(target) = updater_feed_target(mode, std::env::consts::OS, std::env::consts::ARCH) {
        builder = builder.target(target);
    }

    if let Some(pubkey) = updater_pubkey_override(UPDATER_OVERRIDES_ALLOWED, process_env) {
        builder = builder.pubkey(pubkey);
    }

    if let Some(endpoints) = updater_endpoints_override(UPDATER_OVERRIDES_ALLOWED, process_env)? {
        builder = builder
            .endpoints(endpoints)
            .map_err(|err| format!("Invalid updater endpoints: {err}"))?;
    }

    builder
        .build()
        .map_err(|err| format!("Updater unavailable: {err}"))
}

pub(crate) fn updater_cached_state(app: &AppHandle) -> (Option<String>, bool) {
    let state = app.state::<AppState>();
    let Ok(updater) = lock_state(&state.updater) else {
        return (None, false);
    };

    let version = updater.downloaded_version.clone();
    let ready = version.is_some() && updater.downloaded_bytes.is_some();
    (version, ready)
}

pub(crate) fn updater_store_downloaded(app: &AppHandle, version: String, bytes: Vec<u8>) {
    let state = app.state::<AppState>();
    let Ok(mut updater) = lock_state(&state.updater) else {
        return;
    };

    updater.downloaded_version = Some(version);
    updater.downloaded_bytes = Some(bytes);
}

pub(crate) fn updater_clear_downloaded(app: &AppHandle) {
    let state = app.state::<AppState>();
    let Ok(mut updater) = lock_state(&state.updater) else {
        return;
    };

    updater.downloaded_version = None;
    updater.downloaded_bytes = None;
}

pub(crate) fn updater_take_downloaded_if_version(
    app: &AppHandle,
    version: &str,
) -> Option<Vec<u8>> {
    let state = app.state::<AppState>();
    let Ok(mut updater) = lock_state(&state.updater) else {
        return None;
    };
    if updater.downloaded_version.as_deref() != Some(version) {
        return None;
    }

    updater.downloaded_version = None;
    updater.downloaded_bytes.take()
}

/// Checks for an update and, on a self-updating copy, downloads it. Refuses in
/// any other mode before contacting the update server.
pub(crate) async fn download_update_if_available(app: &AppHandle) -> Result<bool, String> {
    let mode = current_update_mode();
    ensure_self_update(mode)?;

    let updater = configured_updater(app, mode)?;
    let maybe_update = updater
        .check()
        .await
        .map_err(|err| format!("Update check failed: {err}"))?;

    let (cached_version, cached_ready) = updater_cached_state(app);
    let Some(update) = maybe_update else {
        if cached_ready {
            if let Some(version) = cached_version {
                emit_update_available_event(app, &version, true, true, mode);
            }
            return Ok(true);
        }
        return Ok(false);
    };

    let version = update.version.clone();
    if cached_ready && cached_version.as_deref() == Some(version.as_str()) {
        emit_update_available_event(app, &version, true, true, mode);
        return Ok(true);
    }

    let bytes = update
        .download(|_, _| {}, || {})
        .await
        .map_err(|err| format!("Update download failed: {err}"))?;

    updater_store_downloaded(app, version.clone(), bytes);
    emit_update_available_event(app, &version, true, true, mode);
    Ok(true)
}

/// Checks for an update without downloading it, and announces a new version
/// as not ready to install. For copies the package manager or the user updates.
pub(crate) async fn announce_update_if_available(
    app: &AppHandle,
    mode: UpdateMode,
) -> Result<bool, String> {
    let updater = configured_updater(app, mode)?;
    let maybe_update = updater
        .check()
        .await
        .map_err(|err| format!("Update check failed: {err}"))?;

    let Some(update) = maybe_update else {
        return Ok(false);
    };

    emit_update_available_event(app, &update.version, true, false, mode);
    Ok(true)
}

/// One background check, as the running copy's update mode allows.
pub(crate) async fn run_background_update_check(app: &AppHandle) -> Result<(), String> {
    let mode = current_update_mode();
    match background_update_action(mode) {
        BackgroundUpdateAction::Download => download_update_if_available(app).await.map(|_| ()),
        BackgroundUpdateAction::AnnounceOnly => {
            announce_update_if_available(app, mode).await.map(|_| ())
        }
        BackgroundUpdateAction::Skip => Ok(()),
    }
}

pub(crate) async fn apply_downloaded_update(app: &AppHandle) -> Result<(), String> {
    let mode = current_update_mode();
    ensure_self_update(mode)?;

    let updater = configured_updater(app, mode)?;
    let update = updater
        .check()
        .await
        .map_err(|err| format!("Update check failed: {err}"))?
        .ok_or_else(|| "No update available to apply".to_string())?;

    let version = update.version.clone();
    let bytes = if let Some(bytes) = updater_take_downloaded_if_version(app, &version) {
        bytes
    } else {
        update
            .download(|_, _| {}, || {})
            .await
            .map_err(|err| format!("Update download failed: {err}"))?
    };

    if let Err(err) = update.install(&bytes) {
        updater_store_downloaded(app, version, bytes);
        return Err(format!("Failed to install update: {err}"));
    }

    updater_clear_downloaded(app);
    Ok(())
}

pub(crate) async fn run_periodic_updater_checks(app: AppHandle) {
    tokio::time::sleep(StdDuration::from_secs(UPDATE_CHECK_INITIAL_DELAY_SECS)).await;

    loop {
        if let Err(err) = run_background_update_check(&app).await {
            eprintln!("Periodic updater check failed: {err}");
        }
        tokio::time::sleep(StdDuration::from_secs(UPDATE_CHECK_INTERVAL_SECS)).await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tauri::utils::config::BundleType;

    #[test]
    fn linux_appimage_self_updates() {
        assert_eq!(
            update_mode("linux", Some(BundleType::AppImage), false, false),
            UpdateMode::SelfUpdate
        );
    }

    #[test]
    fn linux_packages_use_the_package_manager() {
        for bundle in [BundleType::Deb, BundleType::Rpm] {
            assert_eq!(
                update_mode("linux", Some(bundle), false, false),
                UpdateMode::PackageManager
            );
        }
    }

    #[test]
    fn windows_installers_self_update() {
        for bundle in [BundleType::Nsis, BundleType::Msi] {
            assert_eq!(
                update_mode("windows", Some(bundle), false, false),
                UpdateMode::SelfUpdate
            );
        }
    }

    const MACOS_BUNDLES: [Option<BundleType>; 3] =
        [Some(BundleType::App), Some(BundleType::Dmg), None];

    #[test]
    fn macos_app_bundle_self_updates() {
        for bundle in MACOS_BUNDLES {
            for debug_build in [false, true] {
                assert_eq!(
                    update_mode("macos", bundle.clone(), true, debug_build),
                    UpdateMode::SelfUpdate
                );
            }
        }
    }

    #[test]
    fn macos_standalone_release_binary_is_manual() {
        for bundle in MACOS_BUNDLES {
            assert_eq!(
                update_mode("macos", bundle, false, false),
                UpdateMode::Manual
            );
        }
    }

    #[test]
    fn macos_dev_run_is_unavailable() {
        for bundle in MACOS_BUNDLES {
            assert_eq!(
                update_mode("macos", bundle, false, true),
                UpdateMode::Unavailable
            );
        }
    }

    #[test]
    fn the_app_bundle_flag_only_matters_on_macos() {
        for os in ["linux", "windows", "freebsd"] {
            for bundle in [
                None,
                Some(BundleType::AppImage),
                Some(BundleType::Deb),
                Some(BundleType::Nsis),
            ] {
                for debug_build in [false, true] {
                    assert_eq!(
                        update_mode(os, bundle.clone(), true, debug_build),
                        update_mode(os, bundle.clone(), false, debug_build)
                    );
                }
            }
        }
    }

    #[test]
    fn linux_and_windows_standalone_release_binaries_are_manual() {
        assert_eq!(update_mode("linux", None, false, false), UpdateMode::Manual);
        assert_eq!(
            update_mode("windows", None, false, false),
            UpdateMode::Manual
        );
    }

    #[test]
    fn linux_and_windows_dev_runs_are_unavailable() {
        assert_eq!(
            update_mode("linux", None, false, true),
            UpdateMode::Unavailable
        );
        assert_eq!(
            update_mode("windows", None, false, true),
            UpdateMode::Unavailable
        );
    }

    #[test]
    fn installed_copies_keep_their_mode_in_debug_builds() {
        assert_eq!(
            update_mode("linux", Some(BundleType::AppImage), false, true),
            UpdateMode::SelfUpdate
        );
        for bundle in [BundleType::Deb, BundleType::Rpm] {
            assert_eq!(
                update_mode("linux", Some(bundle), false, true),
                UpdateMode::PackageManager
            );
        }
        for bundle in [BundleType::Nsis, BundleType::Msi] {
            assert_eq!(
                update_mode("windows", Some(bundle), false, true),
                UpdateMode::SelfUpdate
            );
        }
    }

    fn in_app_bundle(path: &str) -> bool {
        is_macos_app_bundle_executable(Path::new(path))
    }

    #[test]
    fn an_executable_in_contents_macos_of_an_app_is_in_a_bundle() {
        assert!(in_app_bundle(
            "/Applications/object0.app/Contents/MacOS/object0"
        ));
        assert!(in_app_bundle(
            "/Users/me/Downloads/object0 copy.app/Contents/MacOS/object0"
        ));
    }

    #[test]
    fn a_standalone_binary_is_not_in_a_bundle() {
        assert!(!in_app_bundle("/Users/me/Downloads/object0"));
        assert!(!in_app_bundle("/usr/local/bin/object0"));
        assert!(!in_app_bundle("object0"));
        assert!(!in_app_bundle("/"));
    }

    #[test]
    fn a_dev_run_is_not_in_a_bundle() {
        assert!(!in_app_bundle(
            "/Users/me/Projects/object0/src-tauri/target/debug/object0"
        ));
        assert!(!in_app_bundle(
            "/Users/me/Projects/object0/src-tauri/target/aarch64-apple-darwin/release/object0"
        ));
    }

    #[test]
    fn an_app_only_in_an_ancestor_name_is_not_a_bundle() {
        // The plugin would replace the executable's own folder in each case.
        assert!(!in_app_bundle("/Users/me/Tools.app/object0"));
        assert!(!in_app_bundle("/Users/me/Tools.app/bin/object0"));
        assert!(!in_app_bundle("/Users/me/object0.app/Contents/object0"));
        assert!(!in_app_bundle(
            "/Users/me/object0.app/Contents/Resources/object0"
        ));
        assert!(!in_app_bundle(
            "/Users/me/object0.app/Contents/MacOS/bin/object0"
        ));
        assert!(!in_app_bundle(
            "/Users/me/Apps.app/x/Contents/MacOS/object0"
        ));
        assert!(!in_app_bundle("/Contents/MacOS/object0"));
    }

    #[test]
    fn the_bundle_layout_must_match_exactly() {
        // The plugin matches "Contents/MacOS" case-sensitively.
        assert!(!in_app_bundle(
            "/Applications/object0.app/contents/macos/object0"
        ));
        assert!(!in_app_bundle(
            "/Applications/object0.APP/Contents/MacOS/object0"
        ));
        assert!(!in_app_bundle("/Applications/.app/Contents/MacOS/object0"));
        assert!(!in_app_bundle(
            "/Applications/object0.app.d/Contents/MacOS/object0"
        ));
    }

    // The caller passes tauri's `current_exe()`, which resolves links (and on
    // macOS refuses any) just as the updater plugin does; the check itself
    // never follows a link.
    #[cfg(unix)]
    #[test]
    fn a_symlink_into_a_bundle_counts_only_once_resolved() {
        let root = std::env::temp_dir().join(format!(
            "object0-updater-symlink-test-{}",
            std::process::id()
        ));
        let macos = root.join("object0.app/Contents/MacOS");
        std::fs::create_dir_all(&macos).unwrap();
        let exe = macos.join("object0");
        std::fs::write(&exe, b"").unwrap();
        let bin = root.join("bin");
        std::fs::create_dir_all(&bin).unwrap();
        let link = bin.join("object0");
        std::os::unix::fs::symlink(&exe, &link).unwrap();

        let link_in_bundle = is_macos_app_bundle_executable(&link);
        let resolved_in_bundle = is_macos_app_bundle_executable(&link.canonicalize().unwrap());
        std::fs::remove_dir_all(&root).unwrap();

        assert!(!link_in_bundle);
        assert!(resolved_in_bundle);
    }

    #[cfg(unix)]
    #[test]
    fn a_symlink_out_of_a_bundle_is_judged_by_its_target() {
        let root = std::env::temp_dir().join(format!(
            "object0-updater-symlink-out-test-{}",
            std::process::id()
        ));
        let macos = root.join("object0.app/Contents/MacOS");
        std::fs::create_dir_all(&macos).unwrap();
        let downloads = root.join("Downloads");
        std::fs::create_dir_all(&downloads).unwrap();
        let exe = downloads.join("object0");
        std::fs::write(&exe, b"").unwrap();
        let link = macos.join("object0");
        std::os::unix::fs::symlink(&exe, &link).unwrap();

        let resolved_in_bundle = is_macos_app_bundle_executable(&link.canonicalize().unwrap());
        std::fs::remove_dir_all(&root).unwrap();

        assert!(!resolved_in_bundle);
    }

    #[test]
    fn other_systems_are_unavailable() {
        for debug_build in [false, true] {
            assert_eq!(
                update_mode("freebsd", None, false, debug_build),
                UpdateMode::Unavailable
            );
        }
    }

    #[test]
    fn mismatched_bundle_for_the_os_is_unavailable() {
        assert_eq!(
            update_mode("linux", Some(BundleType::Msi), false, false),
            UpdateMode::Unavailable
        );
        assert_eq!(
            update_mode("windows", Some(BundleType::Deb), false, false),
            UpdateMode::Unavailable
        );
        assert_eq!(
            update_mode("freebsd", Some(BundleType::AppImage), false, false),
            UpdateMode::Unavailable
        );
    }

    #[test]
    fn update_mode_serializes_camel_case() {
        assert_eq!(
            serde_json::to_value(UpdateMode::SelfUpdate).unwrap(),
            json!("selfUpdate")
        );
        assert_eq!(
            serde_json::to_value(UpdateMode::PackageManager).unwrap(),
            json!("packageManager")
        );
        assert_eq!(
            serde_json::to_value(UpdateMode::Unavailable).unwrap(),
            json!("unavailable")
        );
        assert_eq!(
            serde_json::to_value(UpdateMode::Manual).unwrap(),
            json!("manual")
        );
    }

    #[test]
    fn only_self_update_downloads_in_the_background() {
        assert_eq!(
            background_update_action(UpdateMode::SelfUpdate),
            BackgroundUpdateAction::Download
        );
        assert_eq!(
            background_update_action(UpdateMode::PackageManager),
            BackgroundUpdateAction::AnnounceOnly
        );
        assert_eq!(
            background_update_action(UpdateMode::Unavailable),
            BackgroundUpdateAction::Skip
        );
        assert_eq!(
            background_update_action(UpdateMode::Manual),
            BackgroundUpdateAction::AnnounceOnly
        );
    }

    #[test]
    fn manual_event_announces_without_ready() {
        let payload = update_available_payload("2.0.0", true, true, UpdateMode::Manual);
        assert_eq!(
            serde_json::to_value(payload).unwrap(),
            json!({
                "version": "2.0.0",
                "updateAvailable": true,
                "updateReady": false,
                "mode": "manual"
            })
        );
    }

    #[test]
    fn package_manager_event_announces_without_ready() {
        let payload = update_available_payload("2.0.0", true, true, UpdateMode::PackageManager);
        assert_eq!(
            serde_json::to_value(payload).unwrap(),
            json!({
                "version": "2.0.0",
                "updateAvailable": true,
                "updateReady": false,
                "mode": "packageManager"
            })
        );
    }

    #[test]
    fn self_update_event_keeps_ready() {
        let payload = update_available_payload("2.0.0", true, true, UpdateMode::SelfUpdate);
        assert_eq!(
            serde_json::to_value(payload).unwrap(),
            json!({
                "version": "2.0.0",
                "updateAvailable": true,
                "updateReady": true,
                "mode": "selfUpdate"
            })
        );
    }

    #[test]
    fn check_response_is_never_ready_unless_self_update() {
        for mode in [
            UpdateMode::PackageManager,
            UpdateMode::Unavailable,
            UpdateMode::Manual,
        ] {
            let response = updater_check_response(mode, "2.0.0".into(), true, true, String::new());
            assert_eq!(response["updateReady"], json!(false));
            assert_eq!(response["updateAvailable"], json!(true));
        }
    }

    #[test]
    fn unavailable_check_response_reports_nothing_to_update() {
        assert_eq!(
            updater_check_response(
                UpdateMode::Unavailable,
                "1.5.0".into(),
                false,
                false,
                String::new()
            ),
            json!({
                "version": "1.5.0",
                "hash": "",
                "updateAvailable": false,
                "updateReady": false,
                "error": "",
                "mode": "unavailable"
            })
        );
    }

    #[test]
    fn check_response_carries_every_field_and_the_mode() {
        let response = updater_check_response(
            UpdateMode::SelfUpdate,
            "2.0.0".into(),
            true,
            true,
            "boom".into(),
        );
        assert_eq!(
            response,
            json!({
                "version": "2.0.0",
                "hash": "",
                "updateAvailable": true,
                "updateReady": true,
                "error": "boom",
                "mode": "selfUpdate"
            })
        );
        assert_eq!(
            updater_check_response(
                UpdateMode::PackageManager,
                "1.5.0".into(),
                false,
                false,
                String::new()
            )["mode"],
            json!("packageManager")
        );
    }

    #[test]
    fn self_update_mode_passes_the_guard() {
        assert_eq!(ensure_self_update(UpdateMode::SelfUpdate), Ok(()));
    }

    #[test]
    fn package_manager_mode_is_refused_by_the_guard() {
        assert_eq!(
            ensure_self_update(UpdateMode::PackageManager),
            Err(
                "This copy of object0 is managed by your package manager. Update it there."
                    .to_string()
            )
        );
    }

    #[test]
    fn unavailable_mode_is_refused_by_the_guard() {
        assert_eq!(
            ensure_self_update(UpdateMode::Unavailable),
            Err("Updates aren't available for this build of object0.".to_string())
        );
    }

    #[test]
    fn manual_mode_is_refused_with_download_advice() {
        for os in ["linux", "windows"] {
            assert_eq!(
                update_refusal(UpdateMode::Manual, os),
                Some("This copy of object0 can't update itself. Download the new version from https://github.com/sayedhfatimi/object0/releases.")
            );
        }
        assert_eq!(
            update_refusal(UpdateMode::Manual, "macos"),
            Some("This copy of object0 can't update itself. Download the new version from https://github.com/sayedhfatimi/object0/releases, or if you opened object0 from its disk image, move it to Applications first.")
        );
    }

    #[test]
    fn the_guard_uses_this_systems_refusal() {
        for mode in [
            UpdateMode::SelfUpdate,
            UpdateMode::PackageManager,
            UpdateMode::Unavailable,
            UpdateMode::Manual,
        ] {
            assert_eq!(
                ensure_self_update(mode),
                match update_refusal(mode, std::env::consts::OS) {
                    None => Ok(()),
                    Some(text) => Err(text.to_string()),
                }
            );
        }
        assert_eq!(update_refusal(UpdateMode::SelfUpdate, "macos"), None);
    }

    #[test]
    fn update_source_overrides_are_honoured_only_when_allowed() {
        let vars = [
            ("OBJECT0_UPDATER_PUBKEY", "test-pubkey"),
            (
                "OBJECT0_UPDATER_ENDPOINTS",
                "https://updates.example.test/latest.json",
            ),
        ];
        let env = lookup(&vars);

        assert_eq!(updater_pubkey_override(false, &env), None);
        assert_eq!(updater_endpoints_override(false, &env), Ok(None));
        assert_eq!(
            updater_local_info_endpoint_for(false, &env),
            DEFAULT_UPDATER_ENDPOINT
        );
        assert_eq!(
            updater_pubkey_override(true, &env).as_deref(),
            Some("test-pubkey")
        );
        assert_eq!(
            updater_endpoints_override(true, &env),
            Ok(Some(vec![Url::parse(
                "https://updates.example.test/latest.json"
            )
            .unwrap()]))
        );
        assert_eq!(
            updater_local_info_endpoint_for(true, &env),
            "https://updates.example.test/latest.json"
        );
        // As built: `cargo test` honours them, `cargo test --release` doesn't.
        assert_eq!(
            updater_pubkey_override(UPDATER_OVERRIDES_ALLOWED, &env).is_some(),
            cfg!(debug_assertions)
        );
        assert_eq!(
            updater_local_info_endpoint_for(UPDATER_OVERRIDES_ALLOWED, &env)
                == DEFAULT_UPDATER_ENDPOINT,
            !cfg!(debug_assertions)
        );
    }

    #[test]
    fn blank_overrides_count_as_unset() {
        let env = lookup(&[
            ("OBJECT0_UPDATER_PUBKEY", "   "),
            ("OBJECT0_UPDATER_ENDPOINTS", " , \n"),
        ]);
        assert_eq!(updater_pubkey_override(true, &env), None);
        assert_eq!(updater_endpoints_override(true, &env), Ok(None));
        assert_eq!(
            updater_local_info_endpoint_for(true, &env),
            DEFAULT_UPDATER_ENDPOINT
        );
    }

    fn lookup<'a>(vars: &'a [(&'a str, &'a str)]) -> impl Fn(&str) -> Option<String> + 'a {
        move |key| {
            vars.iter()
                .find(|(name, _)| *name == key)
                .map(|(_, value)| value.to_string())
        }
    }

    #[test]
    fn a_release_build_warns_once_naming_each_ignored_override() {
        let vars = [
            ("OBJECT0_UPDATER_PUBKEY", "secret-pubkey-value"),
            (
                "OBJECT0_UPDATER_ENDPOINTS",
                "https://evil.example.test/feed.json",
            ),
        ];
        let warning = ignored_updater_overrides_warning(false, lookup(&vars)).unwrap();
        assert_eq!(
            warning,
            "Ignoring OBJECT0_UPDATER_PUBKEY and OBJECT0_UPDATER_ENDPOINTS: release builds always use object0's own update signing key and feed."
        );
        assert!(!warning.contains("secret-pubkey-value"));
        assert!(!warning.contains("evil.example.test"));
    }

    #[test]
    fn the_warning_names_only_the_variables_that_are_set() {
        assert_eq!(
            ignored_updater_overrides_warning(
                false,
                lookup(&[("OBJECT0_UPDATER_ENDPOINTS", "https://x.test/a.json")])
            )
            .as_deref(),
            Some("Ignoring OBJECT0_UPDATER_ENDPOINTS: release builds always use object0's own update signing key and feed.")
        );
        assert_eq!(
            ignored_updater_overrides_warning(
                false,
                lookup(&[("OBJECT0_UPDATER_PUBKEY", "k")])
            )
            .as_deref(),
            Some("Ignoring OBJECT0_UPDATER_PUBKEY: release builds always use object0's own update signing key and feed.")
        );
    }

    #[test]
    fn no_warning_when_nothing_is_ignored() {
        let vars = [
            ("OBJECT0_UPDATER_PUBKEY", "k"),
            ("OBJECT0_UPDATER_ENDPOINTS", "https://x.test/a.json"),
        ];
        // Debug builds honour the overrides.
        assert_eq!(ignored_updater_overrides_warning(true, lookup(&vars)), None);
        // Nothing set (blank counts as unset, as when honouring them).
        assert_eq!(ignored_updater_overrides_warning(false, lookup(&[])), None);
        assert_eq!(
            ignored_updater_overrides_warning(false, lookup(&[("OBJECT0_UPDATER_PUBKEY", "  ")])),
            None
        );
    }

    #[test]
    fn the_webview_cannot_reach_the_updater_plugin_directly() {
        // The plugin's own commands (check, download, install,
        // download_and_install) build their own updater and would skip
        // `ensure_self_update`. object0 updates only through its RPC, which
        // calls `app.updater_builder()` from Rust and needs no capability.
        let capability: Value =
            serde_json::from_str(include_str!("../capabilities/default.json")).unwrap();
        let permissions = capability["permissions"].as_array().unwrap();
        assert!(!permissions.is_empty());
        for permission in permissions {
            let name = permission
                .as_str()
                .or_else(|| permission["identifier"].as_str())
                .unwrap_or_default();
            assert!(
                !name.starts_with("updater:"),
                "capabilities/default.json grants {name}"
            );
        }
    }

    fn needs_moving(path: &str) -> bool {
        is_macos_copy_to_move(Path::new(path))
    }

    #[test]
    fn an_app_run_from_the_mounted_dmg_needs_moving() {
        assert!(needs_moving(
            "/Volumes/object0/object0.app/Contents/MacOS/object0"
        ));
        assert!(needs_moving(
            "/Volumes/object0 2.0.0/object0.app/Contents/MacOS/object0"
        ));
    }

    #[test]
    fn an_app_on_another_volume_needs_moving() {
        // The plugin's backup folder is on the startup disk, so replacing an
        // app on another volume fails with a cross-device rename.
        assert!(needs_moving(
            "/Volumes/External/Apps/object0.app/Contents/MacOS/object0"
        ));
    }

    #[test]
    fn a_translocated_app_needs_moving() {
        assert!(needs_moving(
            "/private/var/folders/ab/cd1234/T/AppTranslocation/0A1B2C3D-4E5F/d/object0.app/Contents/MacOS/object0"
        ));
    }

    #[test]
    fn an_installed_app_does_not_need_moving() {
        assert!(!needs_moving(
            "/Applications/object0.app/Contents/MacOS/object0"
        ));
        assert!(!needs_moving(
            "/Users/me/Applications/object0.app/Contents/MacOS/object0"
        ));
        assert!(!needs_moving(
            "/Users/me/Volumes/object0.app/Contents/MacOS/object0"
        ));
        assert!(!needs_moving(
            "/Users/me/AppTranslocationNotes/object0.app/Contents/MacOS/object0"
        ));
        assert!(!needs_moving(
            "Volumes/x/object0.app/Contents/MacOS/object0"
        ));
        assert!(!needs_moving("/Volumes"));
    }

    #[test]
    fn only_an_installed_app_bundle_can_replace_itself() {
        let can = |path: &str| macos_copy_can_replace_itself(Path::new(path));
        assert!(can("/Applications/object0.app/Contents/MacOS/object0"));
        assert!(can(
            "/Users/me/Applications/object0.app/Contents/MacOS/object0"
        ));
        assert!(!can("/Volumes/object0/object0.app/Contents/MacOS/object0"));
        assert!(!can(
            "/private/var/folders/ab/cd/T/AppTranslocation/0A1B/d/object0.app/Contents/MacOS/object0"
        ));
        assert!(!can("/Users/me/Downloads/object0"));
        assert!(!can(
            "/Users/me/Projects/object0/src-tauri/target/debug/object0"
        ));
    }

    #[test]
    fn macos_copies_read_only_the_bundle_key() {
        for arch in ["aarch64", "x86_64"] {
            for mode in [UpdateMode::SelfUpdate, UpdateMode::Manual] {
                assert_eq!(
                    updater_feed_target(mode, "macos", arch).as_deref(),
                    Some(format!("darwin-{arch}-bundle").as_str())
                );
            }
        }
    }

    /// The installer names tauri-plugin-updater 2.10.1 puts in a feed key
    /// (its private `Installer::name`). Exhaustive, so a new installer in the
    /// plugin stops this compiling until it is added here.
    fn plugin_installer_name(installer: tauri_plugin_updater::Installer) -> &'static str {
        use tauri_plugin_updater::Installer;
        match installer {
            Installer::AppImage => "appimage",
            Installer::Deb => "deb",
            Installer::Rpm => "rpm",
            Installer::App => "app",
            Installer::Msi => "msi",
            Installer::Nsis => "nsis",
        }
    }

    /// The keys the plugin's default lookup tries for a macOS copy with this
    /// installer: `{os}-{arch}-{installer}`, then `{os}-{arch}`. tauri-utils
    /// reports every macOS binary as `App`, bare or bundled, but every
    /// installer is covered here.
    fn plugin_default_lookup(arch: &str) -> Vec<String> {
        use tauri_plugin_updater::Installer;
        let mut keys: Vec<String> = [
            Installer::AppImage,
            Installer::Deb,
            Installer::Rpm,
            Installer::App,
            Installer::Msi,
            Installer::Nsis,
        ]
        .into_iter()
        .map(|installer| format!("darwin-{arch}-{}", plugin_installer_name(installer)))
        .collect();
        keys.push(format!("darwin-{arch}"));
        keys
    }

    #[test]
    fn the_bundle_key_is_outside_the_plugins_default_lookup() {
        for arch in ["aarch64", "x86_64"] {
            let reachable = plugin_default_lookup(arch);
            for mode in [UpdateMode::SelfUpdate, UpdateMode::Manual] {
                let key = updater_feed_target(mode, "macos", arch).unwrap();
                assert!(
                    !reachable.contains(&key),
                    "{key} is a key every macOS copy looks up"
                );
            }
        }
    }

    #[test]
    fn other_copies_keep_the_plugins_default_lookup() {
        for mode in [
            UpdateMode::SelfUpdate,
            UpdateMode::PackageManager,
            UpdateMode::Manual,
            UpdateMode::Unavailable,
        ] {
            for os in ["linux", "windows"] {
                assert_eq!(updater_feed_target(mode, os, "x86_64"), None);
            }
        }
        // A copy with no updates never asks the feed anything.
        assert_eq!(
            updater_feed_target(UpdateMode::Unavailable, "macos", "aarch64"),
            None
        );
    }
}
