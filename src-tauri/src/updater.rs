//! Self-update: endpoint/channel config, version check, download + apply, and
//! the periodic background check loop.

use super::*;
use tauri::utils::config::BundleType;

const PACKAGE_MANAGER_UPDATE_REFUSAL: &str =
    "This copy of object0 is managed by your package manager. Update it there.";
const UNAVAILABLE_UPDATE_REFUSAL: &str = "Updates aren't available for this build of object0.";

/// How this copy of object0 gets updated.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum UpdateMode {
    /// object0 downloads and installs updates itself.
    SelfUpdate,
    /// Installed by a system package manager (the AUR's `object0-bin` repackages
    /// the `.deb`): only tell the user a version exists.
    PackageManager,
    /// No update channel (dev builds, unknown bundles): the update server is
    /// never contacted.
    Unavailable,
}

/// Decides the update mode from the OS and how the binary was bundled.
pub(crate) fn update_mode(os: &str, bundle: Option<BundleType>) -> UpdateMode {
    match (os, bundle) {
        ("linux", Some(BundleType::AppImage)) => UpdateMode::SelfUpdate,
        ("linux", Some(BundleType::Deb | BundleType::Rpm)) => UpdateMode::PackageManager,
        ("windows", Some(BundleType::Nsis | BundleType::Msi)) => UpdateMode::SelfUpdate,
        ("macos", _) => UpdateMode::SelfUpdate,
        _ => UpdateMode::Unavailable,
    }
}

/// The update mode of the running binary.
pub(crate) fn current_update_mode() -> UpdateMode {
    update_mode(std::env::consts::OS, tauri::utils::platform::bundle_type())
}

/// Refuses anything that would download or install an update unless this copy
/// updates itself.
pub(crate) fn ensure_self_update(mode: UpdateMode) -> Result<(), String> {
    match mode {
        UpdateMode::SelfUpdate => Ok(()),
        UpdateMode::PackageManager => Err(PACKAGE_MANAGER_UPDATE_REFUSAL.to_string()),
        UpdateMode::Unavailable => Err(UNAVAILABLE_UPDATE_REFUSAL.to_string()),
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
        UpdateMode::PackageManager => BackgroundUpdateAction::AnnounceOnly,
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

pub(crate) fn env_updater_endpoints() -> Result<Option<Vec<Url>>, String> {
    let Some(raw) = env_var_non_empty("OBJECT0_UPDATER_ENDPOINTS") else {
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

pub(crate) fn updater_local_info_endpoint() -> String {
    let Some(raw) = env_var_non_empty("OBJECT0_UPDATER_ENDPOINTS") else {
        return DEFAULT_UPDATER_ENDPOINT.to_string();
    };

    raw.split([',', '\n', '\r'])
        .map(str::trim)
        .find(|value| !value.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| DEFAULT_UPDATER_ENDPOINT.to_string())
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

pub(crate) fn configured_updater(app: &AppHandle) -> Result<tauri_plugin_updater::Updater, String> {
    let mut builder = app.updater_builder();

    if let Some(pubkey) = env_var_non_empty("OBJECT0_UPDATER_PUBKEY") {
        builder = builder.pubkey(pubkey);
    }

    if let Some(endpoints) = env_updater_endpoints()? {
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

    let updater = configured_updater(app)?;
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
/// as not ready to install. For copies the package manager updates.
pub(crate) async fn announce_update_if_available(
    app: &AppHandle,
    mode: UpdateMode,
) -> Result<bool, String> {
    let updater = configured_updater(app)?;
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
    ensure_self_update(current_update_mode())?;

    let updater = configured_updater(app)?;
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
            update_mode("linux", Some(BundleType::AppImage)),
            UpdateMode::SelfUpdate
        );
    }

    #[test]
    fn linux_packages_use_the_package_manager() {
        for bundle in [BundleType::Deb, BundleType::Rpm] {
            assert_eq!(
                update_mode("linux", Some(bundle)),
                UpdateMode::PackageManager
            );
        }
    }

    #[test]
    fn windows_installers_self_update() {
        for bundle in [BundleType::Nsis, BundleType::Msi] {
            assert_eq!(update_mode("windows", Some(bundle)), UpdateMode::SelfUpdate);
        }
    }

    #[test]
    fn macos_self_updates() {
        for bundle in [Some(BundleType::App), Some(BundleType::Dmg), None] {
            assert_eq!(update_mode("macos", bundle), UpdateMode::SelfUpdate);
        }
    }

    #[test]
    fn unknown_bundle_is_unavailable() {
        assert_eq!(update_mode("linux", None), UpdateMode::Unavailable);
        assert_eq!(update_mode("windows", None), UpdateMode::Unavailable);
    }

    #[test]
    fn mismatched_bundle_for_the_os_is_unavailable() {
        assert_eq!(
            update_mode("linux", Some(BundleType::Msi)),
            UpdateMode::Unavailable
        );
        assert_eq!(
            update_mode("windows", Some(BundleType::Deb)),
            UpdateMode::Unavailable
        );
        assert_eq!(
            update_mode("freebsd", Some(BundleType::AppImage)),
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
        for mode in [UpdateMode::PackageManager, UpdateMode::Unavailable] {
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
}
