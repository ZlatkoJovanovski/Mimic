# Accessibility audit

Target: WCAG 2.2 AA for the parts that apply to a native app, on Android with TalkBack, large text
and reduced motion. This document records what is checked automatically on every test run, what
was fixed during the pass, and what still has to be confirmed by hand on a device.

Status: **automated checks done and passing; manual TalkBack and Accessibility Scanner runs pending**
(see "Manual checklist" below). No critical issue is known.

## 1. Automated checks (run with `npm test`)

| Check                                                                                                                                                        | Where                                                                          | Covers                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every `Pressable` has an `accessibilityRole`, every `TextInput` has an `accessibilityLabel`, no unlabelled `Switch` or `TouchableOpacity`                    | `src/test/a11y-static.test.ts`                                                 | Every screen and component in `src/` (static scan of the source)                                                                                                                                                                                                                                                                                                                              |
| Every focusable control in a rendered screen has a name (its label, or the text inside it) and a role; text fields have labels; hidden decoration is ignored | `src/test/a11y.ts`, used by an "accessibility" test in each screen's test file | Characters list and menu, character sheet (overview, skills, combat, features), level-up, edit, spells tab and cast sheet, inventory tab and move sheet, rest screens, dice screen, combat list / encounter / combatant sheet / add screen (three tabs), journal list, editor and character notes, homebrew list and the five editors, backup (with preview), settings (with the reset steps) |
| Colour contrast of every text/background pair in both themes                                                                                                 | `src/theme/contrast.test.ts`                                                   | See the table below                                                                                                                                                                                                                                                                                                                                                                           |
| Reduced motion                                                                                                                                               | `src/components/ui/reduce-motion.test.tsx`                                     | Sheets open without animation when the system asks to reduce motion                                                                                                                                                                                                                                                                                                                           |

The checker itself is tested (`src/test/a11y-helper.test.tsx`): it reports a button with no name, a
pressable with no role, a text field with no label, and ignores elements hidden from screen readers.

### Contrast (WCAG AA: 4.5:1 for text, 3:1 for graphics)

| Pair                                    | Light | Dark  |
| --------------------------------------- | ----- | ----- |
| text on surface                         | 16.16 | 15.78 |
| text on cards                           | 14.43 | 14.26 |
| muted text on surface                   | 5.79  | 7.93  |
| muted text on cards                     | 5.17  | 7.17  |
| highlighted (primary) text on surface   | 8.39  | 5.06  |
| highlighted text on cards               | 7.49  | 4.57  |
| button / selected chip label on primary | 8.94  | 5.23  |
| danger button label on danger           | 6.54  | 6.94  |
| error text on surface                   | 6.13  | 6.72  |
| concentration marks on surface          | 6.46  | 8.20  |
| snackbar message on its bar             | 16.16 | 15.78 |
| snackbar action on its bar              | 12.26 | 7.59  |
| spell slot marks (graphic)              | 6.05  | 8.06  |
| hit point bar (graphic)                 | 5.07  | 6.49  |
| healthy hit point bar (graphic)         | 4.73  | 9.79  |

## 2. Fixed during this pass

- **Snackbar in dark mode** used hard-coded white text on a bar that is nearly white in the dark
  theme (unreadable). It now uses theme colours chosen for both themes.
- **Character list hit point bar** used fixed colours; it now uses the theme's tested colours.
- **Reduced motion**: bottom sheets no longer animate when the system setting is on.
- **Large text**: the ability cards (three per row) cap their text growth at 1.5×; everything else
  scales fully and wraps (no fixed-height text containers exist in the app).

## 3. Design decisions that support accessibility

- Touch targets: buttons, chips, list rows and steppers are at least 48 dp; spell slot circles are
  drawn 24 dp but have a 48 dp touch area.
- Nothing depends on a gesture alone. There is no drag-and-drop. The long-press menu on a character card (duplicate, export, delete) is also offered as a TalkBack action ("More actions" in the actions menu), and the card opens normally on tap.
- Colour is never the only signal: hit points are always written out; selected chips and options
  carry `accessibilityState.selected`; the current combat turn is announced in words and marked
  with a symbol and a thick border; conditions are listed by name.
- Steppers are `adjustable` (swipe up/down to change) and also have buttons.
- Results that appear after an action (dice results, spell cast status, rest summary, form errors,
  concentration save) are in live regions, so they are announced.
- Headings are marked (`accessibilityRole="header"`) so screen reader users can jump between sections.
- Icon-only controls (the tab bar, the add button) have text labels for screen readers; the tab bar
  shows no visible text by design, the page title carries it.
- Every destructive action needs a second confirmation that is announced.

## 4. Manual checklist (needs the phone)

Run with TalkBack on (Settings > Accessibility > TalkBack) and then with the Accessibility Scanner
app from Google Play. Tick a box when the screen works; write down anything else.

### TalkBack

- [ ] Tab bar: five tabs are announced by name (Characters, Combat, Dice, Compendium, More).
- [ ] Characters list: a card reads name, race and class, hit points; double tap opens it; the TalkBack actions menu has "More actions" which opens the menu.
- [ ] Create a character with the wizard using only TalkBack. Option cards announce "selected".
- [ ] Sheet: swipe through Overview: each number says what it is; tapping opens the breakdown.
- [ ] Sheet > Combat: change hit points; the new value is announced. Roll an attack: the result toast is read out.
- [ ] Spells: slot circles say "Level 1 slot 2 of 4, available. Tap to use it." Casting a spell reads the status line.
- [ ] Dice: the result is announced after rolling without moving focus.
- [ ] Inventory and Journal: forms can be filled in; the keyboard does not hide the focused field.
- [ ] Combat tracker: the current turn is read as "current turn"; the combatant sheet can be used.
- [ ] Settings, Backup: switches announce their state. Reset flow is understandable.

### Large text and display size

- [ ] Settings > Display > Font size: largest, and Display size: largest. Open the Overview and Skills tabs, a spell list, the inventory and the dice screen. Nothing is cut off, nothing overlaps; long lines wrap.
- [ ] Landscape: forms and sheets scroll.

### Other

- [ ] Settings > Accessibility > Remove animations: sheets appear without sliding.
- [ ] Accessibility Scanner: scan Characters, Sheet (all tabs), Spells, Combat tracker, Dice, Settings. Record any "Touch target", "Item label" or "Text contrast" suggestion here and fix those.
- [ ] Dark and light theme both readable outdoors-bright and dim.

## 5. Known limitations

- The tab bar is icon-only. The tab names are announced by screen readers but are not visible;
  this is a design choice and the screen title shows where you are. A setting to show labels may be added.
- The app is English only until the translation task (P5.7).
- The Markdown preview in the journal reads as plain text without list or heading semantics.
