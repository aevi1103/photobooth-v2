#!/bin/bash
# Usage: scripts/mac-camera.sh <command...>
# Keeps macOS's ptpcamerad off the USB camera while the command runs. It ignores SIGTERM and respawns, hence -9 in a loop.
( while :; do pkill -9 -x ptpcamerad; sleep 0.05; done ) &
loop=$!
trap 'kill "$loop" 2>/dev/null' EXIT
sleep 0.3
"$@"
