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
| `REQUEST_INSTALL_PACKAGES` | Open Android's installer for an update the person asked for |

The first three come from the notifications plugin. It also asks for `WAKE_LOCK`,
which its code does not use, so `AndroidManifest.xml` removes it.

Android's own libraries usually add one more,
`app.eventradar.mobile.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`. It is private to the
app and users never see it.

`USE_EXACT_ALARM` would skip the "Alarms & reminders" switch, but Google Play allows
it only for apps whose main purpose is an alarm clock or calendar. Do not add it
without checking that policy.

## Updates

The app looks at this project's GitHub releases once a day, or when someone taps "Check
for updates" in Settings. It offers the highest release tagged `app-v1.2.3` that is
newer than itself. Nothing is downloaded until the person taps Update, and Android asks
them to confirm the install. The first time, Android also asks them to allow installs
from Event Radar.

Before it opens the installer, the app checks that the file comes from this project's
releases, matches the fingerprint GitHub lists for it, is the same app with a higher
version, and is signed with the same key.

Google Play does not allow apps that update themselves this way. A Play version would
have to leave this out.

### Publish an update

You need a signing key, once. `keytool` asks you to choose a password:

```
keytool -genkeypair -v -keystore event-radar.jks -alias event-radar -keyalg RSA -keysize 4096 -validity 10000
```

Keep the key and its password somewhere safe, outside this repository, with a second
copy. **If the key is lost, nobody who has the app can update it.** A phone that has a
test build must uninstall it once before the first signed version, which deletes the
dates in it.

For each update:

1. Raise `version` in `package.json`. The Android version code follows it.
2. Set `EVENT_RADAR_KEYSTORE` to the path of the key and run
   `bash scripts/build-apk.sh release`. It asks for the password.
3. Install that APK on a phone and try it.
4. Publish it as a GitHub release tagged `app-v` plus the version, such as `app-v0.3.0`,
   with the APK attached.

Going on Google Play also needs a developer account and a privacy policy.
