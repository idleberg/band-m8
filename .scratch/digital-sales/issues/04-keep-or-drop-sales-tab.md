# 04: Keep or drop the Sales tab

**What to build:** Act on the user's decision after trying the Sales tab.

**Replace Orders:**

- Orders shows digital sales the way the Sales tab does, Type filter included, and the Sales tab goes.
- The palette and the table search find digital sales, and the palette opens a digital-only order.
- Add **Digital sale** to the glossary, and revise **Order item**, which today says it is what gets shipped.

**Throw it away:**

- The Sales tab goes.
- The sync no longer fetches the sales report.
- Its digital sales leave the database.
- The fixture from 02 can stay for a later attempt.

Either way, the app ends up with one Orders tab and no testing tab.

**Blocked by:** 03

**Status:** resolved

- [x] The user's decision is recorded under Comments
- [x] Only one Orders tab remains, and no testing tab
- [x] Replaced: Orders, the table search and the palette include digital sales, and the glossary defines Digital sale
- [ ] ~~Thrown away: no sync fetches the sales report, and no digital sales remain in the database~~ (not taken)

## Comments

- Decision: replace Orders. The Sales tab is gone, and Orders shows digital sales with the Type filter.
- The tab stays named Orders rather than Sales: the glossary's Order (everything bought in one payment) covers digital sales too, and the table, the palette's `o:` scope and the code all say order.
