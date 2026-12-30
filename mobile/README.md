# Event Radar for Android

People keep their exam, quiz and event dates in the app, and the phone reminds
them on time. Reminders are scheduled on the phone itself, so they work offline.
There is no server and no account.

A date can also be filled in from a Luma, LinkedIn or Facebook link, or from the text
of a post. Paste it on "Add a date", or share it to Event Radar from another app.

The app is a React page in a Capacitor 9 shell. It is separate from the website in
the repository root and has its own dependencies.

| Path | What it holds |
| --- | --- |
| `src/`, `index.html` | The app |
| `src/import/` | Reads event details from a link or a post |
| `capacitor.config.ts` | App ID, name, colours, notification icon |
| `android/` | The Android project |
| `resources/logo-mark.svg` | Source of every icon |
| `scripts/make-icons.py` | Rebuilds the icons (Python 3.12 and Pillow) |
| `scripts/build-apk.sh` | Builds the APK |

Run the commands below from this folder.

## Run it in a browser

```
corepack pnpm@9 install
corepack pnpm@9 dev
```

Open http://localhost:5174. Scheduled reminders need the Android app; a browser
only shows the screens.

## Build the APK

You need Node 24, JDK 21 and the Android SDK with these packages:

- `platforms;android-37.0`
- `build-tools;36.0.0`
- `platform-tools`

```
bash scripts/build-apk.sh
```

Use Git Bash on Windows. The script looks for the JDK in
`C:/Program Files/Java/jdk-21` and the SDK in `C:/Users/Anik/Android/Sdk`. Set
`EVENT_RADAR_JDK` or `ANDROID_HOME` to use other folders. It changes no system
settings. The first build downloads Gradle and the Android libraries, so it needs a
connection and takes longer.

The APK lands in `android/app/build/outputs/apk/debug/app-debug.apk`.

## Install it on a phone

The app runs on Android 8.0 and later.

- **By file:** send the APK to the phone, open it, and allow installs from that app
  when Android asks.
- **By cable:** turn on USB debugging, then run
  `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`.

To get reminders on time, allow two things:

1. **Notifications.** Android 13 and later asks.
2. **Alarms & reminders.** On Android 14 and later this starts switched off. Without
   it, reminders still arrive but can be late.

Some phones also stop apps in the background to save battery. If reminders go
missing, set the app's battery use to unrestricted.

## Links and posts

- The phone opens the link itself, once, when the person pastes or shares it. It reads
  at most the first 600 KB and sends nothing about the person.
- Nothing is saved until the person has checked the form and pressed "Save date".
- Event pages with schema.org details, such as Luma, fill in the most. A LinkedIn post
  is read as text. Facebook usually shows a sign-in page instead of the event, so its
  text has to be pasted.
- Dates without a day, such as "tomorrow", are left empty on purpose.
- Some connections block Luma. The app then asks for the text instead.

## Permissions

| Permission | Why |
| --- | --- |
| `POST_NOTIFICATIONS` | Show reminders on Android 13 and later |
| `SCHEDULE_EXACT_ALARM` | Deliver a reminder at the exact minute |
| `RECEIVE_BOOT_COMPLETED` | Put reminders back after the phone restarts |
| `INTERNET` | Capacitor loads the bundled page through a local web address. Discover loads events, and a pasted or shared link is opened to read its details |

The first three come from the notifications plugin. It also asks for `WAKE_LOCK`,
which its code does not use, so `AndroidManifest.xml` removes it.

Android's own libraries usually add one more,
`app.eventradar.mobile.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`. It is private to the
app and users never see it.

`USE_EXACT_ALARM` would skip the "Alarms & reminders" switch, but Google Play allows
it only for apps whose main purpose is an alarm clock or calendar. Do not add it
without checking that policy.

## Release build

The debug APK is for testing and cannot go on Google Play. A release needs these
from the owner:

- **A signing key.** Create it once with `keytool`, back it up, and keep it and its
  passwords out of this repository. Updates must be signed with the same key.
- **A signing setup** in `android/app/build.gradle` that reads the key path and
  passwords from environment variables.
- **A higher `versionCode`** in `android/app/build.gradle` for every upload.
- **A Google Play developer account** and a privacy policy, if it goes on Play.

Then run `./gradlew bundleRelease` in `android/` for Play, or `assembleRelease` for
an APK. Release builds shrink the code, so test one on a phone before sharing it.

## Not included

- **Push from a server.** This needs the owner's own Firebase project, its
  `google-services.json`, and a server to send the messages.
- **Accounts and sync.** Dates stay on the phone. Android's own backup may copy them
  to the user's Google account.
- **iOS.**
