# Privacy Policy

_Last updated: 1 January 2027. Applies to Band M8 0.1 and later._

Band M8 is a desktop app without user accounts, analytics, advertising or crash reporting. Your data stays on your computer, except for what this page lists under [What the app sends](#what-the-app-sends). The developer doesn't receive it.

## What the app stores on your computer

- **Orders:** a copy of your Bandcamp orders and digital sales, including [your buyers' personal data](#your-buyers-data)
- **Merch:** a copy of your bands, merch items, stock and shipping origins
- **Shipments:** the carrier, tracking code, tracking URL and ship date of each parcel you record
- **Seller addresses:** the names, addresses, notes and logos you add for receipts and stickers
- **Search shortcuts:** what you typed into the ⌘K / Ctrl+K palette and what you then picked, which can include a buyer's name
- **Settings:** your preferences, imported sticker templates, and the time and result of the last order check
- **Backups:** up to 7 daily copies of your orders, merch, shipments, seller addresses without logos, search shortcuts and sticker templates
- **Credentials:** only if you connect Bandcamp, your API client ID and secret, and a token that keeps you signed in
- **Cookies:** any that Bandcamp sets when the app connects to it

### Your buyers' data

The orders contain what Bandcamp gives you about each buyer: name, email address, phone number, shipping address, their note to you, what they bought and paid, and payment IDs. The app uses this to show and search your orders, print receipts and stickers, and notify you about new orders.

- **Notifications** show the buyer's name and what they bought. Your operating system may keep them in its notification history.
- **Order exports**, and receipts you save as PDF, contain buyer data too. They are saved where you choose, and the app doesn't keep track of them.

## What the app sends

Like any internet connection, each of these requests shows your IP address to the service that receives it. That service's own privacy policy covers what it does with the data.

### Always

The app asks GitHub (`github.com`) for the latest version at launch and every 6 hours. If you install an update, it downloads it from there.

On Windows, the installer also downloads Microsoft WebView2 from Microsoft if your computer doesn't have it.

### Only if you connect Bandcamp

The app connects to `bandcamp.com`. While you're connected, it sends:

- your client ID, client secret and tokens, to sign in
- requests for your bands, orders, sales, merch and shipping origins, at launch and when you sync
- requests for new orders, every 30 minutes unless you change this in Settings
- the ship date, carrier and tracking code of orders you mark as shipped, and whether Bandcamp should email the buyer. The tracking URL stays on your computer.
- changes you make to stock and SKUs
- any cookies Bandcamp has set

Demo mode uses sample data and sends nothing to Bandcamp.

### Only if you open a link

Links open in your browser or another app, outside Band M8. Two kinds can contain data about an order:

- **Map:** opening a shipping address sends it, without the buyer's name, to the map service chosen in Settings: Apple Maps, Google Maps or OpenStreetMap.
- **Tracking:** opening a tracking URL loads the page you entered, usually the carrier's.

## How your data is protected

- The app connects to Bandcamp and GitHub over HTTPS.
- Credentials are kept in your operating system's credential store, such as the macOS Keychain or Windows Credential Manager.
- App updates are signed, and the app checks the signature before it installs them.
- Other local data, including your buyers' data and the backups, isn't encrypted. Anyone with access to your user account on the computer can read it.

## How long data is kept, and how to delete it

Local data is kept until you delete it. Orders stay in the app even if Bandcamp no longer lists them.

- **Credentials:** choose Disconnect in Settings. You can delete the copied Bandcamp data in the same step.
- **Orders and merch:** choose Delete all mirrored data in Settings. This deletes the copy on your computer, not the data on Bandcamp. If you're still connected, the next sync fetches it again.
- **Seller addresses and sticker templates:** delete each one in Settings.
- **Shipments and search shortcuts:** Settings lists those whose order or item is no longer on Bandcamp, where you can delete each one. To remove the others, delete the app's folders.
- **Backups:** deleting data in the app **doesn't remove it from existing backups**. The app makes one backup a day, when it starts, and keeps the last 7. To remove them sooner, delete the `backups` folder inside the first folder listed for your system below.
- **Everything else:** quit the app and delete its folders:

| System  | Folders                                                                                                                                   |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Windows | `%APPDATA%\com.idleberg.band-m8` and `%LOCALAPPDATA%\com.idleberg.band-m8`                                                                |
| macOS   | `~/Library/Application Support/com.idleberg.band-m8`, `~/Library/Caches/com.idleberg.band-m8` and `~/Library/WebKit/com.idleberg.band-m8` |
| Linux   | `~/.config/com.idleberg.band-m8`, `~/.local/share/com.idleberg.band-m8` and `~/.cache/com.idleberg.band-m8`                               |

Uninstalling the app doesn't delete stored credentials, so **disconnect Bandcamp first**. On Windows, the uninstaller deletes the folders above only if you select the option to delete app data. Exported files always stay where you saved them until you delete them.

## Your choices

- Connecting Bandcamp is optional. You can try the app in demo mode without it, and you can disconnect at any time.
- You can change how often the app checks for new orders in Settings, or turn these checks and their notifications off.
- By default, the app keeps running in the menu bar or tray when you close its window, so the checks go on. You can turn this off in Settings.
- You can export your shipments, search shortcuts, seller addresses and sticker templates to a file. The file doesn't contain credentials or logos.

## Changes and contact

Changes to this policy are published on this page, and earlier versions are in the [file's history](https://github.com/idleberg/band-m8/commits/main/PRIVACY.md).

If you have a question, [open an issue](https://github.com/idleberg/band-m8/issues). Issues are public, so don't include personal information, yours or your buyers'.
