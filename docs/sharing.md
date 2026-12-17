# Sharing

This page explains share links: what they are, how long they last, and the share history.

A share link is a presigned URL for one file. Anyone with the link can download that file until the link expires, without an account or your keys. object0 signs it on your computer; nothing is uploaded or registered anywhere, and object0 can't revoke a link early. A link stops working when it expires, when the file is deleted, or when the access key that signed it is deactivated or deleted at the provider. A link names a key, not a version: if the file is replaced, the link serves the new file.

## Making a link

1. Select a single file and choose **Share** (in its right-click menu, the **More** menu, or the [command palette](keyboard-shortcuts.md#the-command-palette)). Folders can't be shared.
2. Choose how long the link lasts: a preset of **1 hour**, **6 hours**, **24 hours** or **7 days**, or a custom number of minutes, hours or days.
3. Select **Generate Link**. The link is copied to the clipboard straight away, and the dialog shows it with how long it has left, a copy button, and **Show QR Code**, which shows a QR code for opening it on a phone.

## The 7-day limit

A link lasts at most 7 days, the longest any S3 presigned link may last. A longer custom duration (more than 7 days, 168 hours or 10,080 minutes) is cut to 7 days without a further warning (the dialog notes the 7-day maximum); the time left shown with the link is the real one.

## What the recipient sees

The link downloads the file as the provider stores it. object0 doesn't set a content type when it uploads, so for files uploaded with object0 the provider usually serves its default binary type, and a browser downloads the file rather than showing it. Files uploaded by other tools keep whatever content type those tools set, unless object0 copied them to another profile, which drops it.

## Share history

**Share History**, in the top bar, lists the links you have made, for every profile, with buttons to copy a link again while it is active, or remove one, filters for active and expired links, and buttons to clear the expired ones or all of them. Expired links are removed each time you open it; one that expires while it is open stays listed, marked expired, until you clear it.

The history only records links while **Persist Share History** is on in [Settings](settings.md). It is **off by default**, and while it is off nothing is recorded and the history stays empty. When it is on, the history keeps the 50 most recent links on this computer, between launches. Turning it off clears the history.

Removing a link from the history doesn't stop it working.
