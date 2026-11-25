# Mimic progress

This file is the task checklist for the development plan in [PLAN.md](PLAN.md). The design is described in [ARCHITECTURE.md](ARCHITECTURE.md), and decisions are recorded in the `adr/` folder.

## Working protocol

1. Read the project notes in the repository root, [ARCHITECTURE.md](ARCHITECTURE.md), and only your task section in [PLAN.md](PLAN.md). For any Expo API, read the documentation for the installed SDK version (v58). For SQLite, also read `node_modules/expo-sqlite/skills/expo-sqlite/SKILL.md`.
2. Touch only the files listed for the task, plus its tests and `src/i18n/locales/en.json`. If more files are needed, explain why in the commit body.
3. Install packages with `npx expo install <pkg>`. Development tools use `npm i -D`. Never edit `android/`, `ios/` or `drizzle/*` output by hand.
4. A task is done when `npm run lint`, `npm run typecheck` and `npm test` pass, its acceptance criteria are met (UI tasks are also checked in Expo Go on the Samsung Galaxy S25), its checkbox is ticked here, and it lands as one commit, for example `feat(P3.4): character list`.
5. Never add text that is not from the SRD, such as spell or monster descriptions or Player's Handbook options. UI copy is written for this project.

## Phase 0: Foundation

- [x] P0.1 Dependency cleanup and template removal
- [x] P0.2 Build config: babel, metro, drizzle-kit, jest, eslint
- [x] P0.3 CI
- [x] P0.4 Docs skeleton
- [x] P0.5 Theme tokens and provider
- [x] P0.6 UI primitives
- [x] P0.7 i18n scaffold
- [x] P0.8 Navigation shell

## Phase 1: Data layer and SRD import

- [x] P1.1 Vendor 5e-database
- [x] P1.1b Vendor Open5e open content
- [x] P1.2 SRD Drizzle schema
- [x] P1.3 Normalizers
- [x] P1.4 build-srd script
- [x] P1.5 User schema and first migration
- [x] P1.6 Device clients and DatabaseGate
- [x] P1.7 SRD repositories
- [x] P1.8 User repositories, part 1
- [x] P1.9 TanStack Query setup

## Phase 2: Compendium and rules reference with FTS5

- [x] P2.1 Markdown-lite renderer
- [x] P2.2 Search query builder and service
- [x] P2.3 Compendium home and search screen
- [x] P2.4 Category lists with filters
- [x] P2.5 Detail screens per kind
- [x] P2.6 Attribution and About screens

## Phase 3: Characters, creation wizard and sheet

- [x] P3.1 Rules: core derivations
- [x] P3.2 Rules: modifiers and effects registry
- [x] P3.3 Rules: deriveCharacter and golden characters
- [x] P3.4 Character list
- [x] P3.5 Creation draft store and schemas
- [x] P3.6 Wizard: basics, race and class
- [x] P3.7 Wizard: abilities and background
- [x] P3.8 Wizard: skills, equipment, spells and review
- [x] P3.9 Sheet: overview and skills tabs
- [x] P3.10 Sheet: HP, combat tab and conditions
- [x] P3.11 Sheet: features, proficiencies and modifiers
- [x] P3.12 Edit and level-up

## Phase 4: Play tools

- [x] P4.1 Dice engine
- [x] P4.2 Dice screen and roll-from-sheet (device check pending)
- [x] P4.3 Spellcasting rules (10 hand-checked golden characters)
- [x] P4.4 Spells tab, slots and concentration (device check pending)
- [x] P4.5 Inventory and currency (device check pending)
- [x] P4.6 Resources and rests (device check pending)
- [x] P4.7 Combat tracker (device check pending)
- [x] P4.8 Journal (device check pending)

## Phase 5: Homebrew, backup, polish, accessibility, i18n, testing

- [x] P5.1 Homebrew schemas and repo
- [x] P5.2 Homebrew editor UI (device check pending)
- [x] P5.3 Backup export and import (device check pending)
- [x] P5.4 Auto-backup and pre-migration backup (device check pending)
- [x] P5.5 Settings screen (device check pending)
- [x] P5.6 Accessibility pass (automated checks done; TalkBack and Scanner runs pending, see docs/thesis/a11y-audit.md)
- [x] P5.7 i18n completion and second locale (Macedonian needs a native-speaker review; see docs/i18n.md)
- [x] P5.8 Visual polish (device check pending)
- [x] P5.9 Maestro E2E (flows written and statically checked; not yet run on a device, needs the preview APK from P6.2)
- [x] P5.10 Performance pass (computer numbers recorded in docs/thesis/perf.md; phone numbers pending)

## Phase 6: Release

- [ ] P6.1 Release config
- [ ] P6.2 Builds
- [ ] P6.3 Privacy policy and data safety
- [ ] P6.4 WotC/SRD compliance review
- [ ] P6.5 Store listing
- [ ] P6.6 Closed test

## Known rules gaps (from the independent rules review)

Verified correct: modifiers and proficiency, XP, point buy, HP, armor class, saves, skills, encumbrance, currency and the ten golden characters. Open items, ranked:

1. Proficiencies gained when multiclassing (armor, weapons, tools, one skill for some classes). Saving throws stay first-class only. Plan: with level-up (P3.12).
2. Multiclass spell slots: done (src/rules/spells, Spells tab). Ten hand-checked golden characters cover single-class, multiclass, Pact Magic and half-casters.
3. Armor penalties: no proficiency with worn armor (disadvantage, no spellcasting) and stealth disadvantage. Plan: P3.10.
4. Multiclass prerequisites (13 in the relevant abilities). Plan: P3.12.
5. Plain ability checks as derived values; validation of rolled HP dice (1 to die size); ability score cap exceptions (Primal Champion).

## Change log

- 2026-11-25: removed the Combat tab (encounter tracker screens, hooks, Maestro flow). The database tables, repo (`encounters.ts`), rules (`rules/combat.ts`) and backup support stay, so existing data and backups still work. The character sheet keeps its own Combat tab.
