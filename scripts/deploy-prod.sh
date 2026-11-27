#!/usr/bin/env bash
# One-shot production deploy: login (if needed) → link project → server env vars → deploy --prod.
# Optional: export ANTHROPIC_API_KEY=... (or OPENAI_API_KEY / OPENROUTER_API_KEY) before running to switch the AI on.
set -euo pipefail
cd "$(dirname "$0")/.."
V="npx -y vercel@latest"
$V whoami >/dev/null 2>&1 || $V login
$V link --yes --project shalabai >/dev/null
rm -f .vercel/anonymous.json
setenv() { # name value
  [ -z "$2" ] && return 0
  $V env rm "$1" production --yes >/dev/null 2>&1 || true
  printf "%s" "$2" | $V env add "$1" production >/dev/null && echo "env $1 set"
}
EK="${ELEVENLABS_API_KEY:-$(grep -o -E '[A-Za-z0-9_]{20,}' ~/.config/elevenlabs 2>/dev/null | tail -1 || true)}"
setenv ELEVENLABS_API_KEY "$EK"
setenv ANTHROPIC_API_KEY "${ANTHROPIC_API_KEY:-}"
setenv OPENAI_API_KEY "${OPENAI_API_KEY:-}"
setenv OPENROUTER_API_KEY "${OPENROUTER_API_KEY:-}"
$V deploy --prod --yes
