# 08: Safety and release

**What to build:** Protection for app-owned data and the first release. A daily copy of the database, export and import of app-owned data, the orphans list, and releases with automatic updates as in Rinse M8.

**Blocked by:** 04, 05, 06, 07

**Status:** ready-for-agent

- [ ] On launch, a copy of the database is made with `VACUUM INTO` once a day, keeping the last 7
- [ ] Settings exports app-owned data (shipments, learned abbreviations) as JSON and imports it again
- [ ] Settings lists orphans with a count, and each can be deleted
- [ ] macOS, Windows and Linux bundles on GitHub Releases, with `plugin-updater` updates
- [ ] A WCAG 2.2 AA pass over every view, in light and dark
