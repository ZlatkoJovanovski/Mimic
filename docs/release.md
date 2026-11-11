# Release checklist

## Config

- `app.json`: name "Mimic: 5e Companion", package `org.mimic.companion` (decision D8: confirm the name is free on Play), `versionCode` 1 (EAS auto-increments for production).
- `eas.json`: profiles `development` (APK, dev client), `preview` (APK), `production` (AAB).
- Blocked permissions: storage, overlay, audio, camera, location.

## Builds

- Preview APK locally: `npx expo prebuild -p android --clean`, then `cd android; .\gradlew assembleRelease`. `android/` is gitignored.
- Production AAB: `npx eas-cli@latest build -p android --profile production` (needs an Expo account; back up the credentials).

## Airplane-mode check (release build)

1. Install the preview APK, enable airplane mode, force-stop the app.
2. First launch copies the library; create a character with the wizard.
3. Compendium search, dice, cast a spell, run a combat round, write a note.
4. Export a backup, import it, change language and theme.
5. Nothing may ask for the network or show an error.
