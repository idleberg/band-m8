# 02: Sales report fixture for dev mode

**What to build:** Recording fixtures also records the sales report, anonymized like the orders, and dev mode answers sales report requests from it. Then fixture mode keeps working once a sync asks for the report, and shows digital and physical sales together.

Record the same span as the orders fixture, so a mixed cart appears in both. Anonymize buyer details the same way, keeping the IDs that link a report row to its order.

**Blocked by:** 01

**Status:** ready-for-agent

- [x] Recording fixtures saves an anonymized sales report next to the orders
- [x] Dev mode answers a sales report request from the fixture
- [x] No buyer details survive in the recorded fixture
- [x] The anonymizing test covers the sales report's buyer fields
