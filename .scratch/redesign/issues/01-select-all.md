# 01: Select-all toggles cleanly

**What to build:** The header checkbox in a table with selectable rows ticks every row shown, and unticks them all when they already are, every time it's clicked. Today it reads whether all rows are ticked again while it changes them. With every row ticked, one click unticks only the first row and ticks the rest again, so repeated clicks scramble the selection. Select-all stays part of each table, so tables later split by year each get their own.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] With every row ticked, one click on the header checkbox unticks them all
- [x] With no row or only some rows ticked, one click ticks every row shown
- [x] Repeated clicks alternate between all and none, and the header checkbox's state matches every time
- [x] A filter that hides rows leaves ticked rows outside the shown set as they were
- [x] A test covers repeated clicks with all, none and some rows ticked
