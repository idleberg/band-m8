# Mirrored and app-owned data are kept apart

Band M8 copies all Bandcamp data it reads into one local SQLite database, so search, filtering and sorting run locally rather than against the API's limited query parameters. Every table holds either mirrored data, which Bandcamp owns and a sync overwrites, or app-owned data, which only Band M8 holds, linked by Bandcamp ID. A sync never changes or deletes app-owned data. Its counterpart may disappear, leaving an orphan, which is kept. So the mirrored tables can be dropped and rebuilt at any time, while the app-owned tables are the only thing that needs backing up.

## Consequences

Bandcamp accepts tracking details through `update_shipped` but never returns them, so shipments are app-owned data even though Bandcamp holds a copy.
