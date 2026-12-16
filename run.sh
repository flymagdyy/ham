#!/usr/bin/env bash
# Run the app. No dependencies: it is a folder of static files plus a small
# Python server that supports HTTP Range, so audio seeking works.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
export PORT="${PORT:-8080}"
cd "$HERE"
exec python3 server.py
