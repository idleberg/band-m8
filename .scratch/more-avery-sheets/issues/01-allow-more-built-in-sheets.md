# 01: Let the built-in templates hold more than one sheet

**What to build:** A prefactor with no visible change. The Avery 3660 test stops insisting it's the only built-in template and checks instead that it stays the first, so it remains the default and a remembered pick still finds it. The sheet tickets after this one can then each add a template without touching the same assertion.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The 3660 test passes with more than one built-in template, and fails if 3660 isn't the first
- [x] Existing tests pass
