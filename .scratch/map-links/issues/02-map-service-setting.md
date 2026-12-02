# 02: Map service setting

**What to build:** Settings gets a "Map service" choice of Apple Maps, Google Maps or OpenStreetMap, defaulting to Apple Maps and remembered between launches, the way the appearance setting is. The ship-to link on the order page opens in the chosen service.

**Blocked by:** 01 (Ship-to address opens in a map)

**Status:** ready-for-agent

- [ ] Settings offers the three services and shows the current one
- [ ] The choice persists across restarts and defaults to Apple Maps
- [ ] The ship-to link opens in the chosen service
- [ ] The helper's unit test covers the URL of all three services
