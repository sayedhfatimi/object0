//! Generic helpers: state-lock, timestamps, payload parsing, atomic file IO,
//! path normalization/sanitization, and glob matching.

use super::*;

/// Expands a leading `~/` with `HOME`, as before 2.0: uploads and folder sync
/// rely on this rule, so it does not use [`home_dir_with`]'s fallback. With no
/// `HOME` the path is returned as given.
pub(crate) fn expand_user_path(path: &str) -> PathBuf {
    expand_user_path_with(path, crate::updater::process_env)
}

pub(crate) fn expand_user_path_with(
    path: &str,
    lookup: impl Fn(&str) -> Option<String>,
) -> PathBuf {
    if let Some(stripped) = path.strip_prefix("~/") {
        if let Some(home) = lookup("HOME") {
            return PathBuf::from(home).join(stripped);
        }
    }
    PathBuf::from(path)
}

/// The user's home folder for downloads: `HOME`, else `USERPROFILE` (Windows
/// rarely sets `HOME`). A blank or relative value is skipped, so nothing is
/// ever resolved against the working directory; a usable value is returned
/// exactly as set.
pub(crate) fn home_dir_with(lookup: impl Fn(&str) -> Option<String>) -> Option<PathBuf> {
    ["HOME", "USERPROFILE"].into_iter().find_map(|key| {
        let value = lookup(key)?;
        if value.trim().is_empty() {
            return None;
        }
        let path = PathBuf::from(value);
        path.is_absolute().then_some(path)
    })
}

/// The folder single-file downloads are saved to: `Downloads` in the user's
/// home folder.
pub(crate) fn downloads_dir() -> Result<PathBuf, String> {
    downloads_dir_with(crate::updater::process_env)
}

pub(crate) fn downloads_dir_with(
    lookup: impl Fn(&str) -> Option<String>,
) -> Result<PathBuf, String> {
    home_dir_with(lookup)
        .map(|home| home.join("Downloads"))
        .ok_or_else(|| {
            "Couldn't find your Downloads folder: neither HOME nor USERPROFILE is set to a full path"
                .to_string()
        })
}

pub(crate) fn sanitize_relative_path(relative_path: &str) -> Option<PathBuf> {
    // Reject backslashes outright. On non-Windows builds `\` is NOT a path
    // separator, so a key like `..\..\secret` would slip past the component
    // check below yet still traverse when the same key is handled on Windows.
    if relative_path.contains('\\') {
        return None;
    }
    let candidate = Path::new(relative_path);
    // Require every component to be a plain file/dir name. This rejects, in one
    // check: absolute paths, the root dir, the `.`/`..` segments, and Windows
    // drive prefixes (e.g. `C:foo`, which parses as a `Prefix` component there).
    if candidate
        .components()
        .all(|component| matches!(component, Component::Normal(_)))
    {
        Some(candidate.to_path_buf())
    } else {
        None
    }
}

/// The file name a single-file download falls back to when the object key
/// leaves nothing usable (an empty key, a trailing `/`, `.` or `..`).
pub(crate) const DOWNLOAD_FALLBACK_NAME: &str = "download";

/// The name a downloaded object is written under on this OS. See
/// [`safe_download_file_name_for`].
pub(crate) fn safe_download_file_name(key: &str) -> String {
    safe_download_file_name_for(key, cfg!(windows))
}

/// The name a downloaded object is written under, for Windows or for any other
/// OS. The rule, in order:
///
/// 1. Take the key's last non-empty segment, splitting on both `/` and `\`.
/// 2. Replace control characters with `_`; on Windows also `< > : " | ? *`.
/// 3. On Windows, drop trailing dots and spaces (Windows would drop them anyway).
/// 4. An empty name, `.` or `..` becomes [`DOWNLOAD_FALLBACK_NAME`].
/// 5. On Windows, a device name (`CON`, `PRN`, `AUX`, `NUL`, `COM0`–`COM9`,
///    `LPT0`–`LPT9`, the superscript-digit ports, `CONIN$`, `CONOUT$`), with or
///    without an extension and in any case, gets a leading `_`.
///
/// The result is always one plain path component, so joining it onto a folder
/// never leaves that folder. Names every OS accepts come through unchanged.
pub(crate) fn safe_download_file_name_for(key: &str, windows: bool) -> String {
    let segment = key
        .split(['/', '\\'])
        .rfind(|part| !part.is_empty())
        .unwrap_or("");
    let replaced: String = segment
        .chars()
        .map(|ch| {
            if ch.is_control() || (windows && WINDOWS_FORBIDDEN_CHARS.contains(&ch)) {
                '_'
            } else {
                ch
            }
        })
        .collect();
    let trimmed = if windows {
        replaced.trim_end_matches(['.', ' '])
    } else {
        replaced.as_str()
    };
    let name = if trimmed.is_empty() || trimmed == "." || trimmed == ".." {
        DOWNLOAD_FALLBACK_NAME.to_string()
    } else if windows && is_windows_device_name(trimmed) {
        format!("_{trimmed}")
    } else {
        trimmed.to_string()
    };
    // Belt and braces: the name must parse as exactly one plain component.
    match sanitize_relative_path(&name) {
        Some(path) if path.components().count() == 1 => name,
        _ => DOWNLOAD_FALLBACK_NAME.to_string(),
    }
}

const WINDOWS_FORBIDDEN_CHARS: [char; 7] = ['<', '>', ':', '"', '|', '?', '*'];

/// Whether Windows treats `name` as a device: the part before the first `.`,
/// less trailing spaces, is a reserved device name in any case.
fn is_windows_device_name(name: &str) -> bool {
    let stem = name
        .split('.')
        .next()
        .unwrap_or("")
        .trim_end_matches(' ')
        .to_ascii_uppercase();
    if matches!(
        stem.as_str(),
        "CON" | "PRN" | "AUX" | "NUL" | "CONIN$" | "CONOUT$"
    ) {
        return true;
    }
    let mut chars = stem.chars();
    let prefix: String = chars.by_ref().take(3).collect();
    let rest: Vec<char> = chars.collect();
    (prefix == "COM" || prefix == "LPT")
        && rest.len() == 1
        && (rest[0].is_ascii_digit() || matches!(rest[0], '\u{b9}' | '\u{b2}' | '\u{b3}'))
}

/// Where a single-file download of `key` is written: always directly inside
/// `downloads_dir`, under [`safe_download_file_name`].
pub(crate) fn download_destination(downloads_dir: &Path, key: &str) -> PathBuf {
    download_destination_for(downloads_dir, key, cfg!(windows))
}

pub(crate) fn download_destination_for(downloads_dir: &Path, key: &str, windows: bool) -> PathBuf {
    downloads_dir.join(safe_download_file_name_for(key, windows))
}

/// The path a file inside a folder download is written under, relative to the
/// download's folder. The relative path must pass [`sanitize_relative_path`]
/// (no `..`, no root, no `\\`) and not be a folder marker (ending in `/`), or
/// the file is skipped (`None`); then every
/// segment goes through [`safe_download_file_name_for`].
pub(crate) fn safe_download_relative_path_for(relative: &str, windows: bool) -> Option<PathBuf> {
    // A key ending in `/` marks an empty folder; it is not a file to write.
    if relative.ends_with('/') {
        return None;
    }
    let checked = sanitize_relative_path(relative)?;
    let mut safe = PathBuf::new();
    for component in checked.components() {
        safe.push(safe_download_file_name_for(
            &component.as_os_str().to_string_lossy(),
            windows,
        ));
    }
    (!safe.as_os_str().is_empty()).then_some(safe)
}

/// Where a file inside a folder download is written:
/// `<destination>/<folder name>/<safe relative path>`, or `None` when the
/// relative path would leave the folder (the file is skipped).
pub(crate) fn folder_download_destination(
    destination: &Path,
    prefix: &str,
    relative: &str,
) -> Option<PathBuf> {
    folder_download_destination_for(destination, prefix, relative, cfg!(windows))
}

pub(crate) fn folder_download_destination_for(
    destination: &Path,
    prefix: &str,
    relative: &str,
    windows: bool,
) -> Option<PathBuf> {
    let safe_relative = safe_download_relative_path_for(relative, windows)?;
    Some(
        destination
            .join(safe_download_file_name_for(prefix, windows))
            .join(safe_relative),
    )
}

pub(crate) fn normalize_slashes(path: &Path) -> String {
    path.components()
        .filter_map(|part| match part {
            Component::Normal(value) => Some(value.to_string_lossy().to_string()),
            _ => None,
        })
        .collect::<Vec<_>>()
        .join("/")
}

pub(crate) fn join_prefix_key(prefix: &str, key: &str) -> String {
    format!("{}{}", normalize_prefix(prefix), key)
}

pub(crate) fn wildcard_matches(pattern: &str, text: &str) -> bool {
    let pattern = pattern.as_bytes();
    let text = text.as_bytes();

    let mut p: usize = 0;
    let mut t: usize = 0;
    let mut star_pat: Option<usize> = None;
    let mut star_text: usize = 0;

    while t < text.len() {
        if p < pattern.len() && (pattern[p] == b'?' || pattern[p] == text[t]) {
            p += 1;
            t += 1;
        } else if p < pattern.len() && pattern[p] == b'*' {
            while p < pattern.len() && pattern[p] == b'*' {
                p += 1;
            }
            star_pat = Some(p);
            star_text = t;
        } else if let Some(saved_p) = star_pat {
            star_text += 1;
            t = star_text;
            p = saved_p;
        } else {
            return false;
        }
    }

    while p < pattern.len() && pattern[p] == b'*' {
        p += 1;
    }

    p == pattern.len()
}

pub(crate) fn is_excluded_path(relative_path: &str, patterns: &[String]) -> bool {
    let normalized = relative_path.replace('\\', "/");
    let basename = normalized.rsplit('/').next().unwrap_or_default();

    patterns.iter().any(|pattern| {
        let pat = pattern.replace('\\', "/");
        wildcard_matches(&pat, &normalized) || wildcard_matches(&pat, basename)
    })
}

pub(crate) fn file_mtime_millis(path: &Path) -> Option<i64> {
    fs::metadata(path)
        .ok()
        .and_then(|meta| meta.modified().ok())
        .and_then(|mtime| mtime.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as i64)
}

/// A local folder scan, with the paths it couldn't read.
#[derive(Debug)]
pub(crate) struct LocalScan {
    pub(crate) files: Vec<LocalFileInfo>,
    /// Relative paths the walk failed on, sorted: a subfolder it couldn't
    /// read, an entry that vanished mid-scan, or "" for the folder itself.
    /// Files under them are unknown, not deleted.
    pub(crate) unreadable: Vec<String>,
}

#[cfg(test)]
pub(crate) fn scan_local_directory(local_path: &Path, exclude_patterns: &[String]) -> Vec<LocalFileInfo> {
    scan_local_directory_reporting_gaps(local_path, exclude_patterns).files
}

pub(crate) fn scan_local_directory_reporting_gaps(
    local_path: &Path,
    exclude_patterns: &[String],
) -> LocalScan {
    let mut scan = LocalScan {
        files: Vec::new(),
        unreadable: Vec::new(),
    };
    if !local_path.exists() {
        return scan;
    }

    for entry in WalkDir::new(local_path).follow_links(false) {
        let entry = match entry {
            Ok(entry) => entry,
            Err(err) => {
                let relative = err
                    .path()
                    .and_then(|path| path.strip_prefix(local_path).ok())
                    .map(normalize_slashes)
                    .unwrap_or_default();
                // Never filtered by the exclude patterns: they match a path or
                // its last segment, so an excluded folder's name says nothing
                // about the files under it. The planner skips excluded paths.
                scan.unreadable.push(relative);
                continue;
            }
        };
        if !entry.file_type().is_file() {
            continue;
        }

        let Ok(relative) = entry.path().strip_prefix(local_path) else {
            continue;
        };
        let relative_path = normalize_slashes(relative);
        if relative_path.is_empty() || is_excluded_path(&relative_path, exclude_patterns) {
            continue;
        }

        let size = entry.metadata().map(|m| m.len() as i64).unwrap_or(0).max(0);
        // The file was just walked, so a stat failure is rare; epoch is an
        // acceptable "treat as changed" fallback for change detection here.
        let mtime_ms = file_mtime_millis(entry.path()).unwrap_or(0);

        scan.files.push(LocalFileInfo {
            relative_path,
            size,
            mtime_ms,
        });
    }

    scan.unreadable.sort();
    scan.unreadable.dedup();
    scan
}

pub(crate) fn parse_iso_millis(value: &str) -> Option<i64> {
    chrono::DateTime::parse_from_rfc3339(value)
        .ok()
        .map(|dt| dt.timestamp_millis())
}


pub(crate) fn normalize_prefix(prefix: &str) -> String {
    if prefix.is_empty() {
        String::new()
    } else if prefix.ends_with('/') {
        prefix.to_string()
    } else {
        format!("{prefix}/")
    }
}

pub(crate) fn map_str<'a>(map: &'a Map<String, Value>, key: &str) -> Option<&'a str> {
    map.get(key).and_then(Value::as_str)
}

pub(crate) fn lock_state<'a, T>(mutex: &'a Mutex<T>) -> Result<std::sync::MutexGuard<'a, T>, String> {
    mutex.lock().map_err(|_| "State lock poisoned".to_string())
}

pub(crate) fn now_iso() -> String {
    Utc::now().to_rfc3339()
}

pub(crate) fn payload_or_null(payload: Option<Value>) -> Value {
    payload.unwrap_or(Value::Null)
}

pub(crate) fn parse_payload<T>(payload: Value) -> Result<T, String>
where
    T: for<'de> Deserialize<'de>,
{
    serde_json::from_value(payload).map_err(|err| format!("Invalid payload: {err}"))
}

pub(crate) fn ensure_parent_dir(path: &Path) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|err| format!("Failed to create {}: {err}", parent.display()))?;
    }
    Ok(())
}

/// Write `contents` to `path` atomically: write a uniquely-named temp file in
/// the same directory, then rename it over the target. Because the temp name is
/// unique and `fs::rename` is atomic on one filesystem, a reader (or a crash, or
/// a concurrent writer) never observes a torn/partial file.
pub(crate) fn write_atomic(path: &Path, contents: &[u8]) -> Result<(), String> {
    ensure_parent_dir(path)?;
    let tmp = path.with_file_name(format!(".object0-{}.tmp", Uuid::new_v4()));
    fs::write(&tmp, contents)
        .map_err(|err| format!("Failed to write {}: {err}", tmp.display()))?;
    fs::rename(&tmp, path).map_err(|err| {
        let _ = fs::remove_file(&tmp); // best-effort cleanup of the orphan temp
        format!("Failed to persist {}: {err}", path.display())
    })
}

#[cfg(test)]
mod download_name_tests {
    use super::*;

    const UNIX: bool = false;
    const WINDOWS: bool = true;

    fn both(key: &str) -> (String, String) {
        (
            safe_download_file_name_for(key, UNIX),
            safe_download_file_name_for(key, WINDOWS),
        )
    }

    /// Keys a bucket could hold that try to leave the downloads folder, name a
    /// device, or carry characters a file system rejects.
    const HOSTILE_KEYS: &[&str] = &[
        "..",
        ".",
        "a/..",
        "a/../",
        "../",
        "..\\",
        "../../etc/passwd",
        "..\\..\\x",
        "a/..\\..\\x",
        "..\\..\\Users\\me\\AppData\\Roaming\\evil.exe",
        "C:\\Windows\\System32\\evil.dll",
        "C:evil.txt",
        "\\\\server\\share\\x",
        "/",
        "\\",
        "",
        "///",
        "...",
        ". .",
        "CON",
        "con.txt",
        "NUL.tar.gz",
        "COM1",
        "lpt9.log",
        "COM\u{b9}",
        "CON ",
        "AUX.",
        "CONIN$",
        "bad\nname.txt",
        "nul\u{0}byte",
        "\u{7f}",
        "\u{9b}csi",
        "a<b>c:d\"e|f?g*h",
        "name.txt  ",
        "name. . .",
        "folder/",
    ];

    #[test]
    fn normal_names_are_unchanged_on_every_os() {
        for (key, name) in [
            ("photos/2024/IMG_0001.jpg", "IMG_0001.jpg"),
            ("report.final.pdf", "report.final.pdf"),
            ("a b c.txt", "a b c.txt"),
            (
                "docs/\u{65e5}\u{672c}\u{8a9e}.txt",
                "\u{65e5}\u{672c}\u{8a9e}.txt",
            ),
            ("archive.tar.gz", "archive.tar.gz"),
            (".env", ".env"),
            ("a/b/.hidden", ".hidden"),
            ("icon.png", "icon.png"),
            ("CONSOLE.txt", "CONSOLE.txt"),
            ("COM10", "COM10"),
            ("nul1", "nul1"),
            ("dir/sub/", "sub"),
        ] {
            assert_eq!(
                both(key),
                (name.to_string(), name.to_string()),
                "key {key:?}"
            );
        }
    }

    #[test]
    fn names_windows_accepts_are_unchanged_off_windows() {
        for key in [
            "2024-01-01T10:00:00.log",
            "file.",
            "trailing ",
            "CON",
            "a<b>.txt",
            "what?.txt",
        ] {
            assert_eq!(safe_download_file_name_for(key, UNIX), key, "key {key:?}");
        }
    }

    #[test]
    fn both_separators_split_the_key() {
        for (key, name) in [
            ("..\\..\\x", "x"),
            ("a\\b\\c.txt", "c.txt"),
            ("../../etc/passwd", "passwd"),
            ("C:\\Windows\\System32\\evil.dll", "evil.dll"),
            ("a/..\\..\\x", "x"),
            ("\\\\server\\share\\x", "x"),
        ] {
            assert_eq!(
                both(key),
                (name.to_string(), name.to_string()),
                "key {key:?}"
            );
        }
    }

    #[test]
    fn dot_and_empty_names_fall_back() {
        for key in [
            "", "/", "///", "\\", ".", "..", "a/.", "a/..", "a/../", "..\\", "./",
        ] {
            assert_eq!(
                both(key),
                (
                    DOWNLOAD_FALLBACK_NAME.to_string(),
                    DOWNLOAD_FALLBACK_NAME.to_string()
                ),
                "key {key:?}"
            );
        }
    }

    #[test]
    fn control_characters_become_underscores() {
        assert_eq!(both("bad\nname.txt").0, "bad_name.txt");
        assert_eq!(both("bad\nname.txt").1, "bad_name.txt");
        assert_eq!(both("nul\u{0}byte").0, "nul_byte");
        assert_eq!(both("\u{7f}").0, "_");
        assert_eq!(both("\u{9b}csi").1, "_csi");
        assert_eq!(both("tab\there").0, "tab_here");
    }

    #[test]
    fn windows_drops_characters_it_rejects() {
        assert_eq!(
            safe_download_file_name_for("a<b>c:d\"e|f?g*h", WINDOWS),
            "a_b_c_d_e_f_g_h"
        );
        assert_eq!(
            safe_download_file_name_for("C:evil.txt", WINDOWS),
            "C_evil.txt"
        );
        assert_eq!(
            safe_download_file_name_for("2024-01-01T10:00:00.log", WINDOWS),
            "2024-01-01T10_00_00.log"
        );
    }

    #[test]
    fn windows_trims_trailing_dots_and_spaces() {
        assert_eq!(
            safe_download_file_name_for("name.txt  ", WINDOWS),
            "name.txt"
        );
        assert_eq!(safe_download_file_name_for("name. . .", WINDOWS), "name");
        assert_eq!(safe_download_file_name_for("file.", WINDOWS), "file");
        assert_eq!(
            safe_download_file_name_for("...", WINDOWS),
            DOWNLOAD_FALLBACK_NAME
        );
        assert_eq!(
            safe_download_file_name_for(". .", WINDOWS),
            DOWNLOAD_FALLBACK_NAME
        );
    }

    #[test]
    fn windows_device_names_get_a_prefix() {
        for (key, name) in [
            ("CON", "_CON"),
            ("con.txt", "_con.txt"),
            ("NUL.tar.gz", "_NUL.tar.gz"),
            ("prn", "_prn"),
            ("Aux.json", "_Aux.json"),
            ("COM1", "_COM1"),
            ("com0.bin", "_com0.bin"),
            ("lpt9.log", "_lpt9.log"),
            ("COM\u{b9}", "_COM\u{b9}"),
            ("LPT\u{b3}.txt", "_LPT\u{b3}.txt"),
            ("CON ", "_CON"),
            ("AUX.", "_AUX"),
            ("CON .txt", "_CON .txt"),
            ("CONIN$", "_CONIN$"),
            ("conout$.log", "_conout$.log"),
            ("dir\\NUL", "_NUL"),
        ] {
            assert_eq!(
                safe_download_file_name_for(key, WINDOWS),
                name,
                "key {key:?}"
            );
        }
        assert_eq!(safe_download_file_name_for("CON", UNIX), "CON");
    }

    #[test]
    fn every_hostile_key_becomes_one_plain_name() {
        const DEVICES: &[&str] = &["CON", "PRN", "AUX", "NUL", "CONIN$", "CONOUT$"];
        for windows in [UNIX, WINDOWS] {
            for key in HOSTILE_KEYS {
                let name = safe_download_file_name_for(key, windows);
                let context = format!("key {key:?} windows={windows} -> {name:?}");
                assert!(!name.is_empty(), "{context}");
                assert!(name != "." && name != "..", "{context}");
                assert!(!name.contains(['/', '\\']), "{context}");
                assert!(!name.chars().any(char::is_control), "{context}");
                let parsed = sanitize_relative_path(&name).expect(&context);
                assert_eq!(parsed.components().count(), 1, "{context}");
                if windows {
                    assert!(
                        !name.contains(['<', '>', ':', '"', '|', '?', '*']),
                        "{context}"
                    );
                    assert!(!name.ends_with(['.', ' ']), "{context}");
                    let stem = name
                        .split('.')
                        .next()
                        .unwrap_or("")
                        .trim_end()
                        .to_ascii_uppercase();
                    assert!(!DEVICES.contains(&stem.as_str()), "{context}");
                    let is_port = (stem.starts_with("COM") || stem.starts_with("LPT"))
                        && stem.chars().count() == 4;
                    assert!(!is_port, "{context}");
                }
            }
        }
    }

    #[test]
    fn single_file_downloads_stay_inside_the_downloads_folder() {
        let root =
            std::env::temp_dir().join(format!("object0-download-name-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        let downloads = root.join("Downloads");
        fs::create_dir_all(&downloads).unwrap();
        let real_downloads = downloads.canonicalize().unwrap();

        // Windows names are a subset of what every OS accepts, so the Windows
        // rule is exercised on disk everywhere; the Unix rule only off Windows.
        let modes: &[bool] = if cfg!(windows) {
            &[WINDOWS]
        } else {
            &[UNIX, WINDOWS]
        };
        let mut failures = Vec::new();
        for &windows in modes {
            for key in HOSTILE_KEYS {
                let destination = download_destination_for(&downloads, key, windows);
                // `parent()` alone would accept `Downloads/..`, so also require
                // the last component to be a plain name.
                let plain_last = matches!(
                    destination.components().next_back(),
                    Some(std::path::Component::Normal(_))
                );
                if !plain_last || destination.parent() != Some(downloads.as_path()) {
                    failures.push(format!("{key:?} -> {}", destination.display()));
                    continue;
                }
                fs::write(&destination, b"x").unwrap();
                let written = destination.canonicalize().unwrap();
                if written.parent() != Some(real_downloads.as_path()) {
                    failures.push(format!("{key:?} wrote {}", written.display()));
                }
            }
        }
        let mut beside_downloads: Vec<String> = fs::read_dir(&root)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().to_string_lossy().to_string())
            .collect();
        beside_downloads.sort();
        fs::remove_dir_all(&root).unwrap();

        assert!(failures.is_empty(), "escaped: {failures:#?}");
        assert_eq!(beside_downloads, ["Downloads"]);
    }

    #[test]
    fn the_running_os_uses_its_own_rule() {
        // Literal expectations per OS, so the test can fail on either.
        let (device, colon) = if cfg!(windows) {
            ("_CON", "a_b.txt")
        } else {
            ("CON", "a:b.txt")
        };
        assert_eq!(safe_download_file_name("x/CON"), device);
        assert_eq!(safe_download_file_name("x/a:b.txt"), colon);
        assert_eq!(
            download_destination(Path::new("dl"), "x/..\\..\\y.txt"),
            Path::new("dl").join("y.txt")
        );
    }

    #[test]
    fn folder_download_names_cannot_climb_out() {
        // A folder download writes under `<chosen folder>/<last prefix segment>/`.
        for (prefix, name) in [
            ("photos/", "photos"),
            ("a/b/", "b"),
            ("", DOWNLOAD_FALLBACK_NAME),
            ("../", DOWNLOAD_FALLBACK_NAME),
            ("a/../", DOWNLOAD_FALLBACK_NAME),
            ("..\\..\\x/", "x"),
        ] {
            assert_eq!(
                both(prefix),
                (name.to_string(), name.to_string()),
                "prefix {prefix:?}"
            );
        }
    }
}

#[cfg(test)]
mod downloads_dir_tests {
    use super::*;

    /// A stand-in for the process environment holding only `vars`.
    fn env(vars: &[(&str, &str)]) -> impl Fn(&str) -> Option<String> {
        let vars: Vec<(String, String)> = vars
            .iter()
            .map(|(name, value)| (name.to_string(), value.to_string()))
            .collect();
        move |key| {
            vars.iter()
                .find(|(name, _)| name == key)
                .map(|(_, value)| value.clone())
        }
    }

    fn abs(name: &str) -> String {
        // An absolute path on whichever OS runs the test.
        std::env::temp_dir()
            .join(name)
            .to_string_lossy()
            .to_string()
    }

    #[test]
    fn home_is_used_when_set() {
        let home = abs("home-me");
        let profile = abs("profile-me");
        let lookup = env(&[("HOME", home.as_str()), ("USERPROFILE", profile.as_str())]);
        assert_eq!(
            downloads_dir_with(&lookup),
            Ok(PathBuf::from(&home).join("Downloads"))
        );
    }

    #[test]
    fn the_home_value_is_used_as_given() {
        // Trimmed only to tell a blank value; a real path keeps its spaces.
        let home = abs("home-me ");
        let lookup = env(&[("HOME", home.as_str())]);
        assert_eq!(home_dir_with(&lookup), Some(PathBuf::from(&home)));
        assert_eq!(
            downloads_dir_with(&lookup),
            Ok(PathBuf::from(&home).join("Downloads"))
        );
    }

    #[test]
    fn userprofile_is_used_when_home_is_unset() {
        let profile = abs("profile-me");
        let lookup = env(&[("USERPROFILE", profile.as_str())]);
        assert_eq!(
            downloads_dir_with(&lookup),
            Ok(PathBuf::from(&profile).join("Downloads"))
        );
        assert_eq!(home_dir_with(&lookup), Some(PathBuf::from(&profile)));
    }

    /// `expand_user_path` serves uploads and folder sync, not just downloads,
    /// so it keeps its old rule: `~/` expands with `HOME` and nothing else.
    #[test]
    fn expand_user_path_keeps_its_home_only_rule() {
        let home = abs("home-me");
        let profile = abs("profile-me");
        let both = env(&[("HOME", home.as_str()), ("USERPROFILE", profile.as_str())]);
        assert_eq!(
            expand_user_path_with("~/Sync", &both),
            PathBuf::from(&home).join("Sync")
        );
        // No HOME: left as typed, even with USERPROFILE set.
        let profile_only = env(&[("USERPROFILE", profile.as_str())]);
        assert_eq!(
            expand_user_path_with("~/Sync", &profile_only),
            PathBuf::from("~/Sync")
        );
        assert_eq!(
            expand_user_path_with("~/Sync", env(&[])),
            PathBuf::from("~/Sync")
        );
        // HOME is used as given, blank or relative.
        assert_eq!(
            expand_user_path_with("~/Sync", env(&[("HOME", "")])),
            PathBuf::from("Sync")
        );
        assert_eq!(
            expand_user_path_with("~/Sync", env(&[("HOME", "rel")])),
            PathBuf::from("rel").join("Sync")
        );
        // Only a leading `~/` expands.
        for path in ["/abs/Sync", "Sync", "~", "~Sync", "a/~/b", "~\\Sync"] {
            assert_eq!(
                expand_user_path_with(path, &both),
                PathBuf::from(path),
                "{path:?}"
            );
        }
    }

    #[test]
    fn blank_or_relative_home_falls_through_to_userprofile() {
        let profile = abs("profile-me");
        for home in ["", "   ", "relative/home", "~"] {
            let lookup = env(&[("HOME", home), ("USERPROFILE", profile.as_str())]);
            assert_eq!(
                downloads_dir_with(&lookup),
                Ok(PathBuf::from(&profile).join("Downloads")),
                "HOME={home:?}"
            );
        }
    }

    #[test]
    fn no_usable_home_fails_clearly() {
        let unset: [(&str, &str); 0] = [];
        let blank = [("HOME", ""), ("USERPROFILE", "")];
        let relative = [("HOME", "relative"), ("USERPROFILE", "also/relative")];
        for vars in [&unset[..], &blank[..], &relative[..]] {
            let result = downloads_dir_with(env(vars));
            let message = result.expect_err(&format!("{vars:?} must not resolve"));
            assert!(message.contains("Downloads"), "{message}");
            assert!(
                message.contains("HOME") && message.contains("USERPROFILE"),
                "{message}"
            );
        }
        assert_eq!(home_dir_with(env(&[])), None);
    }
}

#[cfg(test)]
mod folder_download_tests {
    use super::*;

    const UNIX: bool = false;
    const WINDOWS: bool = true;

    fn rel(relative: &str, windows: bool) -> Option<String> {
        safe_download_relative_path_for(relative, windows).map(|path| normalize_slashes(&path))
    }

    #[test]
    fn normal_paths_are_unchanged_on_every_os() {
        for relative in [
            "a.txt",
            "photos/2024/IMG_0001.jpg",
            "deep/er/.hidden",
            "x y/z.tar.gz",
        ] {
            assert_eq!(rel(relative, UNIX).as_deref(), Some(relative));
            assert_eq!(rel(relative, WINDOWS).as_deref(), Some(relative));
        }
    }

    #[test]
    fn every_segment_follows_the_windows_rule() {
        for (relative, expected) in [
            ("photos/ab:evil", "photos/ab_evil"),
            ("photos/NUL", "photos/_NUL"),
            ("photos/COM1.txt", "photos/_COM1.txt"),
            ("photos/x. ", "photos/x"),
            ("CON/readme.txt", "_CON/readme.txt"),
            ("a?b/c*d|e.txt", "a_b/c_d_e.txt"),
            ("dir./file", "dir/file"),
            ("photos/...", "photos/download"),
            ("lpt1 .log/aux", "_lpt1 .log/_aux"),
        ] {
            assert_eq!(
                rel(relative, WINDOWS).as_deref(),
                Some(expected),
                "{relative:?}"
            );
        }
        // Off Windows those names are legal and stay as they are.
        assert_eq!(
            rel("photos/ab:evil", UNIX).as_deref(),
            Some("photos/ab:evil")
        );
        assert_eq!(rel("photos/NUL", UNIX).as_deref(), Some("photos/NUL"));
        assert_eq!(rel("photos/x. ", UNIX).as_deref(), Some("photos/x. "));
    }

    #[test]
    fn control_characters_become_underscores_on_every_os() {
        assert_eq!(rel("a\nb/c\u{0}d", UNIX).as_deref(), Some("a_b/c_d"));
        assert_eq!(rel("a\nb/c\u{0}d", WINDOWS).as_deref(), Some("a_b/c_d"));
    }

    #[test]
    fn folder_markers_are_skipped() {
        // `photos/sub/` is S3's marker for an empty folder, not a file: writing
        // it would leave an empty file `sub` where the folder `sub/` belongs.
        for relative in ["sub/", "photos/sub/", "a/b/c/"] {
            assert_eq!(rel(relative, UNIX), None, "{relative:?}");
            assert_eq!(rel(relative, WINDOWS), None, "{relative:?}");
        }
    }

    #[test]
    fn paths_that_leave_the_folder_are_still_skipped() {
        for relative in [
            "../x",
            "a/../../b",
            "a\\b",
            "..\\..\\x",
            "/abs/path",
            "./x",
            "",
            "C:\\x",
        ] {
            assert_eq!(rel(relative, UNIX), None, "{relative:?}");
            assert_eq!(rel(relative, WINDOWS), None, "{relative:?}");
        }
    }

    #[test]
    fn folder_downloads_stay_inside_the_chosen_folder() {
        let root = std::env::temp_dir().join(format!(
            "object0-folder-download-test-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&root);
        let chosen = root.join("chosen");
        fs::create_dir_all(&chosen).unwrap();
        let real_chosen = chosen.canonicalize().unwrap();

        let prefixes = ["photos/", "../", "..\\..\\x/", "", "CON/", "a:b/"];
        let relatives = [
            "ab:evil",
            "NUL",
            "COM1.txt",
            "x. ",
            "sub/CON/y",
            "a?b/c",
            "ok.txt",
            "...",
            "../escape",
            "a\\..\\..\\b",
        ];
        let modes: &[bool] = if cfg!(windows) {
            &[WINDOWS]
        } else {
            &[UNIX, WINDOWS]
        };
        let mut failures = Vec::new();
        for &windows in modes {
            for prefix in prefixes {
                for relative in relatives {
                    let Some(path) =
                        folder_download_destination_for(&chosen, prefix, relative, windows)
                    else {
                        continue;
                    };
                    let all_plain = path
                        .strip_prefix(&chosen)
                        .map(|rest| rest.components().all(|c| matches!(c, Component::Normal(_))))
                        .unwrap_or(false);
                    if !all_plain {
                        failures.push(format!("{prefix:?} + {relative:?} -> {}", path.display()));
                        continue;
                    }
                    fs::create_dir_all(path.parent().unwrap()).unwrap();
                    if !path.is_dir() {
                        fs::write(&path, b"x").unwrap();
                    }
                    let written = path.canonicalize().unwrap();
                    if !written.starts_with(&real_chosen) {
                        failures.push(format!(
                            "{prefix:?} + {relative:?} wrote {}",
                            written.display()
                        ));
                    }
                }
            }
        }
        let beside: Vec<String> = fs::read_dir(&root)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().to_string_lossy().to_string())
            .collect();
        fs::remove_dir_all(&root).unwrap();

        assert!(failures.is_empty(), "escaped: {failures:#?}");
        assert_eq!(beside, ["chosen"]);
    }

    #[test]
    fn the_running_os_uses_its_own_rule() {
        // Literal expectations per OS, so the test can fail on either.
        let (device, colon) = if cfg!(windows) {
            ("_NUL", "a_b")
        } else {
            ("NUL", "a:b")
        };
        assert_eq!(
            folder_download_destination(Path::new("dl"), "p/", "x/NUL"),
            Some(Path::new("dl").join("p").join("x").join(device))
        );
        assert_eq!(
            folder_download_destination(Path::new("dl"), "p/", "x/a:b"),
            Some(Path::new("dl").join("p").join("x").join(colon))
        );
    }
}
