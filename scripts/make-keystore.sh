#!/usr/bin/env bash
# Creates the upload key that signs your Android app for Google Play.
# KEEP fitpath-release.jks AND THE PASSWORDS SAFE: you need the same key for every update.
set -e
keytool -genkeypair -v -keystore fitpath-release.jks -alias fitpath \
  -keyalg RSA -keysize 2048 -validity 10000
echo
echo "Done. For GitHub Actions, add these repository secrets:"
echo "  ANDROID_KEYSTORE_BASE64  = output of:  base64 -w0 fitpath-release.jks   (macOS: base64 -i fitpath-release.jks)"
echo "  ANDROID_KEYSTORE_PASSWORD = the keystore password you just typed"
echo "  ANDROID_KEY_ALIAS         = fitpath"
echo "  ANDROID_KEY_PASSWORD      = the key password you just typed"
