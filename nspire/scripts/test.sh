#!/usr/bin/env bash
set -euo pipefail
NSPIRE_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$NSPIRE_ROOT/.."
export LUA="${LUA:-$NSPIRE_ROOT/.tools/deps/root/usr/bin/lua5.1}"
node nspire/scripts/build.mjs
"$LUA" nspire/tests/test.lua
node nspire/tests/parity.mjs
