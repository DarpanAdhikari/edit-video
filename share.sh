#!/usr/bin/env bash
# Keep Cutroom running in another terminal, then run this to get a public HTTPS URL.
set -e
PORT="${CUTROOM_PORT:-8000}"
if command -v cloudflared >/dev/null 2>&1; then
  exec cloudflared tunnel --url "http://127.0.0.1:$PORT"
elif command -v ngrok >/dev/null 2>&1; then
  exec ngrok http "$PORT"
else
  echo "Install cloudflared or ngrok first:"
  echo "  cloudflared: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
  echo "  ngrok:       https://ngrok.com/download"
  exit 1
fi
