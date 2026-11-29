#!/usr/bin/env bash
# Upload the flipbook to a VM that runs Caddy:
#   ./deploy.sh user@host [remote_dir]        (remote_dir defaults to /var/www/fliphtml)
#
# One-time setup on the VM (see README):
#   sudo mkdir -p /var/www/fliphtml && sudo chown $USER /var/www/fliphtml
#   add deploy/Caddyfile's site block to /etc/caddy/Caddyfile, then: sudo systemctl reload caddy
#
# Caddy serves the files straight from disk, so re-running this is all an update needs.
set -euo pipefail

HOST="${1:?usage: ./deploy.sh user@host [remote_dir]}"
DEST="${2:-/var/www/fliphtml}"

cd "$(dirname "$0")"
[ -f public/book.pdf ] || { echo "public/book.pdf is missing"; exit 1; }
[ -f public/vendor/pdf.min.mjs ] || npm run vendor

echo "→ Uploading public/ to $HOST:$DEST"
# --chmod: make files readable by the caddy user
rsync -az --delete --chmod=Du=rwx,Dgo=rx,Fu=rw,Fgo=r \
  --exclude .DS_Store \
  public/ "$HOST:$DEST/"

echo "✓ Done"
