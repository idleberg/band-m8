# 02: Packing slip

**What to build:** A "Packing slip" button on the order page opens the system print dialog with a one-page packing slip for the order:

- the ship-to address
- the order date and payment ID as its reference
- the physical order items, with option, SKU and quantity
- the buyer note, when there is one

No prices and no digital sales. Saving as PDF goes through the print dialog: "Save as PDF" on macOS, "Microsoft Print to PDF" on Windows. Nothing outside the slip is printed.

First check whether `window.print()` opens the print dialog in the Tauri webview on macOS and Windows. If it doesn't, print through the webview's own print from a small Rust command. Record what was found under Comments and in the spec's To Verify.

The packing slip takes one order, so batch printing (see the spec's Later) can render it once per order with a page break between them.

**Blocked by:** 01

**Status:** wontfix

Removed after it was built: the receipt (04) goes in the parcel instead. The Comments below still hold for printing the receipt.

- [ ] The button opens the print dialog on macOS and Windows
- [ ] The printout is the packing slip alone, on one page for a typical order, in A4 and US Letter
- [x] It shows no prices and no digital sales
- [x] An order with only digital sales has no Packing slip button
- [ ] Saving as PDF from the dialog gives the same packing slip
- [x] Whether `window.print()` works is recorded under Comments
- [x] The glossary defines **Packing slip**

## Comments

### Does `window.print()` work in the Tauri webview?

**Result: yes, once the capability allows it. No Rust command is needed.** Found by reading Tauri 2.12.7 and wry 0.57.4, not yet by clicking in the built app:

- **macOS**: WKWebView ignores `window.print()`, so Tauri's webview plugin replaces it with an init script (`tauri/src/webview/scripts/print.js`) that invokes `plugin:webview|print`, which runs wry's native `printOperationWithPrintInfo:` print dialog. That command needs `core:webview:allow-print`, which `core:default` leaves out, so without it the call is rejected and nothing opens. It's now in `src-tauri/capabilities/default.json`.
- **Windows**: WebView2 handles `window.print()` itself; wry's own `print()` just evaluates `window.print()`. No permission is involved.

On macOS the replaced `window.print()` returns a promise, so the button catches it into the error banner.

**Agent:** Built. `PackingSlip.svelte` takes one order and is in the order page, hidden on screen. In print, it hides every element that neither holds the slip nor sits in it, undoes the window layout (`body` height, `main` scrolling) and forces the light palette, so dark appearance doesn't print pale ink. `@page` sets only margins, so A4 or US Letter comes from the dialog. The sender is the band's name until issue 04's seller details. `PackingSlip.test.ts` renders it with `svelte/server` for content. Left for a human: open the dialog on macOS and Windows, check it fits one page in A4 and US Letter, and save as PDF.
