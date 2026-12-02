#!/usr/bin/env bash
# User-local build tools for Debian/Ubuntu; no sudo or calculator changes.
set -euo pipefail
NSPIRE_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NSPIRE_TOOL_DIR="${TABTAB_TOOL_DIR:-$NSPIRE_ROOT/.tools}"
mkdir -p "$NSPIRE_TOOL_DIR/deps"
if [[ ! -d "$NSPIRE_TOOL_DIR/Luna/.git" ]]; then
    git clone https://github.com/ndless-nspire/Luna.git "$NSPIRE_TOOL_DIR/Luna"
    git -C "$NSPIRE_TOOL_DIR/Luna" checkout --detach a9924a9a968954eba9adcc161a58ac607f97ce8c
fi
if [[ ! -d "$NSPIRE_TOOL_DIR/libnspire/.git" ]]; then
    git clone https://github.com/Vogtinator/libnspire.git "$NSPIRE_TOOL_DIR/libnspire"
    git -C "$NSPIRE_TOOL_DIR/libnspire" checkout --detach 7d7d962ca49ff9017f6f146336c51ef7f2edf4e0
fi
if [[ ! -x "$NSPIRE_TOOL_DIR/deps/root/usr/bin/lua5.1" || ! -f "$NSPIRE_TOOL_DIR/deps/root/usr/include/libusb-1.0/libusb.h" ]]; then
    (
        cd "$NSPIRE_TOOL_DIR/deps"
        apt-get download lua5.1 libusb-1.0-0-dev
        for package in ./*.deb; do dpkg-deb -x "$package" root; done
    )
fi
make -C "$NSPIRE_TOOL_DIR/Luna" -j2
(
    cd "$NSPIRE_TOOL_DIR/libnspire"
    USB_CFLAGS="-I$NSPIRE_TOOL_DIR/deps/root/usr/include/libusb-1.0" \
        USB_LIBS="/lib/x86_64-linux-gnu/libusb-1.0.so.0" \
        ./configure --prefix="$NSPIRE_TOOL_DIR/local" > "$NSPIRE_TOOL_DIR/configure.log" 2>&1
    make -j2 ACLOCAL=true AUTOCONF=true AUTOMAKE=true AUTOHEADER=true > "$NSPIRE_TOOL_DIR/build.log" 2>&1
)
gcc -Wall -Wextra "$NSPIRE_ROOT/tools/link.c" \
    -I"$NSPIRE_TOOL_DIR/libnspire/src/api" \
    -L"$NSPIRE_TOOL_DIR/libnspire/src/.libs" \
    -Wl,-rpath,"$NSPIRE_TOOL_DIR/libnspire/src/.libs" \
    -lnspire /lib/x86_64-linux-gnu/libusb-1.0.so.0 -o "$NSPIRE_ROOT/tools/link"
printf 'Ready. Luna: %s\nLua: %s\nUSB: %s\n' \
    "$NSPIRE_TOOL_DIR/Luna/luna" "$NSPIRE_TOOL_DIR/deps/root/usr/bin/lua5.1" "$NSPIRE_ROOT/tools/link"
