# Performance

How fast the app feels depends on a few things: how quickly the rules library answers a search, how
long opening a character sheet takes, how long the character list takes to build, and how long the
app takes to start. This pass measured them, fixed what was wasteful, and left tools to measure again.

## How it is measured

- `src/lib/perf.ts`: a small timing helper (on in development builds only). It records the last 200
  samples per label and reports the median (p50), the 95th percentile (p95) and the maximum.
  Startup, sheet loading, the spells tab data, the character list and every search are recorded.
- `src/features/perf/benchmark.ts`: a benchmark of search, rules library queries and character
  screens, shared by two runners:
  - **Computer:** `npm run perf` runs it against the real bundled rules library and a sample user
    database with 20 characters (gear, spells, notes). Numbers below.
  - **Phone:** in a development build, More > Performance (dev) shows the timings recorded while using
    the app and has a "Run benchmark" button that runs the same benchmark on the device.
- A phone is several times slower than a computer, so the computer numbers show relative cost and
  catch regressions; they are not what a person feels. Targets for the phone are given below.

## Results on the computer (Node, better-sqlite3, 20 sample characters)

p50 / p95 in milliseconds, after the changes in the next section.

| What                                                |  p50 |     p95 |
| --------------------------------------------------- | ---: | ------: |
| Search (full text, 20 different terms)              |  1.2 | 4 to 15 |
| List wizard spells up to level 3                    |  2.1 |     3.6 |
| List monsters matching "dragon" (30 rows)           |  0.8 |     1.1 |
| List the first 30 monsters                          |  0.5 |     0.8 |
| Build the rules lookups for a wizard                | 0.01 |    0.02 |
| Work out a whole character sheet (no queries)       | 0.08 |    0.18 |
| Open a sheet (load rows, lookups, work out)         |  1.4 |     2.4 |
| Character list with 20 characters                   |  3.9 |     5.3 |
| Spells tab data                                     |  2.0 |     2.7 |
| Inventory tab data                                  |  1.5 |     2.7 |
| Rest data                                           |  1.8 |     3.0 |
| Export 20 characters and 100 notes to JSON (136 KB) |  2.0 |     3.2 |
| Read and check that file                            |  2.5 |     3.4 |
| Restore it with "replace"                           |   39 |      41 |

(The one slow-looking value, "list all spells" at 7 ms, is not used by any screen: the compendium
lists load a page of 30 at a time.)

### Sizes

| What                                                    |                     Size |
| ------------------------------------------------------- | -----------------------: |
| Rules library file (`assets/db/srd.db`)                 |                  16.0 MB |
| of which monsters / spells / search index / magic items | 6.5 / 2.1 / 3.1 / 1.9 MB |
| JavaScript bundle (Android, Hermes bytecode)            |                   6.7 MB |
| Sample user database (20 characters, 100 notes)         |                   0.5 MB |
| A full backup of that data (JSON)                       |                   136 KB |

Row counts: 1,245 spells, 2,242 monsters, 237 equipment items, 1,425 magic items.

## What was fixed

| Problem                                                                                                                                                      | Fix                                                                                                                 |                    Before |   After |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | ------------------------: | ------: |
| Every sheet or list load rebuilt the same race, class, class level and trait information from the library, parsing JSON each time                            | The library never changes while the app runs, so these pieces are kept per database and shared (`rules-lookups.ts`) |                    1.6 ms | 0.01 ms |
| Open a sheet (rows + lookups + work out)                                                                                                                     | follows from the line above                                                                                         |                    2.2 ms |  1.4 ms |
| The character list loaded each character with ten separate queries (one per table), so 20 characters meant 200 queries                                       | `getAggregates` loads all characters with one query per table                                                       |                     47 ms |  3.9 ms |
| The character list stayed mounted under an open sheet and rebuilt itself after every change made on the sheet (each tap on damage, healing, a slot, an item) | The list's query pauses while another screen is on top and refreshes when it is shown again (`useScreenFocused`)    | N × the list cost per tap |    none |

On a phone the query count matters more than on a computer, because every query crosses from
JavaScript to the database; going from ten queries per character to ten for all characters is where
most of the gain on a device will come from.

### Looked at and left alone

- **Compendium lists** already load 30 rows at a time (an infinite list), so opening Spells or
  Monsters does not read all 1,245 or 2,242 rows.
- **Fixed item heights** (`getItemLayout`): list rows differ in height (long subtitles, large text),
  so a fixed height would clip text for users with large fonts. Not worth the accessibility cost.
- **Selecting fewer columns** for lists would be about 2.5 times faster on the computer, but lists
  are already paged; revisit if the phone numbers say otherwise.
- **Search index size** (3.1 MB of the library) is what makes search instant; it stays.

## Targets for the phone (Galaxy S25)

These are what the release build should meet. The phone results are not measured yet (they need the
release build from task P6.2 and a run of the benchmark screen); fill the last column in then.

| What                                                               |       Target | Measured on the S25 |
| ------------------------------------------------------------------ | -----------: | ------------------- |
| Cold start to the character list (release build)                   |  under 2.5 s |                     |
| First start after an install or update (copy of the 16 MB library) |    under 8 s |                     |
| Search, p95                                                        |  under 50 ms |                     |
| Open a character sheet, p95                                        | under 100 ms |                     |
| Character list with 20 characters, p95                             | under 150 ms |                     |
| Roll dice and show the result                                      |  under 50 ms |                     |
| Memory after ten minutes of use                                    | under 300 MB |                     |

### How to measure on the phone

1. Build a development or preview build (not Expo Go if you can avoid it).
2. Open More > Performance (dev). Press "Run benchmark" and copy the table (the text can be selected).
3. Use the app for a while (open sheets, search, roll), then open the screen again: the top table shows
   what was recorded during real use, including "startup: JS start to data ready".
4. For cold start from the home screen, use `adb shell am start -W -n <package>/.MainActivity`
   (the `TotalTime` line) with the app force-stopped first.
5. Paste the numbers into the table above.

## Budget going forward

- A new screen should load its data in under 10 ms on the computer benchmark; if it needs more,
  load it in pages or on demand.
- Do not add a query inside a loop over characters or items; add a batched query instead.
- The rules library only grows when new books are added: check the file size (limit 20 MB in the
  build script) and the search timings after adding any.
