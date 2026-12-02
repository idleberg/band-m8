# 02: Subtle grey hover

**What to build:** Hovering a button or a closed select adds a light grey tint over its background instead of inverting it to ink. Pressed buttons and the current page's button stay inverted, since that's their state, not a hover.

The tint is a mix of the control's own text colour, so it reads as grey on paper and as a lighter shade on the coloured surfaces: the toast, the error banner and the update banner. Those need no hover overrides of their own any more.

Flyout entries keep their indigo hover with light text, destructive buttons still turn red on hover, and tabs and the status bar keep their own hover.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Hovering a button or a closed select tints it light grey and keeps its text and border colour
- [ ] A select keeps its `v` while hovered
- [ ] Pressed and current-page buttons still show inverted, hovered or not
- [ ] On the toast and the error and update banners, a hovered button is tinted visibly but subtly
- [ ] Flyout entries, destructive buttons, tabs and status bar buttons hover as before
