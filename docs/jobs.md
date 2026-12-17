# Jobs

This page explains the job queue: what becomes a job, how many run at once, the jobs panel, cancelling, history and notifications.

Every transfer object0 makes runs as a job in the background, so you can keep browsing while it works. Each file uploaded, downloaded, copied, moved or synced by object sync is one job; so is each `.tar.gz` archive, and the deletions of one object sync run. Live folder sync does its own transfers and shows them on its rule instead (see [Sync](sync.md)).

## How many run at once

Three jobs run at the same time by default; the rest wait in a queue and start in the order they were added. Change the number with **Concurrent Jobs** in [Settings](settings.md): 1, 2, 3, 5, 8 or 10. A new value applies straight away, to the queue as it stands.

## The jobs panel

Open the jobs panel with the jobs button in the top bar or `Ctrl+J`. It opens beside your work without blocking it.

- **Active** lists running and queued jobs, with each one's progress, speed and time left.
- **Completed** lists jobs that finished, failed or were cancelled.
- Expand a job for its details: type, description, when it was queued, started and finished, sizes, average speed, and the error if it failed.

The panel's buttons refresh the list, clear completed jobs, and close it. The jobs button shows how many jobs are active, and the status bar shows the count, their combined progress and speed; select it to open the panel.

When a job succeeds, the file list you are looking at reloads, so new and changed files show up.

## Cancelling

**Cancel** on an active job removes a queued job at once, or stops a running one at its next step. A cancelled multipart upload is aborted at the provider, so no partial parts are left behind. A cancelled move leaves the original in place.

A failed or cancelled job isn't retried. Start the transfer again to retry it.

## History

Finished, failed and cancelled jobs are saved, so the panel shows them again after a restart: the 100 most recent, in `job-history.json` in object0's configuration folder (see [Security model](security.md#the-vault)). **Clear completed** empties that history.

Jobs that are still queued or running when you quit are not saved or resumed.

During a session the panel holds at most 200 jobs. When more are added, for example a folder upload of more than 200 files, the oldest drop out of the list.

## Notifications

With **Desktop Notifications** on in [Settings](settings.md) (the default), object0 asks your system to show a notification when each job finishes or fails, naming the file. The first time, your system may ask whether to allow object0's notifications. A large folder upload sends one notification per file.
