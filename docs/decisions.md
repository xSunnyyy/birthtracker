# Decisions

Choices made on top of the original build brief.

- Name: First Light. US only, English. Hosted on Vercel.
- One family can record up to 4 children, with an "Add another child" section. Baby tasks repeat per child; mom's tasks do not.
- Birth date is day 0. "Day 3" means 3 days old.
- "Before you leave" ends when a parent taps "We're home". Unfinished tasks move to This week, marked "Do now".
- First pediatrician visit: the window is days 3 to 5, and it is overdue after day 5.
- Birth record has a third group, "Not added yet". "Needs follow-up" is only for repeat, waiting, or not-yet results.
- Linked follow-ups get "No date set" and appear in This week. The app never invents a medical deadline.
- Checking off a linked follow-up asks for the result. If skipped, the item stays in "Needs follow-up".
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
