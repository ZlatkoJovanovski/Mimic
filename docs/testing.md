# Testing

Mimic is tested in layers, from fast and exact to slow and realistic.

| Layer                | What it checks                                                                                                                                                                            | Run with               |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Rules unit tests     | Every 5e rule as a pure function: abilities, HP, armor class, slots, rests, dice, level-up. Ten hand-checked "golden" characters are compared number for number. Coverage gate 90% / 85%. | `npm test`             |
| Database tests       | Every repository against real SQLite (better-sqlite3) with the real migrations and the real SRD data: characters, spells, inventory, encounters, notes, homebrew, backup round trips.     | `npm test`             |
| Screen tests         | Each screen rendered with React Native Testing Library, with the data layer mocked: what is shown and what a tap calls.                                                                   | `npm test`             |
| Accessibility checks | Source scan (roles and labels), a per-screen check that every control has a name and a role, contrast of both themes.                                                                     | `npm test`             |
| Translations         | `npm run i18n:check`: no untranslated text, no missing keys, same placeholders.                                                                                                           | `npm test`, CI         |
| Flow checks          | The Maestro files are well formed and only use ids and texts the app really has.                                                                                                          | `npm test`             |
| End-to-end (Maestro) | The real app on a device or emulator, driven through whole flows.                                                                                                                         | `maestro test` (below) |

Everything except the last layer runs in CI on every push (`npm run lint`, `typecheck`, `i18n:check`,
`test:cov`, `format:check`).

## End-to-end flows (Maestro)

The flows are in `.maestro/`:

| Flow                       | What it does                                                                                                                                              |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `create-character-quick`   | Quick build of a human fighter; the card, the sheet and the skills tab show the numbers.                                                                  |
| `level-up`                 | Fighter 1 to 2 with the average hit points; the list shows level 2.                                                                                       |
| `cast-spell-concentration` | Wizard adds and prepares Detect Magic, casts it (concentration banner), takes damage and gets the Constitution save prompt with its DC and a roll button. |
| `combat-round`             | Encounter with three numbered goblins, initiative, start, a full round into round 2, damage to one goblin, end with a summary.                            |
| `search-compendium`        | Search "Fireball" (spell first) and a monster by part of its name.                                                                                        |
| `backup-roundtrip`         | Create a character, restart (the app saves a daily copy), delete the character, restore it from the copy with Replace.                                    |

`subflows/create-character.yaml` is shared by the flows that need a character (inputs `NAME`, `RACE`, `CLASS`).
The share sheet and the file picker are system screens that Maestro cannot drive reliably, so the
file export and import are checked by hand (`docs/DEVICE-CHECKS.md`).

### Setting up

1. Install Maestro (https://docs.maestro.dev/getting-started/installing-maestro). It needs Java 17,
   which is already installed for the Android build. On Windows download the release zip and add
   its `bin` folder to `PATH`; check with `maestro --version`.
2. Use the Galaxy S25 over USB (Developer options > USB debugging) or an Android emulator.
   `adb devices` must list it.
3. Set the phone language to English and leave animations on their normal speed. (The flows read
   English texts. Settings > Language can also be set to English in the app.)
4. Install a build of the app. Maestro drives the installed app, so use a preview APK (task P6.2:
   `npx expo prebuild -p android --clean`, then `cd android; .\gradlew assembleRelease`, or an EAS
   preview build) and install it with `adb install`. Expo Go is not suitable: its own screens get in the way.
5. Find the package name with `adb shell pm list packages | findstr mimic` (it is set in `app.json`
   as `android.package` in task P6.1).

### Running

```bash
maestro test -e APP_ID=<android package> .maestro
```

One flow: `maestro test -e APP_ID=<android package> .maestro/combat-round.yaml`.
Each flow clears the app's data first, so they do not depend on each other. The acceptance for the
task is that the whole folder passes twice in a row.

`maestro studio` opens an inspector that shows the ids and texts Maestro sees, which helps when a
selector needs adjusting.

### Selectors

Flows use the visible text or screen reader label of a control. Where the same text appears in more
than one place (the "Combat" tab and the sheet's "Combat" tab, "Damage" on the hit point card and on
a weapon, "Level up" as a button and a title) the control has a stable `testID`, and the flow uses
`id:`:

`create-character`, `character-name`, `wizard-next`, `sheet-tab-<tab>` (overview, skills, combat,
spells, inventory, features, notes), `level-up-open`, `level-up-confirm`, `hp-amount`, `hp-damage`,
`hp-heal`, `encounter-name`, `dice-expression`, `dice-roll`, `note-title`.

When a button is renamed, the "flow checks" test fails and says which flow used the old text, so the
flows are kept in step with the app without a device.

### Status

The flows were written and checked against the app's screens, but not yet run on a device: that needs
the preview APK from task P6.2. Run them as soon as it exists, fix any selector that differs on the
real device, and record the result here.
