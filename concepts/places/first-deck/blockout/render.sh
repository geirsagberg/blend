#!/bin/sh
# Renders the pictures one at a time under the shared graphics lock. SHOTS picks some, as "a:start b:air". Extra arguments go to blockout.py.
cd "$(dirname "$0")" || exit 1
mkdir -p out && bun dump.ts out/city.json || exit 1
for shot in ${SHOTS:-none:start none:air a:start a:air b:start b:air c:start c:air c:under a:side b:side c:side}; do
  lockf -k /tmp/blend-capture.lock uv run blockout.py "${shot%:*}" "${shot#*:}" "$@" || exit 1
done
