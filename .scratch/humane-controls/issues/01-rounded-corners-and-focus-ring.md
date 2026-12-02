# 01: Rounded corners and an outer focus ring

**What to build:** Controls get softer edges, loosely after bsky.app. Buttons, selects, the open select menu and the flyout have small rounded corners, one radius shared by all of them. Keyboard focus shows a ring that sits just outside the control and follows its rounded corners, instead of thickening the border as now. Tabs get the same rounded ring.

The select menu and the flyout clip their content to the rounded corners, so their entries keep the focus ring inside the entry. The open select menu sits a small gap below the select rather than sharing its bottom border, since rounded corners can't share a line.

Checkboxes, the progress bar and tables stay as they are.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [ ] Buttons, selects, the open select menu and the flyout have rounded corners in the same radius
- [ ] Tabbing to a button, select or tab shows a ring outside it that follows its rounded corners, in light and dark
- [ ] A focused button's ring isn't hidden by the button next to it
- [ ] Moving through the flyout or a select menu with the arrow keys shows the ring inside the entry, not cut off at the menu's edge
