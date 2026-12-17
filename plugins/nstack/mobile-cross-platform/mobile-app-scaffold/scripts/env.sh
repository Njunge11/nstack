# shellcheck shell=bash
# Source this before each build or Maestro command: each shell starts without these paths.
#   . ./scripts/env.sh && expo run:android
export JAVA_HOME="${JAVA_HOME_17:-$(/usr/libexec/java_home -v 17 2>/dev/null)}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
CMDLINE="$(brew --prefix 2>/dev/null)/share/android-commandlinetools/cmdline-tools/latest/bin"
export PATH="$HOME/.bun/bin:$HOME/.maestro/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$CMDLINE:$JAVA_HOME/bin:$PATH"
export MAESTRO_DISABLE_UPDATE_CHECK=true
# A release build uploads its source maps and debug symbols to Sentry, and fails with no token:
# with none in .env.local or the shell, it skips the upload.
grep -qs '^SENTRY_AUTH_TOKEN=.' .env.local || [ -n "${SENTRY_AUTH_TOKEN:-}" ] || export SENTRY_DISABLE_AUTO_UPLOAD=true
