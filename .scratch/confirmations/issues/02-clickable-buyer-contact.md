# 02: Clickable buyer email and phone

**What to build:** On the order page, the buyer's email address and phone number are links. The email opens a new message in the mail app; the phone number opens the system's call handler (FaceTime on macOS, Phone Link on Windows), which asks before it calls, so the app adds no confirmation of its own. They open outside the app, the same way tracking links do. Each shows only when the order has it, on its own line under the buyer's name, as now.

The receipt and packing slip print them as plain text, as before.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [ ] Clicking the buyer's email opens a new message to it in the mail app
- [ ] Clicking the buyer's phone number hands it to the system's call handler, with spaces and punctuation left out of the number dialled
- [ ] An order without an email or phone number shows no empty line or link for it
