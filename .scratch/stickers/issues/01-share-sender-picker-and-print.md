# 01: Share the sender picker and print helper

**What to build:** A prefactor with no visible change. The order page's From/Return-to logic (the per-band seller address pick, remembered between visits) and its print call move into shared code, so the sticker preview can use them. The receipt preview behaves as before.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The pick made on the order page is still remembered, and picks saved before this change still apply
- [x] The receipt preview shows the same sender and prints as before
- [x] The print call that works around the macOS print command lives in one place
- [x] Existing tests pass
