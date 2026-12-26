# BTG Online

BTG Online is a Vite-based web app with desktop and Capacitor mobile wrappers.

## Build

Install dependencies with `npm ci`, then run `npm run build` for the web app.
The Android project is in `android/`; build an installable debug APK with:

```sh
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

On Windows, `npm run build:desktop` creates an installer and a portable
executable in `release/`. The release workflow builds those files, an Android
debug APK, and an unsigned iOS Simulator app. Pushing a `v*` tag creates a
GitHub Release containing the artifacts. The iOS Simulator app is not an
installable iPhone/iPad package; App Store/TestFlight distribution needs
Apple signing credentials and a separate export configuration.

The native packages contain the web client, not the server. Features that
depend on `/api/*` (cloud profile sync and AI endpoints) require a separately
deployed backend and are not available from these standalone builds by
default. The Android APK is debug-signed for testing; F-Droid must build and
sign its own package from public source after its metadata review.
