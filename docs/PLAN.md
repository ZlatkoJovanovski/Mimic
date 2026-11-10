# Mimic: Development Plan (docs/PLAN.md)

Status: draft v1, 2026-11-10. Owner: the student. Work is organised as small tasks, one commit each.

---

## 0. Verified baseline (what is in F:\Mimic today)

These versions were read from `package.json` and `node_modules`. Re-check them if any change.

| Package | Installed | Notes for implementers |
|---|---|---|
| expo | ~58.0.23 | RN 0.88.1, React 19.3, New Architecture only. `reactCompiler: true` and `typedRoutes: true` are already set in app.json. |
| expo-router | 58.0.30 | `expo-router/native-tabs` exists. `NativeTabs.Trigger.Icon` accepts `md="<material symbol>"` (Android) and `sf=` (iOS). Template uses PNG `src`. `expo-router/testing-library` exists (renderRouter). |
| expo-sqlite | 58.0.15 | Android build flags enable FTS4/FTS5 unless `expo.sqlite.enableFTS=false`, so FTS5 should be available in Expo Go (verify at runtime, task P1.6). Has `importDatabaseFromAssetAsync`, `SQLiteProvider assetSource`, `backupDatabaseAsync`, `serializeAsync`/`deserializeDatabaseAsync`, `expo-sqlite/kv-store`, `db.sql` tagged template. Ships a usage guide at `node_modules/expo-sqlite/skills/expo-sqlite/SKILL.md`; read it before writing database code. |
| drizzle-orm / drizzle-kit | 0.45.4 / 0.31.11 | `drizzle-orm/expo-sqlite` has `drizzle`, `migrate`, `useMigrations`, `useLiveQuery`. `drizzle-orm/better-sqlite3` and `drizzle-orm/sql-js` drivers exist (for Node-side tests and scripts). |
| expo-file-system | 58.0.13 | New object API (`File`, `Directory`, `Paths`). `File.pickFileAsync()` and `Directory.pickDirectoryAsync()` exist, so expo-document-picker is not needed. |
| zod | ^4.6.7 | Zod 4. `@hookform/resolvers` ^7 provides `zodResolver`. |
| react-hook-form | ^7.91 | With React Compiler on, use `useWatch`, not `watch()`. |
| jest / jest-expo / RNTL | 30 / 58.0.14 / 14.1 | RNTL 14 makes render and events async. Check its docs and use `await render(...)`. |
| nativewind + tailwindcss | 4.2.7 / 3.4 | Installed but not configured: there is no babel.config.js, metro.config.js, global.css or tailwind.config.js. |
| expo-av | ^16.0.8 | Deprecated and not SDK-58 aligned. Remove it. |
| @expo/ui, expo-glass-effect | present | Not needed for the MVP. Leave them unused. |
| Missing, needed | none installed | expo-crypto, expo-sharing, expo-localization, i18next, react-i18next, babel-plugin-inline-import, better-sqlite3, tsx |

**Expo Go caveat:** Expo Go from the Play Store only supports the latest SDK. When SDK 59 ships, SDK 58 projects stop opening in store Expo Go. The fallback is a local dev build (`npx expo run:android`; Android SDK and JDK 17 are already installed). This is a planned fallback, not a surprise.

---

## 1. Product

### 1.1 Goals
1. A complete digital character sheet for SRD 5.1 play that calculates everything automatically, and where every number can be tapped to show how it was computed.
2. Table tools that work fully offline: dice, spells, slots and concentration, inventory, rests and resources, a combat tracker, and notes.
3. A fast offline rules reference with SQLite FTS5 search over all SRD content plus the user's homebrew.
4. Data stays with the user: local SQLite, plain JSON export/backup, no account, no network.
5. A codebase fit for a thesis: pure, tested rules engine, ADRs, measured performance and usability.

### 1.2 MVP scope (v1.0, Play closed test, then production)
- Characters: list, quick and guided creation wizard (single class at creation), level-up including adding a multiclass, edit, duplicate, delete.
- Sheet: abilities, saves, skills (proficiency, expertise, Jack of All Trades), passives, AC, initiative, speed, HP (temp HP, death saves), hit dice, attacks, features and traits, proficiencies, languages, conditions and exhaustion, inspiration, XP.
- Spells: known/prepared, spell slots (multiclass table and Pact Magic), concentration, cast-at-level, spell DC and attack bonus.
- Inventory: SRD and custom items, quantity, equip, attune (3-item cap), containers (one level), weight, encumbrance (standard and variant), currency with conversion.
- Rests and class resources: short and long rest wizard, hit dice spending, resource trackers fed from SRD `class_specific` data plus custom trackers.
- Dice roller: notation parser, advantage/disadvantage, history, rolls launched from the sheet.
- Combat tracker: initiative order, rounds and turns, HP and conditions per combatant, SRD monsters and characters as combatants.
- Journal: notes tied to a character or a campaign, markdown-lite, FTS search.
- Compendium: browse and search spells, equipment, magic items, monsters, conditions, rules, classes, races and features.
- Homebrew (minimal): custom items, spells, features and modifiers. Custom background.
- Backup: full JSON export/import, single-character share, automatic rotating local backups.
- Settings: theme (system/light/dark), encumbrance variant, coin weight, average vs rolled HP, about and attribution, open-source licenses.
- Accessibility: TalkBack labels, font scaling, 48dp targets, AA contrast. i18n-ready: all UI strings in en.json, plus one second locale (D5).

### 1.3 Later (post-MVP, Phase 7+)
Combat Mode glance view, the rules oracle (search first, optional on-device LLM), live party sync (PocketBase), voice commands (whisper.rn), session recap, DM encounter tools, PDF/print sheet, iOS store build, F-Droid.

### 1.4 Non-goals (explicit)
- No non-SRD content: no PHB subclasses, races or backgrounds, no D&D Beyond or Foundry import, no "D&D" trademarks in name, icon or listing.
- No 2024/SRD 5.2 rules in v1 (unless D2 changes this).
- No accounts, cloud, analytics, ads or crash-reporting SDKs in the MVP.
- No web target (expo-sqlite on web needs COOP/COEP setup; not worth it).
- No full virtual tabletop, maps or tokens.
- No automation of every feature's mechanics. Only a curated effect registry; everything else is descriptive text plus manual modifiers.
- No translation of SRD content. UI strings only.

---

## 2. Architecture

### 2.1 Key decisions (each one becomes an ADR in docs/adr/)
| ADR | Decision | Why |
|---|---|---|
| 001 | Two SQLite files: `srd.db` (read-only, prebuilt, shipped as an asset) and `mimic.db` (user data, Drizzle migrations). | The SRD can be replaced wholesale on update without touching user data. No seeding at first run, so cold start is instant. |
| 002 | User data references SRD content by its stable 5e-database `index` slug in the string form `ContentRef`: `"srd:fireball"` or `"hb:<uuid>"`. Never by numeric id. | Survives SRD rebuilds. Homebrew and SRD share one reference type. |
| 003 | UUID v4 text primary keys plus `updated_at` (ms) on every user table, and `deleted_at` tombstones on top-level entities. | Merge-safe import and future PocketBase sync with no schema rewrite. |
| 004 | The rules engine is pure TS in `src/rules`. No imports of react, react-native, expo-*, @/db, or @/stores (enforced by ESLint `no-restricted-imports`). | Testable, and makes a clean thesis chapter. |
| 005 | Derived values are never stored. Store inputs and choices; compute the sheet with `deriveCharacter(snapshot, lookups)`. | No stale data. One source of truth. |
| 006 | Server state goes through TanStack Query wrapping repository functions, with explicit invalidation. Zustand is only for ephemeral UI state, wizard drafts and settings. No `useLiveQuery`. | One data pattern for contributors to copy. Optimistic updates for HP taps. |
| 007 | Styling uses StyleSheet plus theme tokens via `useTheme()`. NativeWind is removed (D1). | Removes babel/metro/css config risk on RN 0.88 + Reanimated 4 + React Compiler. Plain StyleSheet means fewer surprises. |
| 008 | Icons: `expo-symbols` `SymbolView` with Material Symbols on Android, and NativeTabs `md=` icons. | No icon-font dependency. Native look. |
| 009 | SRD source: 5e-bits/5e-database JSON, vendored at a pinned commit into `data/5e-database/`, normalized by pure functions, built into `assets/db/srd.db` by `scripts/srd/build-srd.ts` (tsx + better-sqlite3). `srd.db` is committed (D6). | Reproducible, offline builds. The app does not need the script at runtime. |
| 010 | Backups are versioned JSON (`.mimic.json`) validated by Zod, not raw DB files. | Portable, diffable, survives schema changes, and is the same format future sync uses. |
| 011 | Node-side DB tests use better-sqlite3 + `drizzle-orm/better-sqlite3`, running the same generated SQL migrations as the device. | Real SQL (including FTS5) in Jest without a device. |

### 2.2 Folder structure
```
assets/db/srd.db                 generated, committed
data/5e-database/                vendored JSON (pinned commit) + LICENSE + SOURCE.md
drizzle/user/                    drizzle-kit output (SQL + meta + migrations.js), never hand-edited
drizzle/srd/                     drizzle-kit output for the srd schema (used only by the build script)
scripts/srd/build-srd.ts         builds assets/db/srd.db
.maestro/                        E2E flows
docs/ PLAN.md ARCHITECTURE.md PROGRESS.md adr/NNN-*.md thesis/
src/
  app/                           routes only (see 2.6)
  components/ui/                 primitives: Text, Button, IconButton, Card, ListItem, Stepper, Chip,
                                 SegmentedControl, TextField, Sheet, EmptyState, Screen, Markdown
  features/<feature>/            components/, hooks/ (TanStack hooks), keys.ts, schema.ts (Zod forms)
     characters/ creation/ sheet/ spells/ inventory/ combat/ dice/ journal/ compendium/ homebrew/ backup/ settings/
  rules/                         pure 5e logic + *.test.ts (abilities.ts already exists)
     dice/ character/ spells/ combat/ effects/
  domain/                        shared TS types + Zod schemas (Character, InventoryItem, ContentRef, Backup)
  db/
     user/schema.ts client.ts repos/*.ts
     srd/schema.ts client.ts ensure-srd.ts repos/*.ts search.ts
     DatabaseGate.tsx            open + migrate + ensure SRD before rendering children
  data/srd-normalize/*.ts        pure 5e-database JSON -> normalized rows (used by build script, tested)
  data/srd-version.ts            export const SRD_DB_VERSION = 1
  stores/                        zustand: settings.ts, dice-tray.ts, creation-draft.ts
  theme/                         tokens.ts ThemeProvider.tsx use-theme.ts
  i18n/                          index.ts locales/en.json locales/<second>.json
  test/                          db.ts (createTestUserDb, createTestSrdDb), fixtures/, render.tsx
```
Delete the template's `src/constants`, `src/hooks`, `explore.tsx`, `hint-row`, `external-link`, `collapsible`, `animated-icon` and `scripts/reset-project.js` in P0.1. Move anything reused into `theme/` or `components/ui/`.

### 2.3 Data model

**srd.db** (built by the script. Every content table has `index TEXT PK`, `name TEXT NOT NULL`, `data TEXT NOT NULL` holding the raw 5e-database JSON, plus the normalized columns listed):
- `srd_meta(key PK, value)`: srd_version, source_commit, built_at, counts JSON.
- `ability_scores`, `skills(ability)`, `conditions(desc)`, `damage_types`, `magic_schools`, `languages(type)`, `proficiencies(type, ref_index)`, `weapon_properties`, `alignments`.
- `races(speed, size, ability_bonuses JSON, ability_bonus_choice JSON, language_choice JSON, trait_indexes JSON)`, `subraces(race_index, ability_bonuses JSON, trait_indexes JSON)`, `traits(desc, race_indexes JSON)`.
- `classes(hit_die, saving_throws JSON, proficiency_indexes JSON, proficiency_choices JSON (normalized Choice[]), spellcasting_ability, starting_equipment JSON, multiclass_prereqs JSON)`, `subclasses(class_index)`.
- `class_levels(id PK "<class>-<level>" or "<class>-<subclass>-<level>", class_index, subclass_index NULL, level, prof_bonus, feature_indexes JSON, spell_slots JSON [9], cantrips_known, spells_known, class_specific JSON, ability_score_bonuses)`.
- `features(class_index, subclass_index, level, desc, choice JSON (normalized))`.
- `backgrounds`, `feats` (the SRD has one of each).
- `spells(level, school, casting_time, range, duration, concentration INT, ritual INT, components, material, desc, higher_level, damage JSON, dc JSON, class_indexes JSON, subclass_indexes JSON)`, plus `spell_classes(spell_index, class_index)` for filtering.
- `equipment(category, weight, cost_cp INT, weapon JSON, armor JSON, properties JSON)` and `equipment_categories`.
- `magic_items(rarity, requires_attunement INT, desc)`.
- `monsters(cr REAL, xp, type, size, ac, hp, hp_dice, speed JSON, stats JSON)`.
- `rule_sections(rule_index, desc)`.
- `srd_search` FTS5 table `(kind UNINDEXED, ref UNINDEXED, name, body)`, `tokenize='unicode61 remove_diacritics 2'`, `prefix='2 3'`. Created by raw SQL in the build script (drizzle-kit cannot create virtual tables).

**mimic.db** (Drizzle `src/db/user/schema.ts`). Every table has `id TEXT PK (uuid)`, `created_at`, `updated_at` (INTEGER ms):
- `campaigns(name, description, deleted_at)`.
- `characters(campaign_id FK NULL, name, race_ref, subrace_ref NULL, background_ref NULL, custom_background JSON NULL, alignment, xp, str, dex, con, int, wis, cha (base, before racial bonuses), ability_method, hp_current, hp_temp, hp_max_override NULL, death_success, death_fail, inspiration INT, exhaustion INT, concentration_spell_ref NULL, cp, sp, ep, gp, pp, portrait_uri NULL, appearance_notes, deleted_at)`.
- `character_classes(character_id FK cascade, class_ref, subclass_ref NULL, level, ordinal (0 = starting class), hp_rolls JSON number[], hit_dice_used INT)`.
- `character_choices(character_id FK, key TEXT, value JSON, UNIQUE(character_id, key))`. Keys are deterministic, e.g. `race:half-elf:ability`, `class:fighter:1:fighting-style`, `class:rogue:1:expertise`, `level:fighter:4:asi`.
- `character_proficiencies(character_id, kind ENUM skill|save|tool|armor|weapon|language|instrument, ref, level ENUM proficient|expertise, source ENUM race|class|background|feat|custom)`. Stores only choice-derived and custom rows; fixed ones are derived from the SRD.
- `modifiers(character_id, target TEXT e.g. ac|save:dex|skill:stealth|speed|hp_max|initiative|attack|damage|spell_dc|spell_attack|ability:str, op ENUM add|set|min, value INT, source_label, source_ref NULL (item or feature id), active INT)`.
- `character_spells(character_id, spell_ref, class_ref, prepared INT, always_prepared INT, notes)`.
- `spell_slot_usage(character_id, kind ENUM standard|pact, slot_level 1-9, used INT, PK(character_id, kind, slot_level))`.
- `resources(character_id, key, name, max_override NULL, current, reset_on ENUM short|long|dawn|manual, source_ref NULL, sort)`.
- `character_conditions(character_id, condition_ref, note, PK(character_id, condition_ref))`.
- `inventory_items(character_id, item_ref NULL, custom_name NULL, quantity, weight_each_override NULL, equipped INT, attuned INT, container_id FK self NULL, notes, sort)`.
- `homebrew(kind ENUM item|spell|feature|monster|condition, name, data JSON (Zod-validated per kind, same shape as the normalized SRD rows), deleted_at)`, plus `homebrew_search` FTS5 table.
- `notes(character_id NULL, campaign_id NULL, title, body, tags JSON, session_date NULL, pinned INT, deleted_at)`, plus `notes_fts` FTS5 table (external content) with insert/update/delete triggers in a hand-appended custom migration (`drizzle-kit generate --custom`).
- `encounters(campaign_id NULL, name, round, turn_index, status ENUM setup|active|ended)`.
- `combatants(encounter_id FK cascade, kind ENUM character|monster|custom, ref NULL, name, initiative REAL, init_bonus, hp_current, hp_max, hp_temp, ac, conditions JSON, hidden INT, sort)`.
- `roll_history(expression, label, result JSON, total, character_id NULL)`. Capped to the latest 500 on insert.
- `activity_log(character_id NULL, encounter_id NULL, type, payload JSON)`. Written by combat, rest and spell-cast actions; feeds the post-MVP session recap.
- Settings live in `expo-sqlite/kv-store` (a Zustand persist adapter), not in tables.

### 2.4 SRD bundling, seeding and migration
- **Build (dev machine):** `npm run srd:build` runs `tsx scripts/srd/build-srd.ts` in these steps:
  1. Apply `drizzle/srd` migrations to a temporary better-sqlite3 file.
  2. Load the vendored JSON.
  3. Normalize with `src/data/srd-normalize/*`.
  4. Insert in one transaction.
  5. Build `srd_search`.
  6. Write `srd_meta`.
  7. Set `journal_mode=DELETE`, then `VACUUM`.
  8. Write `assets/db/srd.db`.
  9. Assert counts (for example spells > 300, monsters > 300, classes = 12, conditions = 15) and exit non-zero on failure.
- **Device:** `ensureSrd()` runs in `DatabaseGate`. It opens `srd.db`, reads `srd_meta.srd_version`, and if the file or row is missing, or the version is below `SRD_DB_VERSION`, it closes the DB and calls `importDatabaseFromAssetAsync('srd.db', { assetId: require('@/assets/db/srd.db'), forceOverwrite: true })`, then reopens. Metro needs `assetExts.push('db')`.
- **User migrations:** `drizzle-kit generate` (driver `expo`) produces `drizzle/user/migrations.js`. `useMigrations(userDb, migrations)` runs in `DatabaseGate`. Babel needs `inline-import` for `.sql`; Metro needs `sourceExts.push('sql')`. Before applying any pending migration on an existing DB, write an automatic JSON backup (P5.4).
- **Upgrade safety:** SRD content may drop or rename an index between builds. The `ContentRef` resolver returns `{missing: true}` and the UI shows "Unknown SRD item (fireball)" instead of crashing.

### 2.5 State management
- **Repositories** (`src/db/*/repos`) are plain async functions `(db, args) => domain object`. No React. Unit tested against better-sqlite3.
- **Query hooks** (`src/features/x/hooks`) wrap repos in `useQuery`/`useMutation`. Keys come from a factory (`characterKeys.detail(id)`). SRD queries use `staleTime: Infinity`. Mutations invalidate exact keys. HP, slot and resource taps use optimistic `setQueryData`.
- **Sheet data:** `useCharacterSheet(id)` loads the aggregate (character + classes + choices + profs + modifiers + inventory + spells + slots + resources + conditions), loads the SRD records it references (batched `WHERE index IN`), builds `SrdLookups` Maps, and calls `deriveCharacter`. Everything returns a `DerivedSheet` in which each number is `{ value, breakdown: {label, value}[] }`.
- **Zustand stores:** `settings` (persisted to kv-store), `creationDraft` (persisted, so the wizard survives app kill), `diceTray` (ephemeral).
- **Forms:** React Hook Form + `zodResolver`. Zod schemas live in `features/x/schema.ts` and reuse `src/domain` schemas.

### 2.6 Navigation map (Expo Router, typed routes)
```
_layout.tsx            GestureHandlerRootView > ThemeProvider > DatabaseGate > QueryClientProvider > I18n > Slot
(tabs)/_layout.tsx     NativeTabs: Characters | Combat | Dice | Compendium | More
(tabs)/characters/_layout.tsx  Stack
  index                       list (+ FAB "New")
  new/_layout.tsx (modal stack) index(basics+mode) race class abilities background skills equipment spells review
  [id]/index                  sheet, ?tab=overview|skills|combat|spells|inventory|features|notes
  [id]/edit  [id]/level-up  [id]/rest  [id]/spells/add  [id]/inventory/add  [id]/modifiers
(tabs)/combat/_layout.tsx     index (encounters) · [encounterId] (tracker) · [encounterId]/add
(tabs)/dice/index             roller + history
(tabs)/compendium/_layout.tsx index (search + categories) · [kind]/index · [kind]/[ref]
(tabs)/more/_layout.tsx       index · journal/index · journal/[noteId] · homebrew/index · homebrew/[kind]/[id]
                              backup · settings · about · licenses
```
The sheet uses an in-screen `SegmentedControl` (horizontal scroll) driven by the `tab` search param. There are no nested top tabs, so no pager-view dependency.

### 2.7 Theming
- `src/theme/tokens.ts`: `colors.light` / `colors.dark` (surface, surfaceAlt, text, textMuted, primary (deep crimson), accent (gold), success, danger, warning, border, plus hp, slot, concentration semantic colors), `space` (a 4-pt scale), `radius`, `type` (display/title/body/label/mono sizes), `hitSlop`, and `minTouch = 48`.
- `ThemeProvider` resolves the system, light or dark setting and also feeds Expo Router's `ThemeProvider` (`DarkTheme`/`DefaultTheme` merged with the tokens).
- Styles use `const styles = useStyles(theme => StyleSheet.create(...))`.
- Fonts: system fonts for the MVP. An optional OFL display font later.

### 2.8 Rules engine (src/rules)
- Modules: `abilities` (exists), `proficiency`, `skills` (skill-to-ability constants), `point-buy`, `hp` (average/rolled, CON, modifiers), `armor-class` (none / light / medium (max dex 2) / heavy, shield, Unarmored Defense for barbarian and monk, Draconic Resilience, `set` and `min` modifiers), `attacks` (finesse, ranged, proficiency by category, versatile), `spellcasting` (DC, attack bonus, prepared count, multiclass caster level: full/half/third with rounding rules; Pact Magic kept separate), `slots`, `rests` (`shortRest(state, spend)` and `longRest(state)` return patches), `encumbrance`, `currency` (convert, total in cp, make change), `concentration` (DC = max(10, floor(dmg/2))), `death-saves` (nat 20 / nat 1 / damage at 0), `xp`, `exhaustion`, `multiclass` (prerequisites, proficiencies gained), `combat` (initiative sort with tiebreak by DEX then a random key, turn advance, round count), `dice/` (parser, roller with an injectable RNG), `effects/registry.ts` (SRD feature or trait index → modifiers or flags: dwarven-toughness, unarmored-defense-*, fighting-style-defense/archery/dueling, jack-of-all-trades, remarkable-athlete, draconic-resilience, expertise, and so on), and `character/derive.ts`.
- Modifier application order: base → `set` (highest wins) → `add` (sum) → `min` (floor). Documented and tested.
- Tests: table-driven unit tests per module, plus **golden characters**: 8–10 reference characters in `src/test/fixtures/golden/*.json` with hand-verified expected sheets (single class 1, 5, 11, 20; a multiclass caster; a warlock/sorcerer pact combo; a monk; a barbarian; a heavy-armor fighter with Defense). Coverage gate on `src/rules/**`: 95% lines, 90% branches.

### 2.9 Homebrew and custom content
- One `homebrew` table. `data` uses the same normalized shape as the SRD row of that kind, validated by `src/domain/homebrew.ts` (a Zod discriminated union on `kind`).
- `ContentRef` resolution goes through `resolveRef(ref)`: `srd:` → srd repo, `hb:` → homebrew repo. Lists merge both and show a "Homebrew" badge.
- Mechanics: homebrew items and features may carry `modifiers[]` templates. Equipping or attuning an item, or adding a feature, materializes them as `modifiers` rows with `source_ref`, and removing the item removes them.
- Custom background (name, 2 skills, tools, languages, feature text) is stored inline in `characters.custom_background`. This matters because SRD 5.1 has only Acolyte, one feat and one subclass per class, so custom entry paths are part of the core UX.

### 2.10 Offline-first, backup and export
- No network code in the MVP. Everything works in airplane mode, and P6.1 verifies this.
- **Backup format:**
  ```
  { format: "mimic-backup", formatVersion: 1, appVersion, userSchema: "<last drizzle tag>", srdVersion,
    exportedAt, scope: "full" | "character", data: { campaigns, characters, characterClasses, ... } }
  ```
  - Import pipeline: Zod validation, then a `formatVersion` upgrader chain (`src/features/backup/upgrade.ts`, pure, tested).
  - Two import modes: **Merge** (newer `updated_at` wins per row, tombstones respected) and **Replace all** (confirm twice).
  - Single-character export uses the same format with `scope: "character"`. On import, the user can choose new IDs to duplicate the character.
- Files are written with expo-file-system `File` in `Paths.document/backups`, shared with `expo-sharing`, and picked with `File.pickFileAsync`.
- Auto-backup: when the app goes to the background, at most once per 24 h, and before any migration. Keeps 7 rotating files.
- Android Auto Backup (allowBackup default) also covers app data. Mention it in the privacy policy.

---

## 3. Contributor workflow (also at the top of PROGRESS.md)
1. Read docs/ARCHITECTURE.md and your task section in docs/PLAN.md. For any Expo API, read `https://docs.expo.dev/versions/v58.0.0/` for that module. For SQLite, also read `node_modules/expo-sqlite/skills/expo-sqlite/SKILL.md`.
2. Touch only the files listed, plus tests and `src/i18n/locales/en.json`. If more are needed, say why in the commit body.
3. Install packages with `npx expo install <pkg>` (dev tools: `npm i -D`). Never edit `android/`, `ios/` or `drizzle/*` output by hand.
4. Done means `npm run lint; npm run typecheck; npm test` are green, the acceptance criteria are met and checked in Expo Go on the S25 if the task touches UI, PROGRESS.md is ticked, and there is one commit `feat(P3.4): ...`.
5. Never add text that is not from the SRD (spell or monster descriptions, PHB options). UI copy is your own.


---

## 4. Phases and tasks

### Phase 0: Foundation (about 1.5 weeks)
Goal: clean scaffold, tooling, CI, theme and nav shell, i18n. Risks: config churn (babel/metro), React Compiler oddities.

**P0.1 Dependency cleanup and template removal**
- Files: package.json, app.json, src/app/*, src/components/*, src/constants, src/hooks, scripts/.
- Do:
  - Uninstall expo-av, nativewind and tailwindcss.
  - `npx expo install expo-crypto expo-sharing expo-localization`.
  - `npm i i18next react-i18next`.
  - `npm i -D babel-plugin-inline-import better-sqlite3 @types/better-sqlite3 tsx`.
  - Delete the template screens and components and the reset-project script. Leave a placeholder `src/app/index.tsx`.
  - Remove `web.output: "server"`.
- Accept: `npx expo-doctor` has no errors; the app opens in Expo Go to a placeholder; lint, typecheck and test are green.
- Tests: the existing abilities tests still pass.

**P0.2 Build config: babel, metro, drizzle-kit, jest, eslint**
- Files: babel.config.js (`babel-preset-expo` plus `["inline-import", {extensions: [".sql"]}]`), metro.config.js (`getDefaultConfig`, sourceExts + `sql`, assetExts + `db`), drizzle.config.ts (dialect sqlite, driver expo, schema `src/db/user/schema.ts`, out `drizzle/user`), drizzle.srd.config.ts (out `drizzle/srd`, no driver), jest.config.js (preset jest-expo, setupFiles, coverage thresholds for src/rules, `transformIgnorePatterns` incl. drizzle-orm if needed), eslint.config.js (restrict imports in `src/rules/**` and `src/domain/**`), package.json scripts (`db:generate`, `db:generate:srd`, `srd:build`, `test:cov`, `format:check`).
- Accept: `npx expo start -c` bundles; `npm run test:cov` enforces the threshold; an import of `react` inside src/rules fails lint.
- Tests: a lint fixture is not needed; verify by temporarily adding the import, then revert.

**P0.3 CI**
- File: .github/workflows/ci.yml (ubuntu, Node LTS, `npm ci`, lint, typecheck, `test:cov`, `format:check`).
- Accept: green on push. better-sqlite3 installs on ubuntu.

**P0.4 Docs skeleton**
- Files: docs/ARCHITECTURE.md (copy section 2), docs/adr/000-template.md, ADRs 001–011 (one paragraph each: context, decision, consequences), docs/PROGRESS.md (task checklist plus the protocol).
- Accept: the files exist and every link resolves.

**P0.5 Theme tokens and provider**
- Files: src/theme/{tokens.ts, ThemeProvider.tsx, use-theme.ts, use-styles.ts}, src/stores/settings.ts (Zustand + persist via `expo-sqlite/kv-store` createJSONStorage; fields colorScheme, encumbranceVariant, coinWeight, hpMethod), src/app/_layout.tsx.
- Accept: the theme toggles live; the setting persists across a restart.
- Tests: `use-styles` returns different colors per scheme; the settings store has defaults (mock kv-store).

**P0.6 UI primitives**
- Files: src/components/ui/{Text, Button, IconButton (SymbolView, required `accessibilityLabel` prop type), Card, ListItem, Stepper, Chip, SegmentedControl, TextField (RHF `Controller` wrapper), EmptyState, Screen (safe area + scroll), Sheet (Modal-based)}.tsx, src/test/render.tsx (providers wrapper).
- Accept: a dev-only screen `src/app/dev/ui.tsx` shows all of them in light and dark.
- Tests: RNTL tests for Stepper (min/max clamp, a11y increment/decrement actions), SegmentedControl (selection, `accessibilityState`), and Button (disabled).

**P0.7 i18n scaffold**
- Files: src/i18n/index.ts (i18next init, expo-localization `getLocales()`, fallback en), locales/en.json, a `useT` re-export.
- Accept: the placeholder strings come from en.json.
- Tests: missing key falls back to en.

**P0.8 Navigation shell**
- Files: src/app/(tabs)/_layout.tsx (NativeTabs with 5 triggers and `md` icons: person, swords, casino, menu_book, more_horiz; check the `md` prop in the SDK 58 native-tabs docs), a Stack `_layout` and placeholder `index` per tab, and the More sub-screens as placeholders.
- Accept: all routes in 2.6 reachable; typed routes compile; Android back works.
- Tests: `expo-router/testing-library` renderRouter smoke test that every tab renders.

DoD Phase 0: CI green, app shell navigable on the S25, ADRs written.

### Phase 1: Data layer and SRD import (about 3 weeks)
Goal: `srd.db` built and shipped; user DB migrated; repos tested. Risks: 5e-database schema quirks, FTS5 availability, better-sqlite3 on Windows (fallback: sql.js via `drizzle-orm/sql-js`, which needs a check for FTS5 support).

**P1.1 Vendor 5e-database**
- Files: data/5e-database/** (2014/en JSON only), data/5e-database/LICENSE, SOURCE.md (repo URL, commit SHA, date, CC-BY note).
- Do: download the release or commit (user approves the download), copy only the `5e-SRD-*.json` files.
- Accept: the files are present and SOURCE.md is filled in.

**P1.1b Vendor Open5e open content**
- Files: data/open5e/** (only documents that publishers released under an open licence: CC-BY, OGL 1.0a or ORC), data/open5e/SOURCE.md with per-document licence, publisher, source URL, commit/date, and attribution text.
- Do: download the Open5e API data for the open documents (user approves the download). Exclude anything without a clear open licence. Add an `source` column ("srd", "open5e:<document>") to content tables so each row carries its origin and licence for the Licenses screen.
- Accept: every vendored document has a licence entry; the normalizers in P1.3 handle both sources; the Licenses and attribution screen lists each document (P6.x). OGL 1.0a content is data only and kept separate from the GPL-licensed code.
- Risk: Open5e field shapes differ from 5e-database; normalize into the same schema and keep unit tests per source.

**P1.2 SRD Drizzle schema**
- Files: src/db/srd/schema.ts (tables in 2.3), `npm run db:generate:srd` → drizzle/srd.
- Accept: the generated SQL creates all tables and indexes on `class_levels(class_index, level)`, `spells(level)`, `spell_classes(class_index)`, `monsters(cr)`, `equipment(category)`.

**P1.3 Normalizers**
- Files: src/data/srd-normalize/{choices.ts, classes.ts, class-levels.ts, races.ts, spells.ts, equipment.ts, monsters.ts, rules.ts, search-text.ts}, src/domain/srd.ts (row types), src/test/fixtures/srd/ (a handful of raw JSON objects copied from the vendored files).
- Do:
  - Flatten 5e-database `options_array` / `option_set` / nested `choice` into `Choice {id, choose, options: {ref, label}[]}`; skip unsupported nested shapes with a `warnings[]` output.
  - Convert cost to cp.
  - Join description arrays with `\n\n`.
- Accept: every normalizer is pure and typed; there are no `any`.
- Tests: one test per normalizer on fixtures, including the fighter skill choices, the half-elf ability choice, wizard spell slots at level 5, a monster speed object, and cost conversion.

**P1.4 build-srd script**
- Files: scripts/srd/build-srd.ts, src/data/srd-version.ts, assets/db/srd.db.
- Do: the steps in 2.4. Build `srd_search` from `search-text.ts`. Log counts and warnings.
- Accept: `npm run srd:build` is deterministic in content; the asset is under 15 MB; it fails non-zero if counts are below thresholds; FTS5 `MATCH 'fire*'` returns Fireball inside the script's self-check.
- Tests: a Jest node test (`@jest-environment node`) opens the built file and asserts counts and `srd_meta`.

**P1.5 User schema and first migration**
- Files: src/db/user/schema.ts (all tables in 2.3, FK cascade, indexes on every `character_id`, `notes(campaign_id)`, `combatants(encounter_id)`), drizzle/user/* generated, a custom migration for `notes_fts` + triggers and `homebrew_search`, src/domain/ids.ts (`newId()` via expo-crypto `randomUUID`, injectable for tests), src/domain/content-ref.ts (parse/format plus a Zod schema).
- Accept: `db:generate` is clean; the migration runs in better-sqlite3.
- Tests: src/test/db.ts `createTestUserDb()` runs the migrations; FK cascade deletes classes when a character is deleted; the notes_fts trigger indexes an inserted note.

**P1.6 Device clients and DatabaseGate**
- Files: src/db/user/client.ts (`openDatabaseSync('mimic.db', {enableChangeListener: false})`, `PRAGMA journal_mode=WAL; foreign_keys=ON`, `drizzle(expo, {schema})`), src/db/srd/client.ts + ensure-srd.ts, src/db/DatabaseGate.tsx (keeps the splash until ready, error screen with a retry button), src/app/_layout.tsx.
- Do: at startup log `SELECT sqlite_compileoption_used('ENABLE_FTS5')` and the SRD version in dev.
- Accept: fresh install in Expo Go shows the shell; bumping `SRD_DB_VERSION` re-imports the asset; FTS5 reports 1. **If FTS5 reports 0 in Expo Go, stop and record it in an ADR. Fallback: a LIKE search until the dev build.**
- Tests: ensure-srd decision logic extracted as a pure `needsSrdImport(meta, bundled)` and unit tested.

**P1.7 SRD repositories**
- Files: src/db/srd/repos/{spells, classes, races, equipment, magic-items, monsters, conditions, rules, features}.ts, src/db/srd/lookups.ts (`loadLookups(refs)` → Maps).
- Accept: list functions with filters (spells by class, level, school, concentration, ritual), `getByIndex`, `getMany(indexes)`.
- Tests: against `createTestSrdDb()` (the built asset copied to a temp file).

**P1.8 User repositories, part 1**
- Files: src/db/user/repos/{characters.ts (create aggregate in a transaction, getAggregate, list with class summary, update patch, softDelete, duplicate), campaigns.ts}, src/domain/character.ts (aggregate types + Zod).
- Accept: `updated_at` is set automatically on every write via a repo helper `touch()`.
- Tests: create, get, update, duplicate (new IDs, same content), soft delete hides the character from the list.

**P1.9 TanStack Query setup**
- Files: src/app/_layout.tsx (QueryClientProvider, defaults: `retry: 0`, `refetchOnWindowFocus: false`), src/features/characters/{keys.ts, hooks/use-characters.ts}, src/features/compendium/hooks/use-srd.ts.
- Accept: the Characters placeholder lists DB rows.
- Tests: a hook test with a mocked repo.

DoD Phase 1: srd.db in the app, both DBs open on the S25, repos green, FTS5 confirmed.

### Phase 2: Compendium and rules reference with FTS5 (about 2 weeks)
Goal: the first useful feature, which also validates the SRD data. Risks: FTS query syntax injection; markdown tables in rules text.

**P2.1 Markdown-lite renderer**
- Files: src/components/ui/Markdown.tsx, src/components/ui/markdown-parse.ts (pure: paragraphs, `#`/`##`/`###`, `**b**`, `*i*`, `-` lists, pipe tables).
- Accept: renders the SRD rule sections and spell descriptions legibly; tables scroll horizontally.
- Tests: parser unit tests (table, nested emphasis, plain text).

**P2.2 Search query builder and service**
- Files: src/db/srd/search.ts, src/rules-free helper src/features/compendium/fts-query.ts (pure).
- Do:
  - Tokenize the user input and drop FTS operators and quotes.
  - Build `"tok"*` for each token joined with AND.
  - Rank with `bm25(srd_search, 10.0, 1.0)`.
  - Add a `snippet()` with highlight markers, a kind filter, and limit 50.
  - Merge with `homebrew_search` from the user DB.
  - On an empty or unsupported query return [].
- Accept: "fire ball", "fireb", "concentr" and `wizard"` (stray quote) all work without SQL errors; under 50 ms on the S25 (log it).
- Tests: fts-query pure tests; search tests against the built srd.db (Fireball first for "fireball"; the Grappled condition found).

**P2.3 Compendium home and search screen**
- Files: src/app/(tabs)/compendium/index.tsx, features/compendium/components/{SearchBar, ResultRow, CategoryGrid}.
- Accept: debounced (150 ms) search with highlighted snippets; the category grid links to lists.
- Tests: RNTL with a mocked search hook; typing shows the results.

**P2.4 Category lists with filters**
- Files: compendium/[kind]/index.tsx, features/compendium/components/{SpellFilters, MonsterFilters}.
- Accept: spells filter by class, level, school, concentration and ritual; monsters by CR range and type; equipment by category.
- Tests: the filter state reducer (pure) is tested.

**P2.5 Detail screens per kind**
- Files: compendium/[kind]/[ref].tsx, features/compendium/components/{SpellDetail, MonsterStatBlock, ItemDetail, RuleDetail, ClassDetail}.
- Accept: every SRD entity opens; the monster stat block shows ability modifiers via `abilityModifier`.
- Tests: a snapshot-free RNTL test that renders the Fireball fixture with level, school and concentration text.

**P2.6 Attribution and About screens**
- Files: more/about.tsx, more/licenses.tsx, src/features/settings/legal.ts.
- Content:
  - The exact CC-BY 4.0 SRD 5.1 attribution statement from the SRD 5.1 CC release ("This work includes material taken from the System Reference Document 5.1 ... by Wizards of the Coast LLC ... licensed under CC-BY-4.0").
  - The 5e-database MIT credit.
  - The unofficial / not-affiliated disclaimer.
  - Open-source license list (generate with `npx license-checker --json` into `src/features/settings/licenses.json` at release).
- Accept: reachable from More, and from the compendium footer.

DoD Phase 2: all SRD content browsable and searchable offline; attribution in place.

### Phase 3: Characters, creation wizard and sheet (about 5 weeks)
Goal: the core product. Risks: rules complexity, choice parsing, scope creep in automation. Rule: if a feature is not in the effects registry, it shows text only.

**P3.1 Rules: core derivations**
- Files: src/rules/{proficiency, skills, saves, point-buy, hp, armor-class, encumbrance, currency, xp}.ts + tests.
- Accept: functions match section 2.8 and every result carries a `breakdown`.
- Tests: table-driven, including medium armor dex cap 2, Unarmored Defense not applying with a shield (monk), point-buy 27 points with scores 8–15 only, and average HP rounding.

**P3.2 Rules: modifiers and effects registry**
- Files: src/rules/effects/{registry.ts, apply.ts}, src/rules/modifiers.ts + tests.
- Accept: the application order from 2.8; the registry covers the listed SRD indexes (verify the index slugs against the vendored data).
- Tests: Defense fighting style +1 AC only while wearing armor; dwarven toughness +1 HP per level; Jack of All Trades half proficiency rounded down, applied only to non-proficient checks.

**P3.3 Rules: deriveCharacter and golden characters**
- Files: src/rules/character/{types.ts (CharacterSnapshot, SrdLookups, DerivedSheet), derive.ts}, src/test/fixtures/golden/*.json, derive.test.ts.
- Accept: deterministic; no I/O; saving-throw proficiencies come only from the first class.
- Tests: golden characters (at least 5 in this task, 10 by P4.3) with every field compared.

**P3.4 Character list**
- Files: (tabs)/characters/index.tsx, features/characters/components/CharacterCard.tsx.
- Accept: name, race, class/level summary and HP bar; long-press menu with duplicate, export (stub) and delete (confirm, soft delete with a 5 s undo snackbar); empty state with CTA.
- Tests: RNTL list renders with a mocked hook; delete calls the mutation.

**P3.5 Creation draft store and schemas**
- Files: src/stores/creation-draft.ts (persisted), features/creation/schema.ts (a Zod schema per step), features/creation/commit.ts (draft → aggregate create in one transaction).
- Accept: the draft survives an app kill; `commit` validates the full schema.
- Tests: schema validation per step; commit produces the expected aggregate (choices keys, proficiencies).

**P3.6 Wizard: basics, race and class**
- Files: characters/new/{_layout, index, race, class}.tsx, features/creation/components/{ChoicePicker (generic Choice UI), OptionCard}.
- Accept:
  - Quick mode (name + race + class → standard array auto-assigned by a class priority table in src/rules/quick-build.ts → Review) works.
  - Guided mode shows race traits and class proficiency choices through ChoicePicker.
  - SRD level-1 subclasses (Life Domain, Draconic Bloodline, Fiend) prompt at class selection.
- Tests: ChoicePicker enforces `choose` N; quick-build tested in rules.

**P3.7 Wizard: abilities and background**
- Files: new/{abilities, background}.tsx, features/creation/components/{PointBuy, StandardArray, RolledScores (uses the dice engine if done, else a local 4d6-drop-lowest in rules)}.
- Accept: three methods; racial bonuses previewed; Custom background form with name, 2 skills, tools, languages and feature text.
- Tests: the point-buy UI disables + at the budget; a duplicate skill from background vs class prompts a replacement choice (rules helper).

**P3.8 Wizard: skills, equipment, spells and review**
- Files: new/{skills, equipment, spells, review}.tsx.
- Accept:
  - Equipment offers either the class fixed starting equipment plus "choose later" for option sets, or starting gold.
  - Spells step only for casters, with limits from `class_levels` (cantrips, spells known, or prepared formula).
  - Review shows the derived sheet summary; Save goes to the sheet.
- Tests: the spells step limits; the review renders derive output from a fixture.

**P3.9 Sheet: overview and skills tabs**
- Files: characters/[id]/index.tsx, features/sheet/hooks/use-character-sheet.ts, features/sheet/components/{SheetHeader, AbilityGrid, SavesList, SkillsList, StatPill (tap → BreakdownSheet), BreakdownSheet}.
- Accept: every number opens its breakdown; `?tab=` deep link works; renders in under 300 ms on the S25 (log it).
- Tests: RNTL renders a golden character and the breakdown opens.

**P3.10 Sheet: HP, combat tab and conditions**
- Files: features/sheet/components/{HpCard (damage/heal/temp input; damage hits temp HP first), DeathSaves, AttacksList (roll buttons stubbed until P4.1), ConditionsEditor, ExhaustionStepper, InspirationToggle}, rules/death-saves.ts (if not done).
- Accept: optimistic updates; going to 0 HP shows death saves; massive-damage instant death is handled.
- Tests: rules tests for damage with temp HP and massive damage; HpCard interaction test.

**P3.11 Sheet: features, proficiencies and modifiers**
- Files: features/sheet/components/{FeaturesList (SRD features by class level + racial traits + custom), ProficienciesList}, characters/[id]/modifiers.tsx (CRUD for manual modifiers).
- Accept: a manual +1 AC modifier updates AC with the breakdown entry labelled.
- Tests: modifier form Zod validation.

**P3.12 Edit and level-up**
- Files: characters/[id]/{edit, level-up}.tsx, src/rules/level-up.ts (`planLevelUp(snapshot, classRef, lookups)` → required choices: HP roll or average, subclass at the class's level, ASI or feat at 4/8/12/16/19 (fighter 6/14, rogue 10), new spells and cantrips, multiclass prerequisites and proficiencies gained).
- Accept: leveling a fighter 3→4 asks for an ASI; adding a wizard level to a fighter with INT 12 is blocked with the reason shown.
- Tests: `planLevelUp` table tests, including multiclass.

DoD Phase 3: create a level-1 character in under 2 minutes in quick mode, level them to 5, and every value matches a hand-computed sheet.

### Phase 4: Play tools (about 5–6 weeks)

**P4.1 Dice engine**
- Files: src/rules/dice/{parse.ts, roll.ts, rng.ts, types.ts} + tests.
- Grammar: terms `NdM`, `d%`, constants, `+`/`-`, `khN`/`klN`/`dhN`/`dlN`, `!` explode (capped at 100 rerolls), shorthands `adv`/`dis` (`2d20kh1`/`kl1`). Limits: ≤100 dice and ≤1000 sides; anything beyond is a ParseError with a position.
- `RNG` interface. The production RNG uses expo-crypto `getRandomValues` with rejection sampling, injected from `features/dice` because rules must not import expo.
- Result: per-die values with kept/dropped and exploded flags, total, and `natural` for a single d20.
- Tests: parser cases, a seeded mulberry32 RNG for determinism, and a chi-square uniformity test on 60k d20 rolls with the real-algorithm RNG.

**P4.2 Dice screen and roll-from-sheet**
- Files: (tabs)/dice/index.tsx, features/dice/{components/DiceKeypad, RollResult, HistoryList}, hooks/use-roll.ts (writes roll_history), stores/dice-tray.ts, db/user/repos/rolls.ts.
- Accept:
  - Quick d4–d100 buttons, an expression field, and adv/dis toggles.
  - Haptic on roll; result announced via `accessibilityLiveRegion`.
  - Sheet attack, skill, save and damage buttons roll with labels; crits double the dice.
- Tests: crit damage doubling in rules; the history repo cap at 500.

**P4.3 Spellcasting rules**
- Files: src/rules/spells/{slots.ts (multiclass caster-level table, Pact Magic), casting.ts (canCast, consume the lowest valid slot or a chosen one, upcast, ritual without a slot), prepared.ts}, more golden characters.
- Accept: Paladin 2/Sorcerer 3 → caster level 4 (slots 4/3); Warlock 3/Sorcerer 2 → pact slots kept separate from standard.
- Tests: the full multiclass table and pact edge cases.

**P4.4 Spells tab, slots and concentration**
- Files: features/spells/components/{SpellsTab, SlotTracker (tap pips), SpellRow, CastSheet (choose slot level), ConcentrationBanner}, characters/[id]/spells/add.tsx, db/user/repos/spells.ts.
- Accept:
  - Prepare and unprepare respects the limit.
  - Casting a concentration spell while concentrating asks to replace.
  - Taking damage while concentrating shows "CON save DC X" with a roll button.
  - Casting writes to activity_log.
- Tests: CastSheet consumes the correct slot (mocked mutation); `concentrationDC` in rules.

**P4.5 Inventory and currency**
- Files: features/inventory/components/{InventoryTab, ItemRow, ContainerGroup, CurrencyCard (convert and make change), EncumbranceBar}, characters/[id]/inventory/add.tsx (SRD search + custom), db/user/repos/inventory.ts.
- Accept:
  - Equipping armor or a shield updates AC.
  - Attunement is limited to 3 with a warning.
  - Encumbrance status changes speed in the derived sheet when the variant is on.
  - Coin weight follows the setting.
- Tests: encumbrance and currency rules (if not already covered); the add-item flow.

**P4.6 Resources and rests**
- Files: src/rules/resources.ts (default resources from `class_levels.class_specific`: rage, ki, sorcery points, bardic inspiration (CHA mod, short rest from level 5), channel divinity, superiority dice not in SRD so skip, action surge, second wind, arcane recovery, wild shape), features/sheet/components/ResourceTracker, characters/[id]/rest.tsx (short rest: spend hit dice with rolls; long rest: summary of changes, then confirm), db/user/repos/resources.ts.
- Accept: the long rest restores HP, slots, long-rest resources and half the hit dice (minimum 1), reduces exhaustion by 1, and resets death saves; the short rest restores pact slots and short-rest resources; both write to activity_log.
- Tests: `shortRest`/`longRest` patch tests; default resources per class and level.

**P4.7 Combat tracker**
- Files: src/rules/combat.ts, db/user/repos/encounters.ts, (tabs)/combat/{index, [encounterId], [encounterId]/add}.tsx, features/combat/components/{InitiativeList, CombatantRow (HP stepper, conditions chips), TurnBar (next/prev, round counter), AddCombatantSheet (party characters, SRD monsters ×N with auto-numbering, custom)}.
- Accept:
  - Roll initiative for all (monsters use their DEX mod; characters may enter their own roll).
  - Sort is stable; the current turn is highlighted.
  - Character combatants sync HP with the character sheet (two-way via repo).
  - Monster HP is average or rolled.
  - Ending an encounter logs a summary.
- Tests: rules for sort/tiebreak/advance/remove-current; repo HP sync.

**P4.8 Journal**
- Files: db/user/repos/notes.ts (CRUD + FTS search via notes_fts), more/journal/{index, [noteId]}.tsx, features/journal/components/{NoteEditor (TextInput + Markdown preview toggle, autosave debounce 500 ms), NoteRow}, the sheet Notes tab (filtered by character).
- Accept: search finds words in a body; pin; tags; session date.
- Tests: the repo FTS search with better-sqlite3; autosave debounce.

DoD Phase 4: a full session can be played with only the app (dice, spells, combat, rests, notes) in airplane mode.

### Phase 5: Homebrew, backup, polish, accessibility, i18n, testing (about 4 weeks)

**P5.1 Homebrew schemas and repo**
- Files: src/domain/homebrew.ts (Zod union: item {category, weight, cost, armor?, weapon?, modifiers[]}, spell {same fields as normalized SRD}, feature {desc, modifiers[], resource?}, monster (basic stat block), condition), db/user/repos/homebrew.ts (CRUD + `homebrew_search` sync), src/db/resolve-ref.ts.
- Tests: Zod round trip; `resolveRef` for srd, hb and missing refs.

**P5.2 Homebrew editor UI**
- Files: more/homebrew/{index, [kind]/[id]}.tsx with RHF forms per kind; homebrew appears in compendium search, spell add and inventory add with a badge.
- Accept: a custom +1 Shield item adds +3 AC when equipped.

**P5.3 Backup export and import**
- Files: src/features/backup/{format.ts (Zod), export.ts, import.ts (merge/replace in a single transaction), upgrade.ts}, more/backup.tsx, a character-card export action.
- Accept: export → wipe app data → import restores everything identical; merge of two devices' exports keeps the newer rows; a corrupted file shows a readable error and changes nothing.
- Tests: a round trip on better-sqlite3 with the golden characters; merge conflict cases; reject a newer `formatVersion` with a message.

**P5.4 Auto-backup and pre-migration backup**
- Files: features/backup/auto.ts (AppState listener, 24 h throttle, rotation of 7 files), the DatabaseGate hook to back up before pending migrations (use drizzle's `__drizzle_migrations` count vs the journal length).
- Tests: the rotation and throttle logic, pure with injected clock and fs.

**P5.5 Settings screen**
- Files: more/settings.tsx: theme, encumbrance variant, coin weight, HP method, dice haptics, "Reset all data" (export first, then confirm twice).

**P5.6 Accessibility pass**
- Do:
  - Audit every screen with TalkBack and Android Accessibility Scanner.
  - Labels and roles on everything; `accessibilityActions` on steppers and pips.
  - Contrast AA.
  - Font scale 1.3 without clipping (`maxFontSizeMultiplier` only on dense stat grids).
  - Respect reduced motion.
- Accept: the checklist in docs/thesis/a11y-audit.md has no critical issues.

**P5.7 i18n completion and second locale**
- Do: an `i18n:check` script that greps for JSX string literals outside `t()` (simple regex in scripts/); translate en.json into the second locale; pluralization.
- Accept: switching the device language changes the UI.

**P5.8 Visual polish**
- Do: app icon and splash (own artwork; no WotC imagery), empty states, haptics, skeleton loaders, edge-to-edge insets check, keyboard avoidance in forms.

**P5.9 Maestro E2E**
- Files: .maestro/{create-character-quick.yaml, level-up.yaml, cast-spell-concentration.yaml, combat-round.yaml, search-compendium.yaml, backup-roundtrip.yaml}, docs/testing.md.
- Do: run against a preview APK (P6.2) on the S25 or an emulator. Use stable `testID`s (add them in this task).
- Accept: all flows pass locally twice in a row.

**P5.10 Performance pass**
- Do: measure cold start, sheet render, FTS p50/p95 and DB sizes with `performance.now()` logs in a dev-only perf module; fix any hot spots (FlatList `getItemLayout`, batch SRD lookups).
- Output: record the numbers in docs/thesis/perf.md.

DoD Phase 5: coverage gates met; E2E green; a11y audit done; backup round trip proven.

### Phase 6: Release (about 3 weeks of work plus 14 calendar days of testing)

**P6.1 Release config**
- Do:
  - app.json: final name, `android.package` (e.g. `org.mimic.companion`, D8), `versionCode`, icons, remove unused plugins.
  - `android.blockedPermissions` for anything not needed (RECORD_AUDIO etc.).
  - eas.json profiles: development, preview (APK), production (AAB).
  - The airplane-mode verification checklist.

**P6.2 Builds**
- Production AAB: EAS cloud `npx eas-cli@latest build -p android --profile production` (free tier, queue and monthly quota; check current limits). EAS manages the upload key; back up the credentials.
- Local builds: `eas build --local` is not supported on Windows. Use `npx expo prebuild -p android --clean` then `cd android; .\gradlew assembleRelease` for local preview APKs. `android/` stays gitignored.
- Accept: the preview APK installs on the S25; the AAB is uploaded.

**P6.3 Privacy policy and data safety**
- docs/privacy.md, published via GitHub Pages: no data collected, no sharing, local storage only, Android Auto Backup, user-initiated export.
- Play Data safety form: "no data collected".

**P6.4 WotC/SRD compliance review**
- Do:
  - grep the repo for "Dungeons", "D&D", "Beholder", "Forgotten Realms" and any non-SRD names. The listing says "a companion for fifth edition tabletop RPGs".
  - The attribution screen is reachable within 2 taps.
  - The SRD attribution text also goes in the listing description and README.
  - No WotC logos or art.
- Output: docs/compliance.md checklist.

**P6.5 Store listing**
- Do: short and long descriptions, 4–8 screenshots (S25 portrait), feature graphic, content rating questionnaire, category "Tools" or "Entertainment", contact email (a project alias).

**P6.6 Closed test (no model; user)**
- Do: Play Console closed testing track with at least 12 testers (Google group), opted in for 14 consecutive days (the requirement for new personal accounts; the $25 registration fee is unavoidable, D3).
  - Recruit about 15–20 to buffer drop-outs.
  - Ship 2–3 updates during the window (shows engagement).
  - Collect feedback via a Google Form or GitHub issues.
  - Then apply for production access.
- Also publish the APK on GitHub Releases.

DoD Phase 6: production listing live (or approved), v1.0.0 tag, changelog.

### Phase 7+: Post-MVP differentiators (pick 1–3 for the thesis)

| ID | Feature | Design notes | Est. |
|---|---|---|---|
| X1 | **Combat Mode glance view** | One landscape/portrait screen: huge HP with ±, AC, speed, slot pips, concentration, conditions, top 3 attacks, quick-roll buttons; keep-awake (`expo-keep-awake`); one-hand reachable. Pure UI over the existing hooks, so the cheapest high-impact feature. Measure taps-to-action against the normal sheet. | 1.5 wk |
| X2 | **Rules oracle** | Stage A, search-first, no LLM: natural-language question → keyword extraction → FTS5 top-k passages with citations; plus a synonym table (e.g. "AoO" → opportunity attack). Stage B, optional: llama.rn (MIT) in a dev build with a small permissively licensed model (Qwen2.5-0.5B/1.5B Instruct, Apache-2.0), a user-consented download of about 400 MB–1 GB, RAG restricted to retrieved SRD passages, answers must cite and refuse when nothing is retrieved. Evaluate on 50 hand-written questions: retrieval recall@5, answer correctness, latency, battery. | 3–5 wk |
| X3 | **Live party sync (PocketBase)** | Self-hosted PocketBase (MIT, single Go binary, LAN or a free VPS tier) run by the DM. Collections mirror the user tables plus `party_id`. An `outbox` table records local changes; push and pull using `updated_at` plus tombstones (ADR-003 makes this possible); last-write-wins per row, except HP-type counters, which use field-level LWW. Realtime via the PocketBase SDK (needs an EventSource polyfill such as `react-native-sse`). The DM sees party HP and conditions live in the combat tracker. The privacy policy must be updated. | 4–6 wk |
| X4 | **Voice commands** | whisper.rn (MIT) in a dev build, tiny.en/base.en ggml model (75–150 MB download), push-to-talk. Transcript → a pure deterministic intent parser `src/rules/voice-intents.ts` ("roll two d six plus three", "take seven damage", "cast fireball at fourth level", "next turn") → the existing mutations with a confirm toast. Fully on-device. Measure word error rate and intent accuracy on recorded samples. | 3 wk |
| X5 | **Session recap** | From activity_log + roll_history + notes within a session window, generate a deterministic templated recap (encounters, rounds, damage dealt and taken, spells cast, nat 20s, knockouts). Optionally polished by the X2 local model. Saved as a journal note. | 1.5 wk |
| X6 | **DM encounter tools** | Monster picker with CR filter, party roster, total and adjusted XP from SRD monster XP. **Encounter difficulty thresholds are DMG content and probably not in SRD 5.1. Verify; if absent, show raw XP/CR only, or adopt the SRD 5.2 tables if D2 changes.** Also quick NPC stat block editing (homebrew monster), loot from SRD magic items by rarity. | 2–3 wk |

All of X2-B, X3 and X4 need a development build. Switch to `expo-dev-client` + local Gradle builds at that point and record it in an ADR.

---

## 5. Testing strategy (summary)
- **Unit (Jest, node env):** src/rules (95/90 gate), src/data/srd-normalize, fts-query, backup format/upgrade/merge, voice intents later.
- **DB integration (Jest, `@jest-environment node`, better-sqlite3):** every repo, migrations, FTS triggers, backup round trip on golden characters.
- **Component (RNTL 14 + jest-expo):** primitives, ChoicePicker, HpCard, CastSheet, SlotTracker, wizard steps, plus a router smoke test. Mock repos at the hook boundary.
- **E2E (Maestro):** the 6 flows in P5.9 on a preview APK.
- **Manual:** an airplane-mode checklist, a TalkBack pass, and an S25 performance log per release.
- CI runs unit, DB and component tests on every push. Maestro runs locally (no free Android CI device worth the setup; optional: GitHub Actions emulator runner later).

---

## 6. Thesis angle
- **Architecture chapter:** the ADRs (two-DB split, pure rules engine, derived-not-stored state, ContentRef, a backup format ready for sync). Include a layered diagram and a data-model ER diagram from the Drizzle schema.
- **Correctness:** golden-character methodology (hand-verified reference sheets), rule coverage matrix (which SRD mechanics are automated, text-only, or manual), mutation testing on src/rules with StrykerJS (free, works with Jest) to report a mutation score as well as line coverage.
- **Quality metrics:** coverage per layer, test counts, CI pass rate, defects found per phase (track in GitHub issues with labels), lint/type error trends.
- **Performance:** cold start, sheet render, FTS p50/p95 at about 3k documents, DB sizes, APK/AAB size. All measured on the S25 with a repeatable method (5 runs, median).
- **Usability study:** 6–10 friends who play 5e.
  - Tasks: create a level-1 character, level up to 3, find the Grappled rules, cast a concentration spell and take damage, run 2 combat rounds.
  - Metrics: time-on-task, errors, SUS questionnaire, plus a short semi-structured interview.
  - Comparison baseline: paper sheet, or the user's current app.
  - Repeat after the polish phase to show improvement.
  - Closed-test feedback is a second data source.
- **Offline-first evaluation:** a feature matrix verified in airplane mode; backup/restore reliability across schema versions (migrate an old backup through the upgrader chain).
- **Legal/ethical:** an SRD/CC-BY licensing analysis, the trademark-avoidance strategy, and the privacy-by-design argument (no data collected).
- If a differentiator is chosen, its evaluation (oracle grounding accuracy, voice intent accuracy, or sync conflict tests) becomes the "contribution" chapter.

---

## 7. Time estimates (part-time, about 12 h/week including review and device testing)

| Phase | Effort | Calendar |
|---|---|---|
| 0 Foundation | 15–20 h | 1.5 wk |
| 1 Data + SRD | 30–40 h | 3 wk |
| 2 Compendium/FTS | 20–25 h | 2 wk |
| 3 Characters | 55–70 h | 5–6 wk |
| 4 Play tools | 60–75 h | 5–6 wk |
| 5 Homebrew/backup/polish/tests | 40–50 h | 4 wk |
| 6 Release | 20–25 h + 14-day test | 3–4 wk |
| **MVP total** | **about 240–305 h** | **about 25–28 weeks (6–7 months)** |
| Post-MVP (per feature) | see the X table | 1.5–6 wk each |

Buffer: add 20% for Expo SDK upgrades and exams. If the thesis deadline is tight, cut in this order: homebrew editor UI (keep custom background and items only), multiclass level-up (keep the data model), second locale, Maestro flows beyond 3.

---

## 8. Risk register

| # | Risk | L | I | Mitigation |
|---|---|---|---|---|
| R1 | A new Expo SDK ships and store Expo Go drops SDK 58 | H | M | Plan a dev build (local Gradle) as soon as it happens. Upgrade SDKs only between phases with `npx expo install --fix` + expo-doctor. |
| R2 | FTS5 unavailable in Expo Go | L | M | Runtime check in P1.6. Fallback to LIKE search until the dev build. ADR. |
| R3 | 5e-database JSON quirks or nested choices | H | M | Normalizers with warnings, fixtures, pinned commit. Unsupported choices fall back to free-text "custom" options. |
| R4 | Rules scope creep (automating every feature) | H | H | A curated effects registry plus manual modifiers. Rule-coverage matrix published. "Text-only" is acceptable. |
| R5 | Multiclass and spell slot bugs | M | H | extra review, golden characters, mutation testing. |
| R6 | Data loss through migration or import | L | H | Pre-migration auto-backup, transactional import, round-trip tests. Never delete the DB on error. |
| R7 | Too few Play testers or drop-outs during 14 days | M | M | Recruit 15–20; a reminder schedule; ship updates during the window; GitHub APK as a backup channel. |
| R8 | WotC trademark or IP complaint | L | H | SRD-only content, no trademarks, attribution, compliance checklist (P6.4). |
| R9 | better-sqlite3 install fails on Windows or CI | L | M | Prebuilt binaries for Node LTS. Fallback `sql.js` + `drizzle-orm/sql-js` (verify its FTS5 support). |
| R10 | React Compiler with RHF or Reanimated edge cases | M | L | Use `useWatch`. If a component breaks, opt it out with `'use no memo'`. |
| R12 | EAS free-tier limits or queue | M | L | Local Gradle for previews; EAS only for production AABs. |
| R13 | Single-developer time (exams) | H | M | Cut list in section 7; phases ship independently. |

---

## 9. Open decisions for the user

| # | Decision | My recommendation |
|---|---|---|
| D1 | Remove NativeWind and use StyleSheet + tokens | Yes, remove. |
| D2 | SRD 5.1 (2014) or SRD 5.2 (2024, also CC-BY 4.0) | Stay on 5.1 for v1 (5e-database 2014 data is mature). Revisit for v2; the two-DB design makes swapping possible. |
| D3 | Accept the one-time $25 Google Play developer fee (it is not a "service")? Also F-Droid? | Not yet. When the decision is needed remind me. |
| D4 | iOS | Expo Go testing only; no App Store release (no Mac, $99/yr). |
| D5 | Second UI locale | Macedonian. |
| D6 | Commit `assets/db/srd.db` to git, or build it in CI | Commit it; rebuild only when SRD_DB_VERSION is bumped. |
| D7 | Multiclassing in MVP | Data model and slots yes; level-up add-class UI may slip to v1.1. |
| D8 | Final app name and package id | Check "Mimic" for Play name collisions and trademark conflicts; e.g. "Mimic: 5e Companion". |
| D9 | App license | Switch to GPL-3.0 to keep forks open. |
| D11 | Which 1–3 post-MVP differentiators to build for the thesis contribution | X1, X2, X3 and X4. |
| D12 | Drop web completely (remove react-native-web/react-dom)? | Keep the deps (harmless) but declare web unsupported. |
| D13 | Dice RNG | crypto-backed (expo-crypto) plus a published chi-square test. |

---

### Critical Files for Implementation
- F:\Mimic\src\db\user\schema.ts (new: the user data model; everything depends on it)
- F:\Mimic\scripts\srd\build-srd.ts with F:\Mimic\src\data\srd-normalize\ (new: the SRD pipeline producing assets\db\srd.db)
- F:\Mimic\src\rules\character\derive.ts (new; extends the existing F:\Mimic\src\rules\abilities.ts: the pure rules engine)
- F:\Mimic\src\db\DatabaseGate.tsx and F:\Mimic\src\app\_layout.tsx (DB open/migrate/SRD-ensure plus the provider stack)
- F:\Mimic\babel.config.js, F:\Mimic\metro.config.js, F:\Mimic\drizzle.config.ts, F:\Mimic\package.json, F:\Mimic\app.json (build config that P0.1/P0.2 must get right)