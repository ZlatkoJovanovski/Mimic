# Mimic: Architecture

This document records the architecture of the Mimic companion app. It is a copy of section 2 of the development plan in [PLAN.md](PLAN.md). Each key decision in section 2.1 has a short decision record in the `adr/` folder, starting with [ADR 001](adr/001-two-sqlite-databases.md). Task progress is tracked in [PROGRESS.md](PROGRESS.md).

## 2. Architecture

### 2.1 Key decisions (each one becomes an ADR in docs/adr/)

| ADR | Decision                                                                                                                                                                                                                                  | Why                                                                                                                                         |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 001 | Two SQLite files: `srd.db` (read-only, prebuilt, shipped as an asset) and `mimic.db` (user data, Drizzle migrations).                                                                                                                     | The SRD can be replaced wholesale on update without touching user data. No seeding at first run, so cold start is instant.                  |
| 002 | User data references SRD content by its stable 5e-database `index` slug in the string form `ContentRef`: `"srd:fireball"` or `"hb:<uuid>"`. Never by numeric id.                                                                          | Survives SRD rebuilds. Homebrew and SRD share one reference type.                                                                           |
| 003 | UUID v4 text primary keys plus `updated_at` (ms) on every user table, and `deleted_at` tombstones on top-level entities.                                                                                                                  | Merge-safe import and future PocketBase sync with no schema rewrite.                                                                        |
| 004 | The rules engine is pure TS in `src/rules`. No imports of react, react-native, expo-*, @/db, or @/stores (enforced by ESLint `no-restricted-imports`).                                                                                    | Testable, and makes a clean thesis chapter.                                                                                                 |
| 005 | Derived values are never stored. Store inputs and choices; compute the sheet with `deriveCharacter(snapshot, lookups)`.                                                                                                                   | No stale data. One source of truth.                                                                                                         |
| 006 | Server state goes through TanStack Query wrapping repository functions, with explicit invalidation. Zustand is only for ephemeral UI state, wizard drafts and settings. No `useLiveQuery`.                                                | One data pattern for contributors to copy. Optimistic updates for HP taps.                                                                  |
| 007 | Styling uses StyleSheet plus theme tokens via `useTheme()`. NativeWind is removed (D1).                                                                                                                                                   | Removes babel/metro/css config risk on RN 0.88 + Reanimated 4 + React Compiler. Plain StyleSheet means fewer moving parts for contributors. |
| 008 | Icons: `expo-symbols` `SymbolView` with Material Symbols on Android, and NativeTabs `md=` icons.                                                                                                                                          | No icon-font dependency. Native look.                                                                                                       |
| 009 | SRD source: 5e-bits/5e-database JSON, vendored at a pinned commit into `data/5e-database/`, normalized by pure functions, built into `assets/db/srd.db` by `scripts/srd/build-srd.ts` (tsx + better-sqlite3). `srd.db` is committed (D6). | Reproducible, offline builds. The app does not need the script at runtime.                                                                  |
| 010 | Backups are versioned JSON (`.mimic.json`) validated by Zod, not raw DB files.                                                                                                                                                            | Portable, diffable, survives schema changes, and is the same format future sync uses.                                                       |
| 011 | Node-side DB tests use better-sqlite3 + `drizzle-orm/better-sqlite3`, running the same generated SQL migrations as the device.                                                                                                            | Real SQL (including FTS5) in Jest without a device.                                                                                         |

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
- `activity_log(character_id NULL, encounter_id NULL, type, payload JSON)`. Written by combat, rest and spell-cast actions; feeds the post-MVP recap of play.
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
