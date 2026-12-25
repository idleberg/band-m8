# Band M8

A desktop back office for [Bandcamp](https://bandcamp.com) sellers. Work through your orders, merch and sales with better search, filtering and sorting than Bandcamp's own dashboard.

> [!IMPORTANT]
> Band M8 needs a Bandcamp API key, that is, a client ID and secret. Bandcamp doesn't hand these out automatically: artist and label accounts have to [request API access](https://bandcamp.com/developer) first. Until then, you can try Band M8 in demo mode with sample data.

![Screenshot](https://raw.githubusercontent.com/idleberg/band-m8/main/.github/assets/screenshot-light.png)

## Features

- See the orders of every band your account reaches in one table, with filters and sortable columns
- Mark orders as shipped and keep carrier, tracking code and tracking URL for each parcel
- Print receipts and address stickers, on custom sticker sheets too
- Keep track of merch stock per option and shipping origin
- Find any order, merch item or band with the ⌘K / Ctrl+K palette
- Get notified of new paid orders
- Export orders as CSV

## Installation

Download the latest version for macOS, Windows or Linux from the [releases page](https://github.com/idleberg/band-m8/releases/latest).

On macOS, you can install using Homebrew:

```sh
brew install --cask idleberg/asahi/band-m8
```

On Windows, you can install using Scoop:

```sh
scoop bucket add idleberg https://github.com/idleberg/bucket
scoop install idleberg/band-m8
```

## License

This work is licensed under [The MIT License](LICENSE).
