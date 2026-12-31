# Event Radar for Android

People keep their exam, quiz and event dates in the app, and the phone reminds
them on time. Reminders are scheduled on the phone itself, so they work offline.

It also shows the website's public events, a calendar, and where the person's team is
going. Those come from the same database as the website. Only the team part needs an
account. A person's own dates never leave the phone.

A date can also be filled in from a Luma, LinkedIn or Facebook link, or from the text
of a post. Paste it on "Add a date", or share it to Event Radar from another app.

The app is a React page in a Capacitor 9 shell. It is separate from the website in
the repository root and has its own dependencies.

| Path | What it holds |
| --- | --- |
| `src/`, `index.html` | The app |
| `src/import/` | Reads event details from a link or a post |
| `src/data/` | Saved dates, and everything that comes from the database |
| `src/reminders/` | Plans the reminders and puts them on the phone |
| `capacitor.config.ts` | App ID, name, colours, notification icon |
| `android/` | The Android project |
| `resources/logo-mark.svg` | Source of every icon |
| `scripts/make-icons.py` | Rebuilds the icons (Python 3.12 and Pillow) |
| `scripts/build-apk.sh` | Builds the APK |

Run the commands below from this folder.

## Connect it to the website

Make a file `.env.local` in this folder. Git ignores it.

```
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_KEY=the publishable key, which starts with sb_publishable_
```

The key is public and ends up in the app. What each person may see is decided by the
access rules in the database. Never put a secret key here. Without this file the app
still works, but shows only the person's own dates.

`VITE_SITE_URL` changes the website that "Add an event for the team", invites and the
account page point to. It is `https://eventradar-bd.vercel.app` when left out.

### Allow the app to sign people in

In Supabase, under Authentication, URL Configuration, add this to **Redirect URLs**:

```
app.eventradar.mobile://signed-in
```

Without it, Google and the email link lead to the website instead of back to the app.

If the email templates were changed as in `docs/setup.md`, step 5, mail apps will not open
the app's link, because they only follow web addresses. Use this in both templates, so the
app gets Supabase's own link and the website keeps its own:

```html
<a href="{{ if eq .RedirectTo "app.eventradar.mobile://signed-in" }}{{ .ConfirmationURL }}{{ else }}{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email{{ end }}">Sign in to Event Radar</a>
```

## Run it in a browser

```
corepack pnpm@9 install
corepack pnpm@9 dev
```

Open http://localhost:5174. Scheduled reminders need the Android app; a browser
only shows the screens. To sign in there, add `http://localhost:5174/**` to the redirect
addresses as well.

`corepack pnpm@9 test` runs the unit tests. `corepack pnpm@9 walk` lets two teammates use
the screens in Chromium, against a temporary database. It needs `CHROME`, the path to
Chrome or Chromium, and the website's packages in the folder above. With `SHOTS`, the path
to a folder, it also takes pictures.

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

## Events, teams and signing in

- **Review**, in Settings, is for moderators and admins only: approve an event, reject it with a
  reason, cancel or archive one, and take the last decision back. The database checks the role each
  time. Everything else for admins is on the website.
- **Discover** lists what the website lists: public events of the next 60 days, and the
  ones of the person's own teams. The last list stays on the phone for when there is no
  connection, and the page says how old it is. It can be sorted by event date or by registration
  deadline; that order is in `shared/closing.ts`, which the website uses too.
- **"I'm going"** tells the team first, and then keeps the date and its reminders on the
  phone. "Can't go" takes both back. Saving with the bookmark tells nobody.
- **A saved event follows its host.** A new time or place, or that it is cancelled, reaches
  the saved copy and its reminders the next time the app gets the list.
- **Signing in** opens the phone's browser, because Google refuses to do it inside an app's
  own page. The answer comes back through `app.eventradar.mobile://signed-in` with a code
  that only works together with a secret this phone made (PKCE). An email link therefore has
  to be opened on the same phone.
- **What stays out of backups.** The sign-in and the team's details are in a file of their
  own, `event_radar_private`, which `res/xml/backup_rules.xml` and
  `res/xml/data_extraction_rules.xml` leave out. The person's dates are still backed up.
- **On the website only:** adding an event for a team, renaming a team, removing people, and
  deleting the account. The app links there.

## Permissions

| Permission | Why |
| --- | --- |
| `POST_NOTIFICATIONS` | Show reminders on Android 13 and later |
| `SCHEDULE_EXACT_ALARM` | Deliver a reminder at the exact minute |
| `RECEIVE_BOOT_COMPLETED` | Put reminders back after the phone restarts |
| `INTERNET` | Capacitor loads the bundled page through a local web address. Events, teams and signing in come from the database, and a pasted or shared link is opened to read its details |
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

Every release is signed with one key, the file `.android/debug.keystore` in the owner's
Windows user folder. It is the key the first test builds were signed with, so phones that
had those update in place and keep their dates. **If that file is lost, nobody who has the
app can update it**, and whoever has it can sign an update, so keep a copy somewhere safe
and private, never in this repository. Google Play does not accept this key.

For each update:

1. Raise `version` in `package.json`. The Android version code follows it.
2. Build it, in Git Bash. The password of an Android test key is always `android`; what
   has to stay private is the file.

   ```
   EVENT_RADAR_KEYSTORE="$USERPROFILE/.android/debug.keystore" \
   EVENT_RADAR_KEY_ALIAS=androiddebugkey EVENT_RADAR_KEYSTORE_PASSWORD=android \
   bash scripts/build-apk.sh release
   ```
3. Install that APK on a phone and try it.
4. Publish it as a GitHub release tagged `app-v` plus the version, such as `app-v0.3.0`,
   with the APK attached. The app checks once a day and offers it.

Step 2 stops when `.env.local` does not name the database.

Going on Google Play also needs a developer account and a privacy policy.
