#!/usr/bin/env bash
# Installs the AUR deploy key from $AUR_SSH_PRIVATE_KEY into the given file
# and checks OpenSSH can load it, so a badly pasted secret fails here with a
# clear message instead of as a "Permission denied" from git later.
#
# Usage: AUR_SSH_PRIVATE_KEY=... install-aur-key.sh <dest>
#
# Repairs the common paste damage: Windows line endings, and a BEGIN/END
# marker sharing a line with the base64 body (OpenSSH rejects both). Never
# prints the key.
set -euo pipefail

DEST="${1:?usage: install-aur-key.sh <dest>}"

if [[ -z "${AUR_SSH_PRIVATE_KEY:-}" ]]; then
  echo "AUR_SSH_PRIVATE_KEY secret is not configured" >&2
  exit 1
fi

install -d -m 700 "$(dirname "${DEST}")"
umask 077
printf '%s\n' "${AUR_SSH_PRIVATE_KEY}" |
  tr -d '\r' |
  sed -E \
    -e 's/(-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----)[[:space:]]*([^[:space:]])/\1\n\2/' \
    -e 's/([^[:space:]])[[:space:]]*(-----END [A-Z0-9 ]*PRIVATE KEY-----)/\1\n\2/' \
    >"${DEST}"
chmod 600 "${DEST}"

if ! ssh-keygen -y -f "${DEST}" >/dev/null 2>&1; then
  if grep -q -- "-----BEGIN PRIVATE KEY-----" "${DEST}"; then
    # 1Password's default copy of an ed25519 key; Ubuntu 24.04's OpenSSH
    # (9.6) can't load PKCS#8 ed25519 in any layout.
    echo "AUR_SSH_PRIVATE_KEY is in PKCS#8 format (BEGIN PRIVATE KEY)." >&2
    echo "Store it in OpenSSH format (BEGIN OPENSSH PRIVATE KEY) instead:" >&2
    echo "op read 'op://<vault>/<item id>/private key?ssh-format=openssh'." >&2
    exit 1
  fi
  echo "AUR_SSH_PRIVATE_KEY is not a private key OpenSSH can load." >&2
  echo "Re-paste it with the BEGIN and END lines each on their own line," >&2
  echo "or set it from 1Password with ?ssh-format=openssh." >&2
  exit 1
fi
echo "AUR key installed (${DEST})"
