#!/bin/zsh
# Subtitle Studio — one-command launcher.
# Creates the venv and installs dependencies on first run, then starts the app.
set -e
cd "$(dirname "$0")"

if [ ! -x .venv/bin/python ]; then
  echo "First run: creating Python environment…"
  python3 -m venv .venv
  .venv/bin/pip install --quiet --upgrade pip
fi

.venv/bin/pip install --quiet -r requirements.txt

PORT="${PORT:-8770}"
echo ""
echo "  Subtitle Studio running →  http://localhost:${PORT}"
echo "  (Ctrl+C to stop)"
echo ""
exec .venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port "$PORT"
