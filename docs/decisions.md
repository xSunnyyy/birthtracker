# Decisions

Choices made on top of the original build brief.

- Name: First Light. US only, English. Hosted on Vercel.
- One family can record up to 4 children, with an "Add another child" section. Baby tasks repeat per child; mom's tasks do not.
- Birth date is day 0. "Day 3" means 3 days old.
- "Before you leave" ends when a parent taps "We're home". Unfinished tasks move to This week, marked "Do now".
- First pediatrician visit: the window is days 3 to 5, and it is overdue after day 5.
- Birth record has a third group, "Not added yet". "Needs follow-up" is only for repeat, waiting, or not-yet results.
- Linked follow-ups get "No date set" and appear in This week. The app never invents a medical deadline.
- Checking off a linked follow-up opens its result screen. Only a passed or normal result completes it. If skipped, both the to-do and the item stay open.
- Restore replaces everything after a confirmation, and offers an export first. Backups include photos and are not encrypted.
- Deleting an account leaves the family's data for the other parent. It is deleted when the last member leaves.
- When to call has no call buttons, only the reasons to call.
- No special handling for the iPhone status bar.
- Only the main text color may sit directly on the sky. Secondary text fails AA over the warm glow, so it stays on cards.
- Red is a crimson (`#A30F3F` light, `#FFA3BB` dark) so it can't be mistaken for the action color.
- Screens: `src/items.ts` lists all 16 items. Every entry screen is drawn from that list.
- A saved item opens with "Save", which returns to the record. A new one has "Save and next", which goes to the next empty item.
- A box left empty stays empty. It is never shown as zero.
- "Unusual" warnings only catch typos and unit mix-ups. The limits are not medical ranges.
- "Clear this answer" takes back a mistaken entry. The old value stays in history.
- Removing a child deletes their record, history and photos for good, after a confirmation. The first child can't be removed.
- Photos are shrunk to 2000px on the long side, which also removes their location data.
- To-dos are built from the birth record each time (`src/todos.ts`). Only a parent's own edits are stored.
- Until a twin's birth date is entered, their deadlines use their sibling's.
- Deleting a linked to-do hides it until the result changes to a different follow-up.
- Calendar downloads are all-day events with no alarms. The parent's calendar app decides on alerts.
- "We're still at the hospital" undoes "We're home".
- Settings has no phone numbers, because nothing in the app dials them.
- A backup is one JSON file with everything in it, photos and earlier values included. Every value is checked before a restore, and a restore either fully works or changes nothing.
- On iPhone a backup goes through the share sheet, because installed apps there have no downloads list.
- The summary includes notes but not photos. It lists what isn't recorded, so gaps are visible.
- Phones can drop or stall on-device storage. A dropped connection is reopened and retried. After 4 seconds without an answer, the app says so and uses a new connection for the next try.
- Hidden windows don't read storage until someone returns to them. On Android, tabs and the installed app share storage, and a paused window can lock it for the others.
