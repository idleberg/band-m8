# 10: Templates in export and import

**What to build:** Imported sticker templates go into the export Settings saves, and come back when that export is imported, like seller addresses. Importing the same export twice changes nothing, and a template already there by its id is kept. Exports from earlier versions, without templates, still import.

**Blocked by:** 09: Import your own template in Settings

**Status:** resolved

- [x] An export holds every imported template
- [x] Importing it on a fresh database brings them back, in the template picker too
- [x] Importing it twice leaves one of each
- [x] An export from the current and from earlier versions still imports
- [x] A test covers the round trip
