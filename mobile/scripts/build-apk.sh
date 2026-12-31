#!/usr/bin/env bash
# Build the APK: web build, Capacitor sync, then Gradle.
#
#   bash scripts/build-apk.sh            for testing
#   bash scripts/build-apk.sh release    signed with your own key, to publish
#
# A release needs EVENT_RADAR_KEYSTORE, the path to the key. The password is asked for
# and not stored.
#
# Every setting below lasts only as long as this script. To use other folders:
#   ANDROID_HOME=D:/Android/Sdk EVENT_RADAR_JDK=D:/jdk-21 bash scripts/build-apk.sh
set -euo pipefail

export JAVA_HOME="${EVENT_RADAR_JDK:-C:/Program Files/Java/jdk-21}"
export ANDROID_HOME="${ANDROID_HOME:-C:/Users/Anik/Android/Sdk}"
unset ANDROID_SDK_ROOT # an old name for the same setting; two values would clash
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
export COREPACK_ENABLE_AUTO_PIN=0
export CAP_TELEMETRY_DISABLED=1

# Keep these in step with android/variables.gradle (compileSdkVersion) and the
# default build-tools version of the Android Gradle plugin in android/build.gradle.
PLATFORM="android-37.0"
BUILD_TOOLS="36.0.0"

kind="${1:-debug}"
cd "$(dirname "${BASH_SOURCE[0]}")/.."

fail() {
  printf 'error: %s\n' "$@" >&2
  exit 1
}

[ -x "$JAVA_HOME/bin/java" ] || fail "no JDK at $JAVA_HOME" "install JDK 21 or set EVENT_RADAR_JDK"
"$JAVA_HOME/bin/java" -version 2>&1 | grep -q 'version "21\.' || fail "$JAVA_HOME is not JDK 21"
[ -d "$ANDROID_HOME" ] || fail "no Android SDK at $ANDROID_HOME" "install it or set ANDROID_HOME; see README.md"

missing=()
[ -d "$ANDROID_HOME/platforms/$PLATFORM" ] || missing+=("platforms;$PLATFORM")
[ -d "$ANDROID_HOME/build-tools/$BUILD_TOOLS" ] || missing+=("build-tools;$BUILD_TOOLS")
[ ${#missing[@]} -eq 0 ] || fail "the Android SDK at $ANDROID_HOME is missing: ${missing[*]}"

case "$kind" in
  debug) task=assembleDebug ;;
  release)
    task=assembleRelease
    grep -qs '^VITE_SUPABASE_URL=https://' .env.local && grep -qs '^VITE_SUPABASE_KEY=.' .env.local ||
      fail "mobile/.env.local does not name the database, so this version would show no events" "see README.md, Connect it to the website"
    [ -f "${EVENT_RADAR_KEYSTORE:-}" ] || fail "set EVENT_RADAR_KEYSTORE to the path of your signing key" "see README.md, Publish an update"
    if [ -z "${EVENT_RADAR_KEYSTORE_PASSWORD:-}" ]; then
      read -rsp "Password of the signing key: " EVENT_RADAR_KEYSTORE_PASSWORD && echo
      export EVENT_RADAR_KEYSTORE_PASSWORD
    fi
    ;;
  *) fail "unknown kind of build: $kind" ;;
esac

[ -d node_modules ] || fail "dependencies are not installed" "run: corepack pnpm@9 install"

corepack pnpm@9 run build
corepack pnpm@9 exec cap sync android
(cd android && ./gradlew "$task")

apk="$PWD/android/app/build/outputs/apk/$kind/app-$kind.apk"
[ -f "$apk" ] || fail "Gradle finished but there is no APK at $apk"
if command -v cygpath >/dev/null; then apk="$(cygpath -m "$apk")"; fi
printf '\nAPK: %s\n' "$apk"
