#!/bin/sh
# Cargo runner for macOS. With APPLE_SIGNING_IDENTITY set, signs the app with
# the release identity and bundle id, so the keychain recognises it across
# rebuilds. Test and example binaries run unsigned.
set -e

if [ -n "$APPLE_SIGNING_IDENTITY" ] && [ "${1##*/}" = "band-m8" ]; then
	# --timestamp=none keeps `mise dev` working offline.
	codesign --force --timestamp=none --sign "$APPLE_SIGNING_IDENTITY" --identifier com.idleberg.band-m8 "$1"
fi

exec "$@"
