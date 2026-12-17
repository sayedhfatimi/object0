//! Live folder-sync runtime: rule start/stop, the per-rule watcher + poll
//! loop, a single sync pass, and the aggregate status/active-task queries.

use super::*;

pub(crate) fn wake_folder_sync_slot(wake_tx: &Arc<Mutex<Option<oneshot::Sender<()>>>>) {
    if let Ok(mut slot) = wake_tx.lock() {
        if let Some(tx) = slot.take() {
            let _ = tx.send(());
        }
    }
}

pub(crate) fn wake_folder_sync_control(control: &FolderSyncTaskControl) {
    wake_folder_sync_slot(&control.wake_tx);
}

pub(crate) fn mark_folder_sync_last_change(app: &AppHandle, rule_id: &str, files_watching: i64) {
    let mut snapshot: Option<FolderSyncStateRecord> = None;
    {
        let state = app.state::<AppState>();
        if let Ok(mut runtime) = lock_state(&state.folder_sync) {
            let record =
                runtime
                    .statuses
                    .entry(rule_id.to_string())
                    .or_insert(FolderSyncStateRecord {
                        rule_id: rule_id.to_string(),
                        status: FolderSyncStatus::Watching,
                        files_watching: files_watching.max(0),
                        last_change: None,
                        current_file: None,
                        progress: None,
                    });
            record.last_change = Some(now_iso());
            record.files_watching = files_watching.max(0);
            snapshot = Some(record.clone());
        };
    }

    if let Some(record) = snapshot {
        emit_folder_sync_status_event(app, &record);
    }
}

pub(crate) async fn wait_for_folder_sync_wake(control: &FolderSyncTaskControl, poll_interval_ms: i64) {
    let wait_ms =
        poll_interval_ms.clamp(FOLDER_SYNC_MIN_POLL_MS, FOLDER_SYNC_MAX_POLL_MS) as u64;
    let (tx, rx) = oneshot::channel::<()>();
    if let Ok(mut slot) = control.wake_tx.lock() {
        *slot = Some(tx);
    }

    let _ = tokio::time::timeout(StdDuration::from_millis(wait_ms), rx).await;

    if let Ok(mut slot) = control.wake_tx.lock() {
        *slot = None;
    }
}

/// Each rule's record epoch, guarding record-file writes and clears: a rule's
/// epoch moves on whenever its records are forgotten (repointed or removed).
static FOLDER_SYNC_RECORD_EPOCHS: Mutex<std::collections::BTreeMap<String, u64>> =
    Mutex::new(std::collections::BTreeMap::new());

fn record_epochs() -> std::sync::MutexGuard<'static, std::collections::BTreeMap<String, u64>> {
    FOLDER_SYNC_RECORD_EPOCHS
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// The rule's record epoch, which a pass takes before it loads the records.
pub(crate) fn folder_sync_record_epoch(rule_id: &str) -> u64 {
    record_epochs().get(rule_id).copied().unwrap_or(0)
}

/// Writes a pass's record if its rule's records haven't been forgotten since
/// the pass took `epoch`. A write and a forget never overlap, so a write lands
/// before the clear and is erased, or comes after and is skipped: no task,
/// running or stopped, can leave a stale record behind. Returns whether it
/// wrote.
pub(crate) fn write_folder_sync_record_if_current(
    rule_id: &str,
    epoch: u64,
    write: impl FnOnce() -> Result<(), String>,
) -> Result<bool, String> {
    let epochs = record_epochs();
    if epochs.get(rule_id).copied().unwrap_or(0) != epoch {
        return Ok(false);
    }
    let written = write().map(|()| true);
    drop(epochs);
    written
}

/// Forgets a rule's records: moves its epoch on, then clears them. Even if
/// the clear fails, no pass that started earlier writes again.
pub(crate) fn forget_folder_sync_records_with(
    rule_id: &str,
    clear: impl FnOnce() -> Result<(), String>,
) -> Result<(), String> {
    let mut epochs = record_epochs();
    *epochs.entry(rule_id.to_string()).or_insert(0) += 1;
    let cleared = clear();
    drop(epochs);
    cleared
}

/// Lets an ending task release its rule: removes the rule's entry if it is
/// the task's own, and says whether the task may finish up (set the rule's
/// final status). A rule restarted by an edit already has a new task, whose
/// entry and status the old one must leave alone.
pub(crate) fn remove_folder_sync_task_if_current(
    tasks: &mut HashMap<String, FolderSyncTaskControl>,
    rule_id: &str,
    control: &FolderSyncTaskControl,
) -> bool {
    match tasks.get(rule_id) {
        Some(entry) if !Arc::ptr_eq(&entry.cancel_flag, &control.cancel_flag) => false,
        Some(_) => {
            tasks.remove(rule_id);
            true
        }
        None => true,
    }
}

/// Whether an edit points a rule at another folder, profile (account or
/// endpoint), bucket or prefix. Its
/// records then describe files that aren't there, so they are cleared and the
/// next pass is a new rule's first pass, which never deletes anything.
pub(crate) fn folder_sync_rule_repointed(
    before: &FolderSyncRuleRecord,
    after: &FolderSyncRuleRecord,
) -> bool {
    before.local_path != after.local_path
        || before.profile_id != after.profile_id
        || before.bucket != after.bucket
        || before.bucket_prefix != after.bucket_prefix
}

/// Whether an edit makes a rule's records unsafe to keep: it points the rule
/// elsewhere, or changes its direction. Records kept under one direction can
/// mean a delete under another (a file one direction re-uploads or
/// re-downloads, another deletes), so either way the next pass is a new
/// rule's first pass, which never deletes anything. Deletions made before the
/// change aren't carried across.
pub(crate) fn folder_sync_edit_forgets_records(
    before: &FolderSyncRuleRecord,
    after: &FolderSyncRuleRecord,
) -> bool {
    folder_sync_rule_repointed(before, after) || before.direction != after.direction
}

/// Applies an edit from the webview to a stored rule: its fields replace the
/// stored ones. Returns the edited rule and whether the edit forgets the
/// rule's records ([`folder_sync_edit_forgets_records`]).
pub(crate) fn apply_folder_sync_rule_update(
    stored: &FolderSyncRuleRecord,
    update: Map<String, Value>,
) -> Result<(FolderSyncRuleRecord, bool), String> {
    let mut rule_value = serde_json::to_value(stored.clone())
        .map_err(|err| format!("Failed to serialize stored rule: {err}"))?;
    let Some(rule_obj) = rule_value.as_object_mut() else {
        return Err("Invalid stored rule format".to_string());
    };
    for (key, value) in update {
        rule_obj.insert(key, value);
    }
    let updated = serde_json::from_value::<FolderSyncRuleRecord>(rule_value)
        .map_err(|err| format!("Invalid folder sync update: {err}"))?;
    let forget_records = folder_sync_edit_forgets_records(stored, &updated);
    Ok((updated, forget_records))
}

/// What the update RPC asks of the app: the rules file and the rule's task.
pub(crate) trait FolderSyncRuleOps {
    fn load_rules(&mut self) -> Vec<FolderSyncRuleRecord>;
    fn save_rules(&mut self, rules: &[FolderSyncRuleRecord]) -> Result<(), String>;
    fn stop(&mut self, rule_id: &str);
    fn forget_records(&mut self, rule_id: &str) -> Result<(), String>;
    fn start(&mut self, rule_id: &str);
}

pub(crate) struct AppFolderSyncRuleOps<'a>(pub(crate) &'a AppHandle);

impl FolderSyncRuleOps for AppFolderSyncRuleOps<'_> {
    fn load_rules(&mut self) -> Vec<FolderSyncRuleRecord> {
        load_folder_sync_rules_records()
    }
    fn save_rules(&mut self, rules: &[FolderSyncRuleRecord]) -> Result<(), String> {
        save_folder_sync_rules_records(rules)
    }
    fn stop(&mut self, rule_id: &str) {
        stop_folder_sync_rule(self.0, rule_id);
    }
    fn forget_records(&mut self, rule_id: &str) -> Result<(), String> {
        forget_folder_sync_records_with(rule_id, || remove_folder_sync_file_records(rule_id))
    }
    fn start(&mut self, rule_id: &str) {
        let _ = start_folder_sync_rule(self.0, rule_id);
    }
}

/// Edits a stored rule. The rule is stopped first, so a pass still running
/// sees its cancel flag before it acts. An edit that makes its records unsafe
/// ([`folder_sync_edit_forgets_records`]) forgets them before the save, and
/// again after it, so a pass started in between (Sync now, start-all) can't
/// write a record for the old place under the new epoch. On failure the stored
/// rule is unchanged and runs again as it was.
pub(crate) fn run_folder_sync_rule_update(
    rule_id: &str,
    update: Map<String, Value>,
    ops: &mut impl FolderSyncRuleOps,
) -> Result<FolderSyncRuleRecord, String> {
    let rules_lock = lock_folder_sync_rules();
    let mut rules = ops.load_rules();
    let Some(rule) = rules.iter_mut().find(|rule| rule.id == rule_id) else {
        return Err("Rule not found".to_string());
    };
    let (updated, forget_records) = apply_folder_sync_rule_update(rule, update)?;
    *rule = updated.clone();

    ops.stop(rule_id);
    if forget_records {
        if let Err(err) = ops.forget_records(rule_id) {
            drop(rules_lock);
            ops.start(rule_id);
            return Err(format!("Couldn't forget the rule's synced files: {err}"));
        }
    }
    if let Err(err) = ops.save_rules(&rules) {
        drop(rules_lock);
        ops.start(rule_id);
        return Err(if forget_records {
            format!(
                "Couldn't save the rule: {err}. Its sync records were reset, \
                 so its next pass deletes nothing."
            )
        } else {
            err
        });
    }
    drop(rules_lock);

    if forget_records {
        if let Err(err) = ops.forget_records(rule_id) {
            // Its epoch moved on regardless, so no earlier pass writes again.
            eprintln!("Edited folder sync rule {rule_id}, but couldn't clear its records: {err}");
        }
    }
    if updated.enabled {
        ops.start(rule_id);
    }
    Ok(updated)
}

/// Whether a pass may still act: its rule wasn't stopped, and its records
/// weren't forgotten (repointed, removed or re-directed) since it took
/// `record_epoch`.
pub(crate) fn folder_sync_pass_may_act(
    cancel_flag: &AtomicBool,
    rule_id: &str,
    record_epoch: u64,
) -> bool {
    !cancel_flag.load(Ordering::SeqCst) && folder_sync_record_epoch(rule_id) == record_epoch
}

pub(crate) async fn run_folder_sync_once(
    app: &AppHandle,
    rule: &FolderSyncRuleRecord,
    control: &FolderSyncTaskControl,
) -> Result<(), String> {
    let state = app.state::<AppState>();
    let profile = profile_for_id(&state, &rule.profile_id)?;
    let client = to_s3_client(&profile)?;

    // Taken before the records are loaded: if they are forgotten from here
    // on, this pass writes none.
    let record_epoch = folder_sync_record_epoch(&rule.id);
    let known_records = load_folder_sync_file_records(&rule.id);
    let plan = generate_folder_sync_diff_for_rule(rule, &client, &known_records).await?;
    let held_back_note = held_back_message(&plan.held_back, &plan.unreadable);
    let diff = plan.diff;
    // The rule may have been stopped, or its records forgotten, while it was
    // planning.
    if !folder_sync_pass_may_act(&control.cancel_flag, &rule.id, record_epoch) {
        return Err(JOB_CANCELLED.to_string());
    }
    for conflict in &diff.conflicts {
        emit_folder_sync_conflict_event(app, &rule.id, conflict);
    }

    let total_actions = diff.uploads.len()
        + diff.downloads.len()
        + diff.delete_local.len()
        + diff.delete_remote.len();
    let files_watching = if rule.direction == SyncDirection::RemoteToLocal {
        0
    } else {
        1
    };

    if total_actions == 0 {
        return record_folder_sync_pass(app, &rule.id, &[], 0, held_back_note.as_deref());
    }

    let bytes_total: i64 = diff
        .uploads
        .iter()
        .map(|entry| entry.local_size.unwrap_or(0))
        .sum::<i64>()
        + diff
            .downloads
            .iter()
            .map(|entry| entry.remote_size.unwrap_or(0))
            .sum::<i64>();

    let local_root = expand_user_path(&rule.local_path);
    let mut completed: i64 = 0;
    let total = total_actions as i64;
    let mut bytes_transferred: i64 = 0;
    let mut errors: Vec<String> = Vec::new();
    let bucket_prefix = normalize_prefix(&rule.bucket_prefix);

    let emit_progress = |current_file: Option<String>,
                         completed: i64,
                         bytes_transferred: i64|
     -> Result<(), String> {
        set_and_emit_folder_sync_status(
            app,
            &rule.id,
            FolderSyncStatus::Syncing,
            files_watching,
            Some(now_iso()),
            current_file,
            Some(FolderSyncProgress {
                completed,
                total,
                bytes_transferred: bytes_transferred.max(0),
                bytes_total: bytes_total.max(0),
            }),
        )
    };

    emit_progress(None, completed, bytes_transferred)?;

    for entry in &diff.uploads {
        if control.cancel_flag.load(Ordering::SeqCst) {
            return Err(JOB_CANCELLED.to_string());
        }
        if control.pause_flag.load(Ordering::SeqCst) {
            return Ok(());
        }

        let Some(relative_path) = sanitize_relative_path(&entry.relative_path) else {
            errors.push(format!(
                "Upload {}: invalid relative path",
                entry.relative_path
            ));
            completed += 1;
            continue;
        };

        let local_path = local_root.join(&relative_path);
        let remote_key = format!("{}{}", bucket_prefix, entry.relative_path);
        let current_file = entry.relative_path.clone();
        let base_completed = completed;
        let base_transferred = bytes_transferred;

        emit_progress(Some(current_file.clone()), completed, bytes_transferred)?;

        let upload_result = s3_upload_file(
            &client,
            &rule.bucket,
            &remote_key,
            &local_path,
            &control.cancel_flag,
            |transferred, _total| {
                let _ = emit_progress(
                    Some(current_file.clone()),
                    base_completed,
                    base_transferred + transferred,
                );
            },
        )
        .await;

        match upload_result {
            Ok(transferred) => {
                let remote_meta = client
                    .head_object()
                    .bucket(rule.bucket.clone())
                    .key(remote_key.clone())
                    .send()
                    .await
                    .map_err(|err| err.to_string())?;
                let record = FolderSyncFileRecord {
                    relative_path: entry.relative_path.clone(),
                    // Just-transferred file; epoch on stat failure is a harmless
                    // "treat as changed" fallback, not a silent error.
                    local_mtime: file_mtime_millis(&local_path).unwrap_or(0),
                    local_size: fs::metadata(&local_path)
                        .map(|meta| meta.len() as i64)
                        .unwrap_or(0)
                        .max(0),
                    remote_etag: remote_meta
                        .e_tag()
                        .unwrap_or_default()
                        .trim_matches('"')
                        .to_string(),
                    remote_last_modified: remote_meta
                        .last_modified()
                        .map(s3_datetime_to_iso)
                        .unwrap_or_else(now_iso),
                    remote_size: remote_meta.content_length().unwrap_or(0).max(0),
                    synced_at: now_iso(),
                };
                write_folder_sync_record_if_current(&rule.id, record_epoch, || {
                    update_folder_sync_file_record(&rule.id, record)
                })?;
                bytes_transferred += transferred.max(0);
            }
            Err(err) => {
                errors.push(format!("Upload {}: {}", entry.relative_path, err));
            }
        }

        completed += 1;
        emit_progress(
            Some(entry.relative_path.clone()),
            completed,
            bytes_transferred,
        )?;
    }

    for entry in &diff.downloads {
        if control.cancel_flag.load(Ordering::SeqCst) {
            return Err(JOB_CANCELLED.to_string());
        }
        if control.pause_flag.load(Ordering::SeqCst) {
            return Ok(());
        }

        let Some(relative_path) = sanitize_relative_path(&entry.relative_path) else {
            errors.push(format!(
                "Download {}: invalid relative path",
                entry.relative_path
            ));
            completed += 1;
            continue;
        };

        let local_path = local_root.join(&relative_path);
        let tmp_path = PathBuf::from(format!("{}.object0-tmp", local_path.display()));
        let remote_key = format!("{}{}", bucket_prefix, entry.relative_path);
        let current_file = entry.relative_path.clone();
        let base_completed = completed;
        let base_transferred = bytes_transferred;

        emit_progress(Some(current_file.clone()), completed, bytes_transferred)?;

        let download_result = s3_download_file(
            &client,
            &rule.bucket,
            &remote_key,
            &tmp_path,
            &control.cancel_flag,
            |transferred, _total| {
                let _ = emit_progress(
                    Some(current_file.clone()),
                    base_completed,
                    base_transferred + transferred,
                );
            },
        )
        .await;

        match download_result {
            Ok(transferred) => {
                if let Some(parent) = local_path.parent() {
                    fs::create_dir_all(parent)
                        .map_err(|err| format!("Failed to create {}: {err}", parent.display()))?;
                }
                fs::rename(&tmp_path, &local_path).map_err(|err| {
                    format!(
                        "Failed to move {} -> {}: {err}",
                        tmp_path.display(),
                        local_path.display()
                    )
                })?;

                let record = FolderSyncFileRecord {
                    relative_path: entry.relative_path.clone(),
                    // Just-transferred file; epoch on stat failure is a harmless
                    // "treat as changed" fallback, not a silent error.
                    local_mtime: file_mtime_millis(&local_path).unwrap_or(0),
                    local_size: fs::metadata(&local_path)
                        .map(|meta| meta.len() as i64)
                        .unwrap_or(0)
                        .max(0),
                    remote_etag: entry.remote_etag.clone().unwrap_or_default(),
                    remote_last_modified: entry
                        .remote_last_modified
                        .clone()
                        .unwrap_or_else(now_iso),
                    remote_size: entry.remote_size.unwrap_or(transferred.max(0)),
                    synced_at: now_iso(),
                };
                write_folder_sync_record_if_current(&rule.id, record_epoch, || {
                    update_folder_sync_file_record(&rule.id, record)
                })?;
                bytes_transferred += transferred.max(0);
            }
            Err(err) => {
                let _ = fs::remove_file(&tmp_path);
                errors.push(format!("Download {}: {}", entry.relative_path, err));
            }
        }

        completed += 1;
        emit_progress(
            Some(entry.relative_path.clone()),
            completed,
            bytes_transferred,
        )?;
    }

    for entry in &diff.delete_local {
        if !folder_sync_pass_may_act(&control.cancel_flag, &rule.id, record_epoch) {
            return Err(JOB_CANCELLED.to_string());
        }
        if control.pause_flag.load(Ordering::SeqCst) {
            return Ok(());
        }

        let Some(relative_path) = sanitize_relative_path(&entry.relative_path) else {
            errors.push(format!(
                "Delete local {}: invalid relative path",
                entry.relative_path
            ));
            completed += 1;
            continue;
        };

        let local_path = local_root.join(relative_path);
        let _ = fs::remove_file(&local_path);
        let _ = write_folder_sync_record_if_current(&rule.id, record_epoch, || {
            remove_folder_sync_file_record(&rule.id, &entry.relative_path)
        });

        completed += 1;
        emit_progress(
            Some(entry.relative_path.clone()),
            completed,
            bytes_transferred,
        )?;
    }

    if !diff.delete_remote.is_empty() {
        if !folder_sync_pass_may_act(&control.cancel_flag, &rule.id, record_epoch) {
            return Err(JOB_CANCELLED.to_string());
        }
        if control.pause_flag.load(Ordering::SeqCst) {
            return Ok(());
        }

        let delete_keys: Vec<String> = diff
            .delete_remote
            .iter()
            .map(|entry| format!("{}{}", bucket_prefix, entry.relative_path))
            .collect();

        if let Err(err) = s3_delete_keys(&client, &rule.bucket, &delete_keys).await {
            errors.push(format!("Delete remote: {err}"));
        }

        for entry in &diff.delete_remote {
            let _ = write_folder_sync_record_if_current(&rule.id, record_epoch, || {
                remove_folder_sync_file_record(&rule.id, &entry.relative_path)
            });
            completed += 1;
            emit_progress(
                Some(entry.relative_path.clone()),
                completed,
                bytes_transferred,
            )?;
        }
    }

    record_folder_sync_pass(
        app,
        &rule.id,
        &errors,
        total_actions,
        held_back_note.as_deref(),
    )
}

/// How a finished pass is recorded on its rule and shown on its error line.
pub(crate) struct FolderSyncPassResult {
    pub(crate) status: &'static str,
    pub(crate) persisted_error: Option<String>,
    pub(crate) event: Option<String>,
}

/// A pass with failures is "partial" or "error" as before. A pass that held
/// back remote deletes is "partial" too, so the note survives a reload
/// instead of being cleared by "success".
pub(crate) fn folder_sync_pass_result(
    errors: &[String],
    total_actions: usize,
    held_back_note: Option<&str>,
) -> FolderSyncPassResult {
    if errors.is_empty() {
        return match held_back_note {
            None => FolderSyncPassResult {
                status: "success",
                persisted_error: None,
                event: None,
            },
            Some(note) => FolderSyncPassResult {
                status: "partial",
                persisted_error: Some(note.to_string()),
                event: Some(note.to_string()),
            },
        };
    }
    let status = if errors.len() < total_actions {
        "partial"
    } else {
        "error"
    };
    let mut event = errors.join("; ");
    if let Some(note) = held_back_note {
        event.push_str("; ");
        event.push_str(note);
    }
    FolderSyncPassResult {
        status,
        persisted_error: errors.first().cloned(),
        event: Some(event),
    }
}

fn record_folder_sync_pass(
    app: &AppHandle,
    rule_id: &str,
    errors: &[String],
    total_actions: usize,
    held_back_note: Option<&str>,
) -> Result<(), String> {
    let result = folder_sync_pass_result(errors, total_actions, held_back_note);
    update_folder_sync_rule_result(
        rule_id,
        Some(result.status),
        result.persisted_error.as_deref(),
    )?;
    if let Some(event) = result.event {
        emit_folder_sync_error_event(app, rule_id, &event);
    }
    Ok(())
}

pub(crate) fn stop_folder_sync_rule(app: &AppHandle, rule_id: &str) {
    let control = {
        let state = app.state::<AppState>();
        let value = if let Ok(mut runtime) = lock_state(&state.folder_sync) {
            runtime.tasks.remove(rule_id)
        } else {
            None
        };
        value
    };

    if let Some(control) = control {
        if let Ok(mut watcher) = control.watcher.lock() {
            *watcher = None;
        }
        control.cancel_flag.store(true, Ordering::SeqCst);
        wake_folder_sync_control(&control);
    }
}

/// Watches a rule's local folder and wakes its sync loop on any change.
fn arm_folder_sync_watcher(
    app: &AppHandle,
    rule_id: &str,
    local_watch_path: &Path,
    control: &FolderSyncTaskControl,
) {
    let app_for_watch = app.clone();
    let rule_id_for_watch = rule_id.to_string();
    let cancel_flag = control.cancel_flag.clone();
    let pause_flag = control.pause_flag.clone();
    let wake_tx = control.wake_tx.clone();
    match recommended_watcher(move |event_result: Result<notify::Event, notify::Error>| {
        match event_result {
            Ok(_event) => {
                if cancel_flag.load(Ordering::SeqCst) {
                    return;
                }
                mark_folder_sync_last_change(&app_for_watch, &rule_id_for_watch, 1);
                if !pause_flag.load(Ordering::SeqCst) {
                    wake_folder_sync_slot(&wake_tx);
                }
            }
            Err(err) => {
                emit_folder_sync_error_event(
                    &app_for_watch,
                    &rule_id_for_watch,
                    &format!("Folder watcher error: {err}"),
                );
            }
        }
    }) {
        Ok(mut watcher) => {
            if let Err(err) = watcher.watch(local_watch_path, RecursiveMode::Recursive) {
                emit_folder_sync_error_event(
                    app,
                    rule_id,
                    &format!(
                        "Failed to watch folder {}: {err}",
                        local_watch_path.display()
                    ),
                );
            } else if let Ok(mut watcher_slot) = control.watcher.lock() {
                *watcher_slot = Some(watcher);
            } else {
                emit_folder_sync_error_event(
                    app,
                    rule_id,
                    "Failed to store folder watcher handle",
                );
            }
        }
        Err(err) => {
            emit_folder_sync_error_event(
                app,
                rule_id,
                &format!("Failed to start folder watcher: {err}"),
            );
        }
    }
}

/// Keeps a rule's watcher in step with its folder: drops it while the folder
/// is missing (a watch on a vanished folder never fires again) and arms a new
/// one once the folder is back.
fn refresh_folder_sync_watcher(
    app: &AppHandle,
    rule: &FolderSyncRuleRecord,
    control: &FolderSyncTaskControl,
) {
    if rule.direction == SyncDirection::RemoteToLocal {
        return;
    }
    let root = expand_user_path(&rule.local_path);
    let armed = match control.watcher.lock() {
        Ok(slot) => slot.is_some(),
        Err(_) => return,
    };
    match (local_root_problem(&root), armed) {
        (Some(_), true) => {
            if let Ok(mut slot) = control.watcher.lock() {
                *slot = None;
            }
        }
        (None, false) => arm_folder_sync_watcher(app, &rule.id, &root, control),
        _ => {}
    }
}

pub(crate) fn start_folder_sync_rule(app: &AppHandle, rule_id: &str) -> Result<(), String> {
    let rule = get_folder_sync_rule(rule_id)?;
    if !rule.enabled {
        return Ok(());
    }

    stop_folder_sync_rule(app, rule_id);

    let control = FolderSyncTaskControl {
        cancel_flag: Arc::new(AtomicBool::new(false)),
        pause_flag: Arc::new(AtomicBool::new(false)),
        wake_tx: Arc::new(Mutex::new(None)),
        watcher: Arc::new(Mutex::new(None)),
    };

    {
        let state = app.state::<AppState>();
        let mut runtime = lock_state(&state.folder_sync)?;
        runtime.tasks.insert(rule.id.clone(), control.clone());
    }

    let _ = set_and_emit_folder_sync_status(
        app,
        &rule.id,
        FolderSyncStatus::Idle,
        if rule.direction == SyncDirection::RemoteToLocal {
            0
        } else {
            1
        },
        None,
        None,
        None,
    );

    if rule.direction != SyncDirection::RemoteToLocal {
        let local_watch_path = expand_user_path(&rule.local_path);
        let has_known_records =
            rule_has_guarded_records(&rule, &load_folder_sync_file_records(&rule.id));
        let mut reported = false;
        if should_create_local_root(rule.direction, &local_watch_path, has_known_records) {
            if let Err(err) = fs::create_dir_all(&local_watch_path) {
                emit_folder_sync_error_event(
                    app,
                    &rule.id,
                    &format!(
                        "Failed to initialize watched folder {}: {err}",
                        local_watch_path.display()
                    ),
                );
                reported = true;
            }
        }
        match local_root_problem(&local_watch_path) {
            // The sync loop arms the watcher once the folder is back.
            Some(problem) if !reported => emit_folder_sync_error_event(app, &rule.id, &problem),
            Some(_) => {}
            None => arm_folder_sync_watcher(app, &rule.id, &local_watch_path, &control),
        }
    }

    let app_handle = app.clone();
    let rule_id = rule.id.clone();
    tauri::async_runtime::spawn(async move {
        loop {
            if control.cancel_flag.load(Ordering::SeqCst) {
                break;
            }

            let rule = match get_folder_sync_rule(&rule_id) {
                Ok(rule) => rule,
                Err(err) => {
                    emit_folder_sync_error_event(&app_handle, &rule_id, &err);
                    break;
                }
            };
            if !rule.enabled {
                break;
            }

            let files_watching = if rule.direction == SyncDirection::RemoteToLocal {
                0
            } else {
                1
            };
            if control.pause_flag.load(Ordering::SeqCst) {
                let _ = set_and_emit_folder_sync_status(
                    &app_handle,
                    &rule_id,
                    FolderSyncStatus::Paused,
                    files_watching,
                    Some(now_iso()),
                    None,
                    None,
                );
                wait_for_folder_sync_wake(&control, rule.poll_interval_ms).await;
                continue;
            }

            refresh_folder_sync_watcher(&app_handle, &rule, &control);
            match run_folder_sync_once(&app_handle, &rule, &control).await {
                Ok(()) => {
                    let status = if control.pause_flag.load(Ordering::SeqCst) {
                        FolderSyncStatus::Paused
                    } else {
                        FolderSyncStatus::Watching
                    };
                    let _ = set_and_emit_folder_sync_status(
                        &app_handle,
                        &rule_id,
                        status,
                        files_watching,
                        Some(now_iso()),
                        None,
                        None,
                    );
                }
                Err(err) if err == JOB_CANCELLED => break,
                Err(err) => {
                    let _ =
                        update_folder_sync_rule_result(&rule_id, Some("error"), Some(err.as_str()));
                    let _ = set_and_emit_folder_sync_status(
                        &app_handle,
                        &rule_id,
                        FolderSyncStatus::Error,
                        files_watching,
                        Some(now_iso()),
                        None,
                        None,
                    );
                    emit_folder_sync_error_event(&app_handle, &rule_id, &err);
                }
            }

            wait_for_folder_sync_wake(&control, rule.poll_interval_ms).await;
        }

        if let Ok(mut watcher) = control.watcher.lock() {
            *watcher = None;
        }

        let state = app_handle.state::<AppState>();
        let finish_up = match lock_state(&state.folder_sync) {
            Ok(mut runtime) => {
                remove_folder_sync_task_if_current(&mut runtime.tasks, &rule_id, &control)
            }
            Err(_) => true,
        };
        if !finish_up {
            return;
        }

        if get_folder_sync_rule(&rule_id).is_ok() {
            let _ = set_and_emit_folder_sync_status(
                &app_handle,
                &rule_id,
                FolderSyncStatus::Idle,
                0,
                Some(now_iso()),
                None,
                None,
            );
        } else {
            let state = app_handle.state::<AppState>();
            let _removed = if let Ok(mut runtime) = lock_state(&state.folder_sync) {
                runtime.statuses.remove(&rule_id);
                true
            } else {
                false
            };
        }
    });

    Ok(())
}

pub(crate) fn start_all_folder_sync_rules(app: &AppHandle) -> Result<(), String> {
    for rule in load_folder_sync_rules_records() {
        if rule.enabled {
            if let Err(err) = start_folder_sync_rule(app, &rule.id) {
                emit_folder_sync_error_event(app, &rule.id, &err);
            }
        }
    }
    Ok(())
}

pub(crate) fn stop_all_folder_sync_rules(app: &AppHandle) {
    let task_ids = {
        let state = app.state::<AppState>();
        let value = if let Ok(runtime) = lock_state(&state.folder_sync) {
            runtime.tasks.keys().cloned().collect::<Vec<_>>()
        } else {
            Vec::new()
        };
        value
    };

    for rule_id in task_ids {
        stop_folder_sync_rule(app, &rule_id);
        let _ = set_and_emit_folder_sync_status(app, &rule_id, FolderSyncStatus::Idle, 0, Some(now_iso()), None, None);
    }
}

pub(crate) fn pause_all_folder_sync_rules(app: &AppHandle) {
    let controls = {
        let state = app.state::<AppState>();
        let value = if let Ok(runtime) = lock_state(&state.folder_sync) {
            runtime.tasks.values().cloned().collect::<Vec<_>>()
        } else {
            Vec::new()
        };
        value
    };

    for control in controls {
        control.pause_flag.store(true, Ordering::SeqCst);
        wake_folder_sync_control(&control);
    }
}

pub(crate) fn resume_all_folder_sync_rules(app: &AppHandle) {
    let controls = {
        let state = app.state::<AppState>();
        let value = if let Ok(runtime) = lock_state(&state.folder_sync) {
            runtime.tasks.values().cloned().collect::<Vec<_>>()
        } else {
            Vec::new()
        };
        value
    };

    for control in controls {
        control.pause_flag.store(false, Ordering::SeqCst);
        wake_folder_sync_control(&control);
    }
}

pub(crate) fn trigger_folder_sync_now(app: &AppHandle, rule_id: &str) -> Result<(), String> {
    let control = {
        let state = app.state::<AppState>();
        let value = if let Ok(runtime) = lock_state(&state.folder_sync) {
            runtime.tasks.get(rule_id).cloned()
        } else {
            None
        };
        value
    };

    if let Some(control) = control {
        wake_folder_sync_control(&control);
        return Ok(());
    }

    start_folder_sync_rule(app, rule_id)
}

pub(crate) fn folder_sync_has_active_tasks(app: &AppHandle) -> bool {
    let state = app.state::<AppState>();
    let value = if let Ok(runtime) = lock_state(&state.folder_sync) {
        !runtime.tasks.is_empty()
    } else {
        false
    };
    value
}

pub(crate) fn folder_sync_status_counts(app: &AppHandle) -> (usize, usize, usize, usize) {
    let statuses = folder_sync_statuses_snapshot(app);
    let syncing = statuses.iter().filter(|s| s.status == FolderSyncStatus::Syncing).count();
    let watching = statuses.iter().filter(|s| s.status == FolderSyncStatus::Watching).count();
    let paused = statuses.iter().filter(|s| s.status == FolderSyncStatus::Paused).count();
    let errors = statuses.iter().filter(|s| s.status == FolderSyncStatus::Error).count();
    (syncing, watching, paused, errors)
}

pub(crate) fn resolve_folder_sync_conflict(
    local: &LocalFileInfo,
    remote: &RemoteFileInfo,
    conflict_resolution: ConflictResolution,
) -> (String, String) {
    match conflict_resolution {
        ConflictResolution::LocalWins => (
            "upload".to_string(),
            "Conflict resolved: local wins".to_string(),
        ),
        ConflictResolution::RemoteWins => (
            "download".to_string(),
            "Conflict resolved: remote wins".to_string(),
        ),
        ConflictResolution::NewerWins => match parse_iso_millis(&remote.last_modified) {
            Some(remote_ms) if local.mtime_ms >= remote_ms => (
                "upload".to_string(),
                "Conflict resolved: local is newer".to_string(),
            ),
            Some(_) => (
                "download".to_string(),
                "Conflict resolved: remote is newer".to_string(),
            ),
            // Remote timestamp unparseable: don't guess a winner, surface a conflict.
            None => (
                "conflict".to_string(),
                "Both sides changed (remote timestamp unparseable)".to_string(),
            ),
        },
        _ => ("conflict".to_string(), "Both sides changed".to_string()),
    }
}

pub(crate) fn resolve_folder_sync_action(
    local: Option<&LocalFileInfo>,
    remote: Option<&RemoteFileInfo>,
    known: Option<&FolderSyncFileRecord>,
    direction: SyncDirection,
    conflict_resolution: ConflictResolution,
) -> Option<(String, String)> {
    match (local, remote) {
        (Some(local), Some(remote)) => {
            if let Some(known) = known {
                let local_changed =
                    local.size != known.local_size || local.mtime_ms != known.local_mtime;
                let remote_changed =
                    remote.etag != known.remote_etag || remote.size != known.remote_size;

                if !local_changed && !remote_changed {
                    return None;
                }

                if local_changed && !remote_changed {
                    if direction == SyncDirection::RemoteToLocal {
                        return None;
                    }
                    return Some(("upload".to_string(), "Local file changed".to_string()));
                }

                if !local_changed && remote_changed {
                    if direction == SyncDirection::LocalToRemote {
                        return None;
                    }
                    return Some(("download".to_string(), "Remote file changed".to_string()));
                }

                Some(resolve_folder_sync_conflict(
                    local,
                    remote,
                    conflict_resolution,
                ))
            } else if local.size == remote.size {
                None
            } else {
                Some(resolve_folder_sync_conflict(
                    local,
                    remote,
                    conflict_resolution,
                ))
            }
        }
        (Some(_local), None) => {
            if known.is_some() {
                if direction == SyncDirection::LocalToRemote {
                    Some((
                        "upload".to_string(),
                        "Re-upload (remote deleted)".to_string(),
                    ))
                } else {
                    Some(("delete-local".to_string(), "Remote deleted".to_string()))
                }
            } else if direction == SyncDirection::RemoteToLocal {
                None
            } else {
                Some(("upload".to_string(), "New local file".to_string()))
            }
        }
        (None, Some(_remote)) => {
            if known.is_some() {
                if direction == SyncDirection::RemoteToLocal {
                    Some((
                        "download".to_string(),
                        "Re-download (local deleted)".to_string(),
                    ))
                } else {
                    Some(("delete-remote".to_string(), "Local deleted".to_string()))
                }
            } else if direction == SyncDirection::LocalToRemote {
                None
            } else {
                Some(("download".to_string(), "New remote file".to_string()))
            }
        }
        (None, None) => None,
    }
}

/// Why a rule's local folder can't be read as it stands, or `None` when it
/// can. A missing folder (an unmounted drive, a renamed or moved folder), a
/// file in its place, or an unreadable folder would all scan as empty.
pub(crate) fn local_root_problem(root: &Path) -> Option<String> {
    let path = root.display();
    match fs::metadata(root) {
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Some(format!(
            "Local folder is missing: {path}. Sync resumes when it's back."
        )),
        Err(err) => Some(format!(
            "Local folder can't be read: {path} ({err}). Sync resumes when it can be read."
        )),
        Ok(meta) if !meta.is_dir() => Some(format!(
            "Local folder is not a folder: {path}. Sync resumes when it's a folder again."
        )),
        Ok(_) => match fs::read_dir(root) {
            Ok(_) => None,
            Err(err) => Some(format!(
                "Local folder can't be read: {path} ({err}). Sync resumes when it can be read."
            )),
        },
    }
}

/// Scans a rule's local folder for planning. A folder that scans as empty
/// because it is missing, not a folder, unreadable or an empty mountpoint
/// would turn every known file into "Local deleted" and delete the bucket's
/// copies, so a rule that can delete remote files and has known records
/// refuses instead while none of those files is there, until they are back.
/// Replacing every synced file on purpose therefore needs the rule removed
/// and added again. A new
/// rule (no records) and a RemoteToLocal rule, which never deletes remote
/// files, scan as before.
pub(crate) fn scan_local_root_for_rule(
    rule: &FolderSyncRuleRecord,
    known_records: &[FolderSyncFileRecord],
) -> Result<LocalScan, String> {
    let local_root = expand_user_path(&rule.local_path);
    let guarded = rule_has_guarded_records(rule, known_records);
    if guarded {
        if let Some(problem) = local_root_problem(&local_root) {
            return Err(problem);
        }
    }
    let scan = scan_local_directory_reporting_gaps(&local_root, &rule.exclude_patterns);
    let finds_a_known_file = || {
        let present: HashSet<&str> = scan
            .files
            .iter()
            .map(|file| file.relative_path.as_str())
            .collect();
        known_records.iter().any(|known| {
            present.contains(known.relative_path.as_str())
                && !is_excluded_path(&known.relative_path, &rule.exclude_patterns)
        })
    };
    // None of the synced files are here: an empty folder, an empty mountpoint,
    // or one with only stray files in it. Planning would delete them all.
    if guarded && !finds_a_known_file() {
        let unopened = scan.unreadable.iter().filter(|gap| !gap.is_empty()).count();
        return Err(match (scan.unreadable.is_empty(), unopened) {
            (true, _) if scan.files.is_empty() => format!(
                "Local folder is empty: {}. Sync resumes when files are back.",
                local_root.display()
            ),
            (true, _) => format!(
                "None of the files this rule has synced are in {}. \
                 Sync resumes when they're back.",
                local_root.display()
            ),
            (false, 0) => format!(
                "Local folder can't be read: {}. Sync resumes when it can be read.",
                local_root.display()
            ),
            (false, count) => format!(
                "Local folder can't be read: {} ({count} {} in it couldn't be opened). \
                 Sync resumes when it can be read.",
                local_root.display(),
                if count == 1 { "folder" } else { "folders" }
            ),
        });
    }
    Ok(scan)
}

/// Whether a rule could delete remote copies of files it has synced: it
/// syncs local changes, and some of its records aren't excluded. Only such a
/// rule is guarded against a missing or empty folder, and only for such a
/// rule does starting it leave a missing folder alone.
pub(crate) fn rule_has_guarded_records(
    rule: &FolderSyncRuleRecord,
    known_records: &[FolderSyncFileRecord],
) -> bool {
    rule.direction != SyncDirection::RemoteToLocal
        && known_records
            .iter()
            .any(|known| !is_excluded_path(&known.relative_path, &rule.exclude_patterns))
}

/// Whether `path` is `gap` or lies under it; "" is the whole folder.
fn path_under(path: &str, gap: &str) -> bool {
    gap.is_empty()
        || path == gap
        || path
            .strip_prefix(gap)
            .is_some_and(|rest| rest.starts_with('/'))
}

/// Whether `path` lies in a part of the local folder the scan couldn't read.
fn under_unreadable(path: &str, unreadable: &[String]) -> bool {
    unreadable.iter().any(|gap| path_under(path, gap))
}

/// What a sync pass will do, and the remote deletes it held back because
/// their local files sit where the scan couldn't read.
pub(crate) struct PlannedFolderSync {
    pub(crate) diff: FolderSyncDiffRecord,
    pub(crate) held_back: Vec<String>,
    pub(crate) unreadable: Vec<String>,
}

/// The rule's error line for held-back deletes, or `None` when there were none.
/// Names only the folders that held a delete back, and stays short: it is
/// kept as the rule's last error.
pub(crate) fn held_back_message(held_back: &[String], unreadable: &[String]) -> Option<String> {
    const LISTED: usize = 5;
    const NAME_CHARS: usize = 50;
    if held_back.is_empty() {
        return None;
    }
    let count = held_back.len();
    let files = if count == 1 { "file" } else { "files" };
    let holding: Vec<&String> = unreadable
        .iter()
        .filter(|gap| held_back.iter().any(|path| path_under(path, gap)))
        .collect();
    if holding.is_empty() || holding.iter().any(|gap| gap.is_empty()) {
        return Some(format!(
            "Kept {count} {files} in the bucket because the local folder couldn't be read."
        ));
    }
    let names: Vec<String> = holding
        .iter()
        .take(LISTED)
        .map(|gap| {
            if gap.chars().count() > NAME_CHARS {
                format!("{}…", gap.chars().take(NAME_CHARS).collect::<String>())
            } else {
                gap.to_string()
            }
        })
        .collect();
    let mut list = names.join(", ");
    if holding.len() > LISTED {
        list = format!("{list} and {} more", holding.len() - LISTED);
    }
    Some(format!(
        "Kept {count} {files} in the bucket because these local folders couldn't be read: {list}."
    ))
}

/// Whether starting a rule creates its missing local folder: only for a new
/// rule that syncs local files. A rule with known records whose folder is
/// gone must not get an empty one in its place.
pub(crate) fn should_create_local_root(
    direction: SyncDirection,
    root: &Path,
    has_known_records: bool,
) -> bool {
    direction != SyncDirection::RemoteToLocal
        && !has_known_records
        && matches!(
            fs::symlink_metadata(root),
            Err(err) if err.kind() == std::io::ErrorKind::NotFound
        )
}

pub(crate) async fn generate_folder_sync_diff_for_rule(
    rule: &FolderSyncRuleRecord,
    client: &S3Client,
    known_records: &[FolderSyncFileRecord],
) -> Result<PlannedFolderSync, String> {
    // Before contacting the bucket: nothing is planned against a missing folder.
    let local_scan = scan_local_root_for_rule(rule, known_records)?;

    let bucket_prefix = normalize_prefix(&rule.bucket_prefix);
    let listing = s3_list_all_objects(client, &rule.bucket, &bucket_prefix).await;
    let remote_objects = check_bucket_listing(rule, listing, known_records)?;

    Ok(plan_folder_sync_diff(
        rule,
        local_scan,
        remote_objects,
        known_records,
    ))
}

/// A bucket key's path relative to the rule's prefix, or `None` for a key
/// outside it, a folder marker, or an excluded path.
fn remote_relative_path(
    key: &str,
    bucket_prefix: &str,
    exclude_patterns: &[String],
) -> Option<String> {
    let relative = key.strip_prefix(bucket_prefix)?;
    if relative.is_empty()
        || relative.ends_with('/')
        || is_excluded_path(relative, exclude_patterns)
    {
        return None;
    }
    Some(relative.to_string())
}

/// Checks the bucket listing before planning. A failed listing refuses the
/// pass. A rule that can delete local files (Bidirectional, RemoteToLocal)
/// and has synced files also refuses while none of them is in the listing:
/// an empty or emptied bucket, a wrong prefix, or a profile now pointing at
/// another account or endpoint would otherwise turn each one into a local
/// delete. Emptying the bucket on purpose therefore needs the rule removed
/// and added again.
pub(crate) fn check_bucket_listing(
    rule: &FolderSyncRuleRecord,
    listing: Result<Vec<RemoteObject>, String>,
    known_records: &[FolderSyncFileRecord],
) -> Result<Vec<RemoteObject>, String> {
    let bucket_prefix = normalize_prefix(&rule.bucket_prefix);
    let place = match bucket_prefix.trim_end_matches('/') {
        "" => rule.bucket.clone(),
        prefix => format!("{}/{prefix}", rule.bucket),
    };
    let objects = listing.map_err(|err| {
        format!("Couldn't list {place}: {err}. Sync resumes when it can be listed.")
    })?;

    let relevant: Vec<&str> = known_records
        .iter()
        .map(|known| known.relative_path.as_str())
        .filter(|path| !is_excluded_path(path, &rule.exclude_patterns))
        .collect();
    if rule.direction == SyncDirection::LocalToRemote || relevant.is_empty() {
        return Ok(objects);
    }
    let listed: HashSet<String> = objects
        .iter()
        .filter_map(|object| {
            remote_relative_path(&object.key, &bucket_prefix, &rule.exclude_patterns)
        })
        .collect();
    if !relevant.iter().any(|path| listed.contains(*path)) {
        return Err(format!(
            "None of the files this rule has synced are in {place}. Sync resumes when they're back."
        ));
    }
    Ok(objects)
}

/// The actions that bring a rule's local files, remote objects and known
/// records back in sync. A remote delete for a file in a part of the local
/// folder the scan couldn't read is held back instead: the file is unknown,
/// not deleted.
pub(crate) fn plan_folder_sync_diff(
    rule: &FolderSyncRuleRecord,
    local_scan: LocalScan,
    remote_objects: Vec<RemoteObject>,
    known_records: &[FolderSyncFileRecord],
) -> PlannedFolderSync {
    let bucket_prefix = normalize_prefix(&rule.bucket_prefix);
    let LocalScan {
        files: local_files,
        unreadable,
    } = local_scan;
    let mut held_back = Vec::new();

    let mut local_map: HashMap<String, LocalFileInfo> = HashMap::new();
    for local in local_files {
        local_map.insert(local.relative_path.clone(), local);
    }

    let mut remote_map: HashMap<String, RemoteFileInfo> = HashMap::new();
    for RemoteObject {
        key,
        size,
        etag,
        last_modified,
    } in remote_objects
    {
        let Some(relative) = remote_relative_path(&key, &bucket_prefix, &rule.exclude_patterns)
        else {
            continue;
        };

        remote_map.insert(
            relative,
            RemoteFileInfo {
                size: size.max(0),
                etag,
                last_modified,
            },
        );
    }

    let mut known_map: HashMap<String, FolderSyncFileRecord> = HashMap::new();
    for known in known_records {
        known_map.insert(known.relative_path.clone(), known.clone());
    }

    let mut all_paths: HashSet<String> = HashSet::new();
    all_paths.extend(local_map.keys().cloned());
    all_paths.extend(remote_map.keys().cloned());
    all_paths.extend(known_map.keys().cloned());

    let mut paths: Vec<String> = all_paths.into_iter().collect();
    paths.sort();

    let mut diff = FolderSyncDiffRecord {
        uploads: Vec::new(),
        downloads: Vec::new(),
        delete_local: Vec::new(),
        delete_remote: Vec::new(),
        conflicts: Vec::new(),
        unchanged: 0,
    };

    for path in paths {
        if is_excluded_path(&path, &rule.exclude_patterns) {
            continue;
        }

        let local = local_map.get(&path);
        let remote = remote_map.get(&path);
        let known = known_map.get(&path);

        let Some((action, reason)) = resolve_folder_sync_action(
            local,
            remote,
            known,
            rule.direction,
            rule.conflict_resolution,
        ) else {
            diff.unchanged += 1;
            continue;
        };
        if action == "delete-remote" && under_unreadable(&path, &unreadable) {
            held_back.push(path);
            continue;
        }

        let entry = FolderSyncDiffEntryRecord {
            relative_path: path.clone(),
            action: action.clone(),
            reason,
            local_size: local.map(|v| v.size),
            local_mtime: local.map(|v| v.mtime_ms),
            remote_size: remote.map(|v| v.size),
            remote_last_modified: remote.map(|v| v.last_modified.clone()),
            remote_etag: remote.map(|v| v.etag.clone()),
        };

        match action.as_str() {
            "upload" => diff.uploads.push(entry),
            "download" => diff.downloads.push(entry),
            "delete-local" => diff.delete_local.push(entry),
            "delete-remote" => diff.delete_remote.push(entry),
            _ => diff.conflicts.push(entry),
        }
    }

    PlannedFolderSync {
        diff,
        held_back,
        unreadable,
    }
}

pub(crate) fn emit_folder_sync_status_event(app: &AppHandle, status: &FolderSyncStateRecord) {
    // FolderSyncStateRecord is camelCase Serialize; emit it directly as the event payload.
    let _ = app.emit("folder-sync:status", status);
}

pub(crate) fn emit_folder_sync_error_event(app: &AppHandle, rule_id: &str, error: &str) {
    let payload = FolderSyncErrorEventPayload {
        rule_id: rule_id.to_string(),
        error: error.to_string(),
    };
    let _ = app.emit("folder-sync:error", payload);
}

pub(crate) fn emit_folder_sync_conflict_event(
    app: &AppHandle,
    rule_id: &str,
    conflict: &FolderSyncDiffEntryRecord,
) {
    let payload = FolderSyncConflictEventPayload {
        rule_id: rule_id.to_string(),
        relative_path: conflict.relative_path.clone(),
        local_size: conflict.local_size.unwrap_or(0),
        local_mtime: conflict.local_mtime.unwrap_or(0),
        remote_size: conflict.remote_size.unwrap_or(0),
        remote_last_modified: conflict
            .remote_last_modified
            .clone()
            .unwrap_or_else(now_iso),
    };
    let _ = app.emit("folder-sync:conflict", payload);
}

pub(crate) fn set_and_emit_folder_sync_status(
    app: &AppHandle,
    rule_id: &str,
    status: FolderSyncStatus,
    files_watching: i64,
    last_change: Option<String>,
    current_file: Option<String>,
    progress: Option<FolderSyncProgress>,
) -> Result<(), String> {
    let record = FolderSyncStateRecord {
        rule_id: rule_id.to_string(),
        status,
        files_watching: files_watching.max(0),
        last_change,
        current_file,
        progress,
    };

    let status_changed = {
        let state = app.state::<AppState>();
        let mut runtime = lock_state(&state.folder_sync)?;
        let prev = runtime.statuses.get(rule_id).map(|r| r.status);
        runtime.statuses.insert(rule_id.to_string(), record.clone());
        prev != Some(status)
    };

    emit_folder_sync_status_event(app, &record);

    // Worker threads can transition a rule (e.g. → "paused") without going through an
    // RPC handler, which is where the tray menu is normally rebuilt. Refresh the tray
    // on a status transition so its context menu doesn't go stale. Guarded on a real
    // status change to avoid rebuilding the menu on every progress tick.
    if status_changed {
        refresh_tray_menu(app);
    }

    Ok(())
}

pub(crate) fn folder_sync_statuses_snapshot(app: &AppHandle) -> Vec<FolderSyncStateRecord> {
    let state = app.state::<AppState>();
    let Ok(runtime) = lock_state(&state.folder_sync) else {
        return Vec::new();
    };

    let mut statuses: Vec<FolderSyncStateRecord> = runtime.statuses.values().cloned().collect();
    statuses.sort_by(|a, b| a.rule_id.cmp(&b.rule_id));
    statuses
}

#[cfg(test)]
mod tests {
    use super::*;

    struct TempRoot(PathBuf);

    impl TempRoot {
        fn new(name: &str) -> Self {
            let path = std::env::temp_dir().join(format!(
                "object0-sync-root-{name}-{}",
                std::process::id()
            ));
            let _ = fs::remove_dir_all(&path);
            fs::create_dir_all(&path).unwrap();
            TempRoot(path)
        }
    }

    impl Drop for TempRoot {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn rule(local_path: &Path, direction: SyncDirection) -> FolderSyncRuleRecord {
        FolderSyncRuleRecord {
            id: "rule".into(),
            profile_id: "profile".into(),
            bucket: "bucket".into(),
            bucket_prefix: String::new(),
            local_path: local_path.to_string_lossy().into_owned(),
            direction,
            enabled: true,
            conflict_resolution: ConflictResolution::NewerWins,
            poll_interval_ms: 1000,
            exclude_patterns: Vec::new(),
            last_sync_at: None,
            last_sync_status: None,
            last_sync_error: None,
            created_at: "2026-12-17T00:00:00Z".into(),
        }
    }

    fn known(path: &str, local: &LocalFileInfo) -> FolderSyncFileRecord {
        FolderSyncFileRecord {
            relative_path: path.into(),
            local_mtime: local.mtime_ms,
            local_size: local.size,
            remote_etag: format!("etag-{path}"),
            remote_last_modified: "2026-12-17T00:00:00Z".into(),
            remote_size: local.size,
            synced_at: "2026-12-17T00:00:00Z".into(),
        }
    }

    fn remote(path: &str, size: i64) -> RemoteObject {
        RemoteObject {
            key: path.into(),
            size,
            etag: format!("etag-{path}"),
            last_modified: "2026-12-17T00:00:00Z".into(),
        }
    }

    /// Records and remote objects for two files that were in sync.
    fn synced_pair() -> (Vec<FolderSyncFileRecord>, Vec<RemoteObject>) {
        let a = LocalFileInfo { relative_path: "a.txt".into(), size: 1, mtime_ms: 1 };
        let b = LocalFileInfo { relative_path: "dir/b.txt".into(), size: 2, mtime_ms: 2 };
        (
            vec![known("a.txt", &a), known("dir/b.txt", &b)],
            vec![remote("a.txt", 1), remote("dir/b.txt", 2)],
        )
    }

    const SYNCING_DIRECTIONS: [SyncDirection; 2] =
        [SyncDirection::Bidirectional, SyncDirection::LocalToRemote];

    #[test]
    fn a_missing_root_with_records_plans_nothing() {
        let parent = TempRoot::new("missing");
        let root = parent.0.join("unmounted-drive");
        let (records, _) = synced_pair();
        for direction in SYNCING_DIRECTIONS {
            let err = scan_local_root_for_rule(&rule(&root, direction), &records).unwrap_err();
            assert_eq!(
                err,
                format!(
                    "Local folder is missing: {}. Sync resumes when it's back.",
                    root.display()
                )
            );
        }
        assert!(!root.exists(), "the check must not recreate the folder");
    }

    #[test]
    fn a_root_that_is_a_file_plans_nothing() {
        let parent = TempRoot::new("file");
        let root = parent.0.join("not-a-folder");
        fs::write(&root, b"x").unwrap();
        let (records, _) = synced_pair();
        for direction in SYNCING_DIRECTIONS {
            let err = scan_local_root_for_rule(&rule(&root, direction), &records).unwrap_err();
            assert_eq!(
                err,
                format!(
                    "Local folder is not a folder: {}. Sync resumes when it's a folder again.",
                    root.display()
                )
            );
        }
    }

    #[cfg(unix)]
    #[test]
    fn an_unreadable_root_plans_nothing() {
        use std::os::unix::fs::PermissionsExt;
        let parent = TempRoot::new("unreadable");
        let root = parent.0.join("locked");
        fs::create_dir_all(&root).unwrap();
        fs::set_permissions(&root, fs::Permissions::from_mode(0o000)).unwrap();
        let readable_anyway = fs::read_dir(&root).is_ok(); // running as root
        let (records, _) = synced_pair();
        let result = scan_local_root_for_rule(&rule(&root, SyncDirection::Bidirectional), &records);
        fs::set_permissions(&root, fs::Permissions::from_mode(0o755)).unwrap();
        if readable_anyway {
            return;
        }
        let err = result.unwrap_err();
        assert!(
            err.starts_with(&format!("Local folder can't be read: {}", root.display())),
            "{err}"
        );
        assert!(err.ends_with("Sync resumes when it can be read."), "{err}");
    }

    #[test]
    fn a_root_that_is_back_syncs_normally() {
        let root = TempRoot::new("back");
        fs::create_dir_all(root.0.join("dir")).unwrap();
        fs::write(root.0.join("a.txt"), b"1").unwrap();
        fs::write(root.0.join("dir/b.txt"), b"22").unwrap();
        let local = scan_local_directory(&root.0, &[]);
        let records: Vec<FolderSyncFileRecord> = local
            .iter()
            .map(|file| known(&file.relative_path, file))
            .collect();
        let remotes = vec![remote("a.txt", 1), remote("dir/b.txt", 2)];

        for direction in SYNCING_DIRECTIONS {
            let rule = rule(&root.0, direction);
            let scan = scan_local_root_for_rule(&rule, &records).unwrap();
            let plan = plan_folder_sync_diff(&rule, scan, remotes.clone(), &records);
            assert!(plan.diff.delete_remote.is_empty());
            assert_eq!(plan.diff.unchanged, 2);
        }

        // A file deleted from a folder that is there is still a real delete.
        fs::remove_file(root.0.join("a.txt")).unwrap();
        let rule = rule(&root.0, SyncDirection::Bidirectional);
        let scan = scan_local_root_for_rule(&rule, &records).unwrap();
        let diff = plan_folder_sync_diff(&rule, scan, remotes, &records).diff;
        let deleted: Vec<&str> = diff
            .delete_remote
            .iter()
            .map(|entry| entry.relative_path.as_str())
            .collect();
        assert_eq!(deleted, ["a.txt"]);
    }

    #[test]
    fn remote_to_local_is_unaffected_by_a_missing_root() {
        let parent = TempRoot::new("r2l");
        let root = parent.0.join("missing");
        let (records, remotes) = synced_pair();
        let rule = rule(&root, SyncDirection::RemoteToLocal);
        let scan = scan_local_root_for_rule(&rule, &records).unwrap();
        assert!(scan.files.is_empty());
        let diff = plan_folder_sync_diff(&rule, scan, remotes, &records).diff;
        assert!(diff.delete_remote.is_empty());
        let downloads: Vec<&str> = diff
            .downloads
            .iter()
            .map(|entry| entry.reason.as_str())
            .collect();
        assert_eq!(downloads, ["Re-download (local deleted)"; 2]);
    }

    #[test]
    fn a_missing_root_without_records_behaves_as_before() {
        let parent = TempRoot::new("new-rule");
        let root = parent.0.join("not-yet");
        for direction in SYNCING_DIRECTIONS {
            let rule = rule(&root, direction);
            assert!(scan_local_root_for_rule(&rule, &[]).unwrap().files.is_empty());
        }
    }

    #[test]
    fn start_recreates_a_missing_root_only_for_a_new_rule() {
        let parent = TempRoot::new("start");
        let missing = parent.0.join("gone");
        for direction in SYNCING_DIRECTIONS {
            assert!(should_create_local_root(direction, &missing, false));
            assert!(!should_create_local_root(direction, &missing, true));
            assert!(!should_create_local_root(direction, &parent.0, false));
        }
        assert!(!should_create_local_root(
            SyncDirection::RemoteToLocal,
            &missing,
            false
        ));
    }

    fn file(path: &str, size: i64) -> LocalFileInfo {
        LocalFileInfo { relative_path: path.into(), size, mtime_ms: size }
    }

    fn deleted_remotely(plan: &PlannedFolderSync) -> Vec<&str> {
        plan.diff
            .delete_remote
            .iter()
            .map(|entry| entry.relative_path.as_str())
            .collect()
    }

    #[test]
    fn an_empty_root_with_records_plans_nothing() {
        let root = TempRoot::new("empty");
        let (records, _) = synced_pair();
        for direction in SYNCING_DIRECTIONS {
            let err = scan_local_root_for_rule(&rule(&root.0, direction), &records).unwrap_err();
            assert_eq!(
                err,
                format!(
                    "Local folder is empty: {}. Sync resumes when files are back.",
                    root.0.display()
                )
            );
        }
    }

    #[test]
    fn an_empty_root_is_fine_without_records_or_for_remote_to_local() {
        let root = TempRoot::new("empty-ok");
        for direction in SYNCING_DIRECTIONS {
            assert!(scan_local_root_for_rule(&rule(&root.0, direction), &[]).is_ok());
        }
        let (records, _) = synced_pair();
        assert!(
            scan_local_root_for_rule(&rule(&root.0, SyncDirection::RemoteToLocal), &records)
                .is_ok()
        );
    }

    #[test]
    fn an_empty_root_whose_records_are_all_excluded_is_fine() {
        let root = TempRoot::new("excluded");
        let (records, _) = synced_pair();
        let mut rule = rule(&root.0, SyncDirection::Bidirectional);
        rule.exclude_patterns = vec!["*.txt".into()];
        assert!(scan_local_root_for_rule(&rule, &records).is_ok());
    }

    #[cfg(unix)]
    #[test]
    fn an_unreadable_subfolder_holds_back_only_its_deletes() {
        use std::os::unix::fs::PermissionsExt;
        let root = TempRoot::new("subfolder");
        fs::write(root.0.join("a.txt"), b"1").unwrap();
        fs::create_dir_all(root.0.join("locked")).unwrap();
        fs::write(root.0.join("locked/b.txt"), b"22").unwrap();
        fs::create_dir_all(root.0.join("lost+found")).unwrap();
        let local = scan_local_directory(&root.0, &[]);
        let mut records: Vec<FolderSyncFileRecord> = local
            .iter()
            .map(|file| known(&file.relative_path, file))
            .collect();
        // c.txt was deleted locally on purpose: that delete still goes ahead.
        records.push(known("c.txt", &file("c.txt", 3)));
        let remotes = vec![
            remote("a.txt", 1),
            remote("locked/b.txt", 2),
            remote("c.txt", 3),
        ];

        for dir in ["locked", "lost+found"] {
            fs::set_permissions(root.0.join(dir), fs::Permissions::from_mode(0o000)).unwrap();
        }
        let readable_anyway = fs::read_dir(root.0.join("locked")).is_ok(); // running as root
        let rule = rule(&root.0, SyncDirection::Bidirectional);
        let scan = scan_local_root_for_rule(&rule, &records);
        for dir in ["locked", "lost+found"] {
            fs::set_permissions(root.0.join(dir), fs::Permissions::from_mode(0o755)).unwrap();
        }
        if readable_anyway {
            return;
        }

        let scan = scan.unwrap();
        let mut unreadable = scan.unreadable.clone();
        unreadable.sort();
        assert_eq!(unreadable, ["locked", "lost+found"]);
        let plan = plan_folder_sync_diff(&rule, scan, remotes, &records);
        assert_eq!(deleted_remotely(&plan), ["c.txt"]);
        assert_eq!(plan.held_back, ["locked/b.txt"]);
        assert_eq!(plan.diff.unchanged, 1);
    }

    #[test]
    fn a_path_that_vanished_mid_scan_holds_back_its_delete() {
        // WalkDir reports an entry that vanishes mid-scan as an error at its
        // path; the scan passes that path on as unreadable.
        let rule = rule(Path::new("/unused"), SyncDirection::LocalToRemote);
        let records = vec![
            known("dir/gone.txt", &file("dir/gone.txt", 1)),
            known("dir/sub/x.txt", &file("dir/sub/x.txt", 2)),
            known("dir/kept.txt", &file("dir/kept.txt", 3)),
        ];
        let remotes = vec![
            remote("dir/gone.txt", 1),
            remote("dir/sub/x.txt", 2),
            remote("dir/kept.txt", 3),
        ];
        let scan = LocalScan {
            files: Vec::new(),
            unreadable: vec!["dir/gone.txt".into(), "dir/sub".into()],
        };
        let plan = plan_folder_sync_diff(&rule, scan, remotes, &records);
        assert_eq!(deleted_remotely(&plan), ["dir/kept.txt"]);
        assert_eq!(plan.held_back, ["dir/gone.txt", "dir/sub/x.txt"]);
    }

    #[test]
    fn a_root_that_vanished_mid_scan_holds_back_every_delete() {
        let rule = rule(Path::new("/unused"), SyncDirection::Bidirectional);
        let (records, remotes) = synced_pair();
        let scan = LocalScan { files: Vec::new(), unreadable: vec![String::new()] };
        let plan = plan_folder_sync_diff(&rule, scan, remotes, &records);
        assert!(plan.diff.delete_remote.is_empty());
        assert_eq!(plan.held_back, ["a.txt", "dir/b.txt"]);
    }

    #[test]
    fn a_prefix_that_only_looks_like_a_folder_is_not_held_back() {
        let rule = rule(Path::new("/unused"), SyncDirection::Bidirectional);
        let records = vec![known("dir2/x.txt", &file("dir2/x.txt", 1))];
        let scan = LocalScan { files: vec![file("keep.txt", 9)], unreadable: vec!["dir".into()] };
        let plan = plan_folder_sync_diff(&rule, scan, vec![remote("dir2/x.txt", 1)], &records);
        assert_eq!(deleted_remotely(&plan), ["dir2/x.txt"]);
        assert!(plan.held_back.is_empty());
    }

    #[test]
    fn the_held_back_message_names_only_the_folders_that_held_deletes() {
        assert_eq!(held_back_message(&[], &["lost+found".into()]), None);
        assert_eq!(
            held_back_message(
                &["locked/b.txt".into(), "locked/c.txt".into()],
                &["locked".into(), "lost+found".into()]
            )
            .as_deref(),
            Some(
                "Kept 2 files in the bucket because these local folders couldn't be read: \
                 locked."
            )
        );
        assert_eq!(
            held_back_message(&["a.txt".into()], &[String::new()]).as_deref(),
            Some("Kept 1 file in the bucket because the local folder couldn't be read.")
        );
    }

    #[test]
    fn the_held_back_message_stays_short() {
        let gaps: Vec<String> = (0..40).map(|i| format!("folder-{i:02}")).collect();
        let held: Vec<String> = gaps.iter().map(|gap| format!("{gap}/x.txt")).collect();
        let message = held_back_message(&held, &gaps).unwrap();
        assert_eq!(
            message,
            "Kept 40 files in the bucket because these local folders couldn't be read: \
             folder-00, folder-01, folder-02, folder-03, folder-04 and 35 more."
        );
        let long = "x".repeat(500);
        let message =
            held_back_message(&[format!("{long}/a.txt")], std::slice::from_ref(&long)).unwrap();
        assert!(message.chars().count() <= 400, "{}", message.len());
    }

    #[test]
    fn a_clean_pass_is_a_success() {
        let result = folder_sync_pass_result(&[], 3, None);
        assert_eq!(result.status, "success");
        assert_eq!(result.persisted_error, None);
        assert_eq!(result.event, None);
    }

    #[test]
    fn held_back_deletes_are_kept_as_a_partial_result() {
        let note = "Kept 1 file in the bucket because the local folder couldn't be read.";
        for total_actions in [0, 3] {
            let result = folder_sync_pass_result(&[], total_actions, Some(note));
            assert_eq!(result.status, "partial");
            assert_eq!(result.persisted_error.as_deref(), Some(note));
            assert_eq!(result.event.as_deref(), Some(note));
        }
    }

    #[test]
    fn failures_keep_their_status_and_carry_the_note() {
        let errors = vec!["Upload a.txt: boom".to_string()];
        let note = "Kept 1 file in the bucket because the local folder couldn't be read.";

        let partial = folder_sync_pass_result(&errors, 2, Some(note));
        assert_eq!(partial.status, "partial");
        assert_eq!(partial.persisted_error.as_deref(), Some("Upload a.txt: boom"));
        assert_eq!(
            partial.event.as_deref(),
            Some(format!("Upload a.txt: boom; {note}").as_str())
        );

        let failed = folder_sync_pass_result(&errors, 1, None);
        assert_eq!(failed.status, "error");
        assert_eq!(failed.event.as_deref(), Some("Upload a.txt: boom"));
    }

    #[cfg(unix)]
    #[test]
    fn an_unreadable_folder_matching_an_exclude_still_holds_back_its_deletes() {
        use std::os::unix::fs::PermissionsExt;
        let root = TempRoot::new("excluded-gap");
        fs::write(root.0.join("keep.txt"), b"1").unwrap();
        fs::create_dir_all(root.0.join("Archive")).unwrap();
        fs::write(root.0.join("Archive/x.txt"), b"22").unwrap();
        let mut rule = rule(&root.0, SyncDirection::Bidirectional);
        // Matches the folder by name, not the files inside it.
        rule.exclude_patterns = vec!["Archive".into()];
        let records = vec![
            known("keep.txt", &file("keep.txt", 1)),
            known("Archive/x.txt", &file("Archive/x.txt", 2)),
        ];
        let remotes = vec![remote("keep.txt", 1), remote("Archive/x.txt", 2)];

        fs::set_permissions(root.0.join("Archive"), fs::Permissions::from_mode(0o000)).unwrap();
        let readable_anyway = fs::read_dir(root.0.join("Archive")).is_ok(); // running as root
        let scan = scan_local_root_for_rule(&rule, &records);
        fs::set_permissions(root.0.join("Archive"), fs::Permissions::from_mode(0o755)).unwrap();
        if readable_anyway {
            return;
        }

        let scan = scan.unwrap();
        assert_eq!(scan.unreadable, ["Archive"]);
        let plan = plan_folder_sync_diff(&rule, scan, remotes, &records);
        assert!(deleted_remotely(&plan).is_empty());
        assert_eq!(plan.held_back, ["Archive/x.txt"]);
    }

    #[cfg(unix)]
    #[test]
    fn a_folder_whose_files_all_sit_in_unreadable_folders_cant_be_read() {
        use std::os::unix::fs::PermissionsExt;
        let root = TempRoot::new("all-locked");
        fs::create_dir_all(root.0.join("locked")).unwrap();
        fs::write(root.0.join("locked/a.txt"), b"1").unwrap();
        let records = vec![known("locked/a.txt", &file("locked/a.txt", 1))];
        let rule = rule(&root.0, SyncDirection::Bidirectional);

        fs::set_permissions(root.0.join("locked"), fs::Permissions::from_mode(0o000)).unwrap();
        let readable_anyway = fs::read_dir(root.0.join("locked")).is_ok(); // running as root
        let result = scan_local_root_for_rule(&rule, &records);
        fs::set_permissions(root.0.join("locked"), fs::Permissions::from_mode(0o755)).unwrap();
        if readable_anyway {
            return;
        }

        assert_eq!(
            result.unwrap_err(),
            format!(
                "Local folder can't be read: {} (1 folder in it couldn't be opened). \
                 Sync resumes when it can be read.",
                root.0.display()
            )
        );
    }

    #[test]
    fn start_and_scan_count_records_the_same_way() {
        let (records, _) = synced_pair();
        let mut rule = rule(Path::new("/unused"), SyncDirection::Bidirectional);
        assert!(rule_has_guarded_records(&rule, &records));
        assert!(!rule_has_guarded_records(&rule, &[]));
        rule.exclude_patterns = vec!["*.txt".into()];
        assert!(!rule_has_guarded_records(&rule, &records));
        let r2l = self::rule(Path::new("/unused"), SyncDirection::RemoteToLocal);
        assert!(!rule_has_guarded_records(&r2l, &records));
    }

    #[test]
    fn a_root_with_only_stray_files_plans_nothing() {
        let root = TempRoot::new("stray");
        fs::write(root.0.join("stray.txt"), b"x").unwrap();
        let (records, _) = synced_pair();
        for direction in SYNCING_DIRECTIONS {
            let err = scan_local_root_for_rule(&rule(&root.0, direction), &records).unwrap_err();
            assert_eq!(
                err,
                format!(
                    "None of the files this rule has synced are in {}. \
                     Sync resumes when they're back.",
                    root.0.display()
                )
            );
        }
    }

    #[test]
    fn a_root_with_one_known_file_left_syncs_normally() {
        let root = TempRoot::new("one-left");
        fs::write(root.0.join("a.txt"), b"1").unwrap();
        fs::write(root.0.join("new.txt"), b"333").unwrap();
        let a = scan_local_directory(&root.0, &[])
            .into_iter()
            .find(|f| f.relative_path == "a.txt")
            .unwrap();
        let b = file("dir/b.txt", 2);
        let records = vec![known("a.txt", &a), known("dir/b.txt", &b)];
        let remotes = vec![remote("a.txt", 1), remote("dir/b.txt", 2)];
        let rule = rule(&root.0, SyncDirection::Bidirectional);
        let scan = scan_local_root_for_rule(&rule, &records).unwrap();
        let plan = plan_folder_sync_diff(&rule, scan, remotes, &records);
        assert_eq!(deleted_remotely(&plan), ["dir/b.txt"]);
        let uploads: Vec<&str> = plan
            .diff
            .uploads
            .iter()
            .map(|entry| entry.relative_path.as_str())
            .collect();
        assert_eq!(uploads, ["new.txt"]);
    }

    #[test]
    fn stray_files_with_only_excluded_records_are_fine() {
        let root = TempRoot::new("stray-excluded");
        fs::write(root.0.join("stray.bin"), b"x").unwrap();
        let (records, _) = synced_pair();
        let mut rule = rule(&root.0, SyncDirection::Bidirectional);
        rule.exclude_patterns = vec!["*.txt".into()];
        assert!(scan_local_root_for_rule(&rule, &records).is_ok());
    }

    #[test]
    fn repointing_a_rule_is_a_change_of_folder_bucket_or_prefix() {
        let base = rule(Path::new("/data/photos"), SyncDirection::Bidirectional);
        let mut moved = base.clone();
        moved.local_path = "/data/other".into();
        let mut other_bucket = base.clone();
        other_bucket.bucket = "elsewhere".into();
        let mut other_prefix = base.clone();
        other_prefix.bucket_prefix = "backup/".into();
        let mut other_profile = base.clone();
        other_profile.profile_id = "other-account".into();
        for repointed in [&moved, &other_bucket, &other_prefix, &other_profile] {
            assert!(folder_sync_rule_repointed(&base, repointed));
        }

        let mut direction = base.clone();
        direction.direction = SyncDirection::LocalToRemote;
        let mut excludes = base.clone();
        excludes.exclude_patterns = vec!["*.tmp".into()];
        let mut interval = base.clone();
        interval.poll_interval_ms = 60_000;
        let mut conflicts = base.clone();
        conflicts.conflict_resolution = ConflictResolution::KeepBoth;
        let mut disabled = base.clone();
        disabled.enabled = false;
        for same_place in [&base, &direction, &excludes, &interval, &conflicts, &disabled] {
            assert!(!folder_sync_rule_repointed(&base, same_place));
        }
    }

    #[test]
    fn a_first_pass_without_records_plans_no_deletes() {
        let root = TempRoot::new("repointed");
        fs::write(root.0.join("here.txt"), b"1").unwrap();
        // The new bucket has files the new folder lacks and vice versa.
        let remotes = vec![remote("there.txt", 5)];
        for direction in SYNCING_DIRECTIONS {
            let rule = rule(&root.0, direction);
            let scan = scan_local_root_for_rule(&rule, &[]).unwrap();
            let plan = plan_folder_sync_diff(&rule, scan, remotes.clone(), &[]);
            assert!(plan.diff.delete_remote.is_empty());
            assert!(plan.diff.delete_local.is_empty());
        }
    }

    #[test]
    fn a_pass_writes_records_only_while_its_rule_is_unchanged() {
        let rule_id = "epoch-rule";
        let mut store: Vec<&str> = Vec::new();
        let epoch = folder_sync_record_epoch(rule_id);
        let wrote = write_folder_sync_record_if_current(rule_id, epoch, || {
            store.push("before");
            Ok(())
        });
        assert_eq!(wrote, Ok(true));

        // Repointed: the store is cleared, and the old pass's writes are skipped.
        forget_folder_sync_records_with(rule_id, || {
            store.clear();
            Ok(())
        })
        .unwrap();
        let wrote = write_folder_sync_record_if_current(rule_id, epoch, || {
            store.push("stale");
            Ok(())
        });
        assert_eq!(wrote, Ok(false));
        assert!(store.is_empty());

        // A pass that starts after the repoint writes as normal.
        let fresh = folder_sync_record_epoch(rule_id);
        assert_ne!(fresh, epoch);
        let wrote = write_folder_sync_record_if_current(rule_id, fresh, || {
            store.push("fresh");
            Ok(())
        });
        assert_eq!(wrote, Ok(true));
        assert_eq!(store, ["fresh"]);
    }

    #[test]
    fn forgetting_one_rules_records_leaves_other_rules_alone() {
        let epoch = folder_sync_record_epoch("other-rule");
        forget_folder_sync_records_with("forgotten-rule", || Ok(())).unwrap();
        assert_eq!(
            write_folder_sync_record_if_current("other-rule", epoch, || Ok(())),
            Ok(true)
        );
    }

    #[test]
    fn a_failed_clear_is_reported_and_still_stops_old_writes() {
        let rule_id = "failed-clear-rule";
        let epoch = folder_sync_record_epoch(rule_id);
        assert_eq!(
            forget_folder_sync_records_with(rule_id, || Err("disk full".into())),
            Err("disk full".to_string())
        );
        assert_eq!(
            write_folder_sync_record_if_current(rule_id, epoch, || Ok(())),
            Ok(false)
        );
    }

    #[test]
    fn an_old_task_only_removes_its_own_entry() {
        let control = || FolderSyncTaskControl {
            cancel_flag: Arc::new(AtomicBool::new(false)),
            pause_flag: Arc::new(AtomicBool::new(false)),
            wake_tx: Arc::new(Mutex::new(None)),
            watcher: Arc::new(Mutex::new(None)),
        };
        let old = control();
        let new = control();
        let mut tasks = HashMap::new();
        tasks.insert("rule".to_string(), new.clone());
        assert!(!remove_folder_sync_task_if_current(&mut tasks, "rule", &old));
        assert!(tasks.contains_key("rule"));
        assert!(remove_folder_sync_task_if_current(&mut tasks, "rule", &new));
        assert!(tasks.is_empty());
        // Stopped normally: the entry is already gone, and the task finishes up.
        assert!(remove_folder_sync_task_if_current(&mut tasks, "rule", &old));
    }

    #[test]
    fn any_change_of_direction_forgets_records() {
        use SyncDirection::*;
        let with = |direction| rule(Path::new("/data"), direction);
        for before in [Bidirectional, LocalToRemote, RemoteToLocal] {
            for after in [Bidirectional, LocalToRemote, RemoteToLocal] {
                assert_eq!(
                    folder_sync_edit_forgets_records(&with(before), &with(after)),
                    before != after,
                    "{before:?} -> {after:?}"
                );
            }
        }
        // A repoint forgets them whatever the direction.
        let mut moved = with(Bidirectional);
        moved.bucket = "elsewhere".into();
        assert!(folder_sync_edit_forgets_records(&with(Bidirectional), &moved));
    }

    #[test]
    fn the_update_rpc_applies_an_edit_and_decides_on_the_records() {
        let stored = rule(Path::new("/data"), SyncDirection::Bidirectional);
        let edit = |update: Value| {
            let update = update.as_object().cloned().unwrap();
            apply_folder_sync_rule_update(&stored, update).unwrap()
        };

        let (updated, forget) = edit(json!({ "id": "rule", "direction": "local-to-remote" }));
        assert_eq!(updated.direction, SyncDirection::LocalToRemote);
        assert!(forget);

        // The webview sends the whole rule back: an unchanged direction keeps them.
        let (_, forget) = edit(json!({ "id": "rule", "direction": "bidirectional" }));
        assert!(!forget);

        let (updated, forget) = edit(json!({ "id": "rule", "bucketPrefix": "backup/" }));
        assert_eq!(updated.bucket_prefix, "backup/");
        assert!(forget);

        let (updated, forget) = edit(json!({ "id": "rule", "pollIntervalMs": 60000 }));
        assert_eq!(updated.poll_interval_ms, 60_000);
        assert!(!forget);

        let bad = json!({ "id": "rule", "direction": "sideways" });
        assert!(apply_folder_sync_rule_update(&stored, bad.as_object().cloned().unwrap()).is_err());
    }

    #[test]
    fn a_pass_acts_only_while_running_and_its_records_are_current() {
        let rule_id = "may-act-rule";
        let cancel = AtomicBool::new(false);
        let epoch = folder_sync_record_epoch(rule_id);
        assert!(folder_sync_pass_may_act(&cancel, rule_id, epoch));
        cancel.store(true, Ordering::SeqCst);
        assert!(!folder_sync_pass_may_act(&cancel, rule_id, epoch));
        cancel.store(false, Ordering::SeqCst);
        forget_folder_sync_records_with(rule_id, || Ok(())).unwrap();
        assert!(!folder_sync_pass_may_act(&cancel, rule_id, epoch));
    }

    /// Records what the update RPC asks of the app, in order.
    struct FakeRuleOps {
        rules: Vec<FolderSyncRuleRecord>,
        calls: Vec<&'static str>,
        fail_save: bool,
        fail_forget: bool,
    }

    impl FakeRuleOps {
        fn new(rule: FolderSyncRuleRecord) -> Self {
            FakeRuleOps {
                rules: vec![rule],
                calls: Vec::new(),
                fail_save: false,
                fail_forget: false,
            }
        }
    }

    impl FolderSyncRuleOps for FakeRuleOps {
        fn load_rules(&mut self) -> Vec<FolderSyncRuleRecord> {
            self.calls.push("load");
            self.rules.clone()
        }
        fn save_rules(&mut self, rules: &[FolderSyncRuleRecord]) -> Result<(), String> {
            self.calls.push("save");
            if self.fail_save {
                return Err("disk full".into());
            }
            self.rules = rules.to_vec();
            Ok(())
        }
        fn stop(&mut self, _rule_id: &str) {
            self.calls.push("stop");
        }
        fn forget_records(&mut self, _rule_id: &str) -> Result<(), String> {
            self.calls.push("forget");
            if self.fail_forget {
                return Err("locked".into());
            }
            Ok(())
        }
        fn start(&mut self, _rule_id: &str) {
            self.calls.push("start");
        }
    }

    fn update(value: Value) -> Map<String, Value> {
        value.as_object().cloned().unwrap()
    }

    #[test]
    fn a_repointing_edit_forgets_records_before_and_after_saving() {
        let mut ops = FakeRuleOps::new(rule(Path::new("/data"), SyncDirection::Bidirectional));
        let updated = run_folder_sync_rule_update(
            "rule",
            update(json!({ "id": "rule", "localPath": "/elsewhere" })),
            &mut ops,
        )
        .unwrap();
        assert_eq!(updated.local_path, "/elsewhere");
        assert_eq!(ops.calls, ["load", "stop", "forget", "save", "forget", "start"]);
        assert_eq!(ops.rules[0].local_path, "/elsewhere");
    }

    #[test]
    fn other_edits_keep_records() {
        let mut ops = FakeRuleOps::new(rule(Path::new("/data"), SyncDirection::Bidirectional));
        run_folder_sync_rule_update(
            "rule",
            update(json!({ "id": "rule", "pollIntervalMs": 60000 })),
            &mut ops,
        )
        .unwrap();
        assert_eq!(ops.calls, ["load", "stop", "save", "start"]);
    }

    #[test]
    fn a_disabled_rule_is_saved_but_not_started() {
        let mut ops = FakeRuleOps::new(rule(Path::new("/data"), SyncDirection::Bidirectional));
        run_folder_sync_rule_update(
            "rule",
            update(json!({ "id": "rule", "enabled": false })),
            &mut ops,
        )
        .unwrap();
        assert_eq!(ops.calls, ["load", "stop", "save"]);
    }

    #[test]
    fn a_failed_save_after_forgetting_says_the_records_were_reset() {
        let mut ops = FakeRuleOps::new(rule(Path::new("/data"), SyncDirection::Bidirectional));
        ops.fail_save = true;
        let err = run_folder_sync_rule_update(
            "rule",
            update(json!({ "id": "rule", "direction": "remote-to-local" })),
            &mut ops,
        )
        .unwrap_err();
        assert_eq!(
            err,
            "Couldn't save the rule: disk full. Its sync records were reset, \
             so its next pass deletes nothing."
        );
        assert_eq!(ops.calls, ["load", "stop", "forget", "save", "start"]);
        assert_eq!(ops.rules[0].direction, SyncDirection::Bidirectional);
    }

    #[test]
    fn a_failed_forget_refuses_the_edit_and_restarts_the_rule() {
        let mut ops = FakeRuleOps::new(rule(Path::new("/data"), SyncDirection::Bidirectional));
        ops.fail_forget = true;
        let err = run_folder_sync_rule_update(
            "rule",
            update(json!({ "id": "rule", "bucket": "elsewhere" })),
            &mut ops,
        )
        .unwrap_err();
        assert_eq!(err, "Couldn't forget the rule's synced files: locked");
        assert_eq!(ops.calls, ["load", "stop", "forget", "start"]);
        assert_eq!(ops.rules[0].bucket, "bucket");
    }

    #[test]
    fn updating_an_unknown_rule_fails() {
        let mut ops = FakeRuleOps::new(rule(Path::new("/data"), SyncDirection::Bidirectional));
        let err = run_folder_sync_rule_update("nope", update(json!({ "id": "nope" })), &mut ops)
            .unwrap_err();
        assert_eq!(err, "Rule not found");
        assert_eq!(ops.calls, ["load"]);
    }

    const LOCAL_DELETING_DIRECTIONS: [SyncDirection; 2] =
        [SyncDirection::Bidirectional, SyncDirection::RemoteToLocal];

    #[test]
    fn an_empty_bucket_listing_with_records_plans_nothing() {
        let (records, _) = synced_pair();
        for direction in LOCAL_DELETING_DIRECTIONS {
            let mut rule = rule(Path::new("/data"), direction);
            rule.bucket_prefix = "photos/".into();
            let err = check_bucket_listing(&rule, Ok(Vec::new()), &records).unwrap_err();
            assert_eq!(
                err,
                "None of the files this rule has synced are in bucket/photos. \
                 Sync resumes when they're back."
            );
        }
    }

    #[test]
    fn a_listing_with_only_stray_objects_plans_nothing() {
        let (records, _) = synced_pair();
        for direction in LOCAL_DELETING_DIRECTIONS {
            let rule = rule(Path::new("/data"), direction);
            let listing = vec![remote("stray.txt", 1), remote("a.txt/", 0)];
            let err = check_bucket_listing(&rule, Ok(listing), &records).unwrap_err();
            assert_eq!(
                err,
                "None of the files this rule has synced are in bucket. \
                 Sync resumes when they're back."
            );
        }
    }

    #[test]
    fn a_listing_with_one_known_object_syncs() {
        let (records, _) = synced_pair();
        for direction in LOCAL_DELETING_DIRECTIONS {
            let rule = rule(Path::new("/data"), direction);
            let listing = vec![remote("a.txt", 1), remote("new.txt", 4)];
            let checked = check_bucket_listing(&rule, Ok(listing), &records).unwrap();
            assert_eq!(checked.len(), 2);
        }
    }

    #[test]
    fn a_listing_under_a_prefix_is_matched_by_relative_path() {
        let (records, _) = synced_pair();
        let mut rule = rule(Path::new("/data"), SyncDirection::Bidirectional);
        rule.bucket_prefix = "photos".into();
        assert!(check_bucket_listing(&rule, Ok(vec![remote("photos/a.txt", 1)]), &records).is_ok());
        assert!(check_bucket_listing(&rule, Ok(vec![remote("a.txt", 1)]), &records).is_err());
    }

    #[test]
    fn a_failed_listing_plans_nothing() {
        let (records, _) = synced_pair();
        for direction in [
            SyncDirection::Bidirectional,
            SyncDirection::LocalToRemote,
            SyncDirection::RemoteToLocal,
        ] {
            let rule = rule(Path::new("/data"), direction);
            let err = check_bucket_listing(&rule, Err("timed out".into()), &records).unwrap_err();
            assert_eq!(
                err,
                "Couldn't list bucket: timed out. Sync resumes when it can be listed."
            );
        }
    }

    #[test]
    fn local_to_remote_and_new_rules_ignore_an_empty_listing() {
        let (records, _) = synced_pair();
        let l2r = rule(Path::new("/data"), SyncDirection::LocalToRemote);
        assert!(check_bucket_listing(&l2r, Ok(Vec::new()), &records).is_ok());
        let bidi = rule(Path::new("/data"), SyncDirection::Bidirectional);
        assert!(check_bucket_listing(&bidi, Ok(Vec::new()), &[]).is_ok());
        let mut excluded = bidi.clone();
        excluded.exclude_patterns = vec!["*.txt".into()];
        assert!(check_bucket_listing(&excluded, Ok(Vec::new()), &records).is_ok());
    }
}
