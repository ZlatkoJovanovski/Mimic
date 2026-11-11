# Device checks (Phases 3 and 4)

Run these on the phone in Expo Go. Tick a line when it works; write what you saw when it does not.
Automated tests cover the rules and the screens in isolation; these checks cover what only a real
device shows: touch targets, layout, keyboard, haptics, speed, and the app working without a network.

Start with: `npx expo start`, scan the QR code, make sure the Characters tab opens.

## Phase 3: characters

- [ ] Create a character with the **Quick** build (pick race, class, name). It appears in the list.
- [ ] Create a character with the **Guided** wizard: race, class, abilities (try standard array, point buy, roll), background, skills, equipment, spells (for a caster), review. Go back a step and change something; nothing is lost.
- [ ] Close the app in the middle of the wizard and reopen it: the draft is still there.
- [ ] Open the sheet. Overview shows HP, AC, speed, initiative, proficiency bonus and passive Perception. Tap each number: a breakdown explains it.
- [ ] Skills tab lists all 18 skills with the right marks (proficient, expertise).
- [ ] Combat tab: apply damage with temporary HP first, heal, drop to 0 and see the death saves, toggle conditions, change exhaustion and inspiration.
- [ ] Features tab: proficiencies, racial traits and class features by level. Expand a feature.
- [ ] Manual modifiers: add a +1 to AC, see AC change; remove it.
- [ ] Level up a fighter from 3 to 4: it asks for an Ability Score Improvement.
- [ ] Try to multiclass into a class you do not qualify for: it says why and will not continue.
- [ ] Edit a character's name and XP.

## Phase 4: play tools

### Dice

- [ ] Roll d20 on the Dice tab; try Advantage and Disadvantage.
- [ ] Type `4d6dl1` and `2d6+3` and roll. Type `d1`: an error message appears.
- [ ] History lists the rolls; Clear history empties it.
- [ ] On a sheet, tap the `d20` button beside a skill and a saving throw; a toast shows the result.
- [ ] Combat tab: Attack, Damage and Crit damage buttons on a weapon.

### Spells

- [ ] Spells tab of a caster shows spell save DC, attack bonus, slots.
- [ ] Add spells (Add spells screen), prepare and unprepare within the limit.
- [ ] Cast a cantrip, a leveled spell (choose a higher slot), and a ritual without a slot.
- [ ] Cast a concentration spell, then take damage on the Combat tab: the Constitution save DC appears with a Roll button.
- [ ] A warlock shows pact slots separately.

### Inventory

- [ ] Add Chain Mail and a Shield from the SRD list, equip them: AC goes up. The button says Unequip afterwards.
- [ ] Add a custom item with a weight; the load bar changes.
- [ ] Attune to three magic items; the fourth is refused with a message.
- [ ] Move an item into a Backpack; only bags, packs and similar items are offered.
- [ ] Coins: Add 10 gp, Spend 3 gp, Convert, Simplify.

### Rests and resources

- [ ] Combat tab shows class resources (e.g. Action Surge, Ki, Rage). Use one; it goes down.
- [ ] Short rest: roll a hit die, finish; the resource that returns on a short rest is full again.
- [ ] Long rest: the summary lists everything restored; confirm; HP, slots and resources are full.

### Combat tracker

- [ ] Create an encounter, add a character and several goblins (numbered), roll initiative for all.
- [ ] Start combat, step through a full round and back; the current turn is highlighted.
- [ ] Damage the character from the tracker; the sheet shows the same HP.
- [ ] End the encounter.

### Journal

- [ ] More > Journal: create a note, type, wait a second, leave and come back: the text is saved.
- [ ] Preview shows Markdown (bold, lists). Add tags and a session date (Today button).
- [ ] Search finds a word from the body; the tag chips filter; Pin moves a note to the top.
- [ ] The character's Notes tab shows only that character's notes.

### Offline

- [ ] Turn on airplane mode and play a short session: roll dice, cast, rest, run a fight, write a note. Nothing needs the network.

### General

- [ ] Rotate the phone and switch dark mode: nothing is cut off or unreadable.
- [ ] TalkBack on: the tabs, sheet buttons and slot circles are announced sensibly (spot check).

## Phase 5: homebrew

- [ ] More > Homebrew: create a **New item** called "Shield +1": tick "Is armor or a shield", choose Shield, armor class 2, add a bonus `ac` +1, Save.
- [ ] Add it to a character from the inventory's **Homebrew** tab. Equip it: armor class goes up by 3. Unequip: it goes back.
- [ ] Create a homebrew spell (level 1, description, class "wizard"). It shows in a wizard's Add spells screen with a Homebrew badge and can be cast.
- [ ] Create a homebrew monster and a condition. Search for them in the Compendium: they appear marked as homebrew and open in the editor.
- [ ] Edit an entry and save; delete one (tap twice).

## Phase 5: backup

- [ ] More > Backup > **Export backup**: the share sheet opens; save the file to Files or Drive.
- [ ] Long-press a character in the list > **Export**: a small character file is shared.
- [ ] Make a change (add a note), then **Choose a file** and pick the full backup: it shows the counts. **Merge** reports "0 added" or only the differences.
- [ ] Wipe test: uninstall the app or clear its data in Android settings, open it again (empty), then restore the full backup with **Replace**: every character, note and homebrew item is back.
- [ ] Import a character file into a device that does not have the character (Merge): it appears.
- [ ] Pick a random file (a photo or a text file): a readable error appears and nothing changes.
- [ ] Automatic backups: More > Backup shows "Automatic backups: on". After using the app and sending it to the background once, reopen More > Backup: "Last automatic backup" has a time and a "Daily copy" button is listed. Tap it: the preview appears (Cancel it).
- [ ] Turn automatic backups off with the switch; it stays off after restarting the app.

## Phase 5: settings

- [ ] More > Settings: change the theme to Dark and Light; the whole app follows, also after a restart.
- [ ] Change the carrying rule and coin weight; a character's Inventory load bar and speed react.
- [ ] Set "Hit points when leveling up" to Roll, level up a character: the roll screen opens on a rolled value. Average: starts on the average.
- [ ] Switch off "Vibrate when rolling": rolling dice no longer vibrates.
- [ ] Reset all data (only on a test install, or after exporting): the warning appears, "Export a backup first" shares a file, "I have a backup, continue" then "Tap again to delete everything" empties the app and returns to the empty Characters list.

## Phase 5: language

- [ ] More > Settings > Language: choose **Македонски**. Every menu, button and message on the main screens turns Macedonian at once (Characters, a sheet, Spells, Inventory, Dice, Combat, Journal, Backup, Settings). Spell, monster and item names stay English by design.
- [ ] Change the phone's language to Macedonian in Android settings and set the app's language to "Phone language": the app follows. Set it back to English.
- [ ] Read through the Macedonian text on the screens you use most and note anything that sounds wrong or too literal. Send me the corrections (or edit `src/i18n/locales/mk.json`).
- [ ] Counted text reads right: a short rest with 1 hit die vs several; "Ended after 1 round" vs rounds.

## Phase 5: polish

- [ ] Home screen: the app icon is the red treasure-chest "mimic" with a tongue. Long-press the icon: no clipping in round and squircle masks. With a themed icon (Android 13+ "Themed icons" in wallpaper settings) it shows as a single-colour chest with the face and bands visible.
- [ ] Launch the app (cold start): a splash with the chest on a light background; in dark mode a dark background.
- [ ] Open a character sheet, a combat encounter or a note on a slow moment: grey placeholder blocks pulse briefly instead of a blank screen. With "Remove animations" on they stay still.
- [ ] Empty lists (no characters, encounters, notes, homebrew) show an icon, a heading and a hint.
- [ ] Keyboard: open Journal > New note and tap the body field; the field stays visible above the keyboard. Same in Settings, the Homebrew editor and the combat tracker's "Amount" box (inside the bottom sheet).
- [ ] Bottom sheets (Move item, Cast spell, Combatant) end above the navigation bar or gesture bar, with no buttons hidden behind it. Try both 3-button and gesture navigation.
- [ ] Haptics: slot circles, Next turn, casting a spell and finishing a rest give a light tap; More > Settings > "Vibrate on buttons" turns them off.
- [ ] Status bar and navigation bar are not covered by content on any screen (edge-to-edge).

## Phase 5: performance

- [ ] In a development build open More > **Performance (dev)** and press **Run benchmark**. Copy the table into `docs/thesis/perf.md` (last column of the targets table).
- [ ] Use the app for a few minutes (open sheets, search, roll dice), then open the screen again and note the "startup" and "sheet" lines.
- [ ] Create about 15 characters (the test button on the Characters list adds one at a time in development builds) and open the list: it appears at once, and changing hit points on a sheet does not make the list below stutter.
- [ ] Cold start of the release build: force-stop the app, then `adb shell am start -W -n <package>/.MainActivity` and note `TotalTime`.
