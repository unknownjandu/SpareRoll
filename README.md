# Spare Roll

A disposable camera for one event. Guests scan a QR code, shoot in the browser, and the photos stay with you until you open the album. There is nothing to install and no guest account.

This is the public project. It runs with demo names and no secrets. Clone it into a private repository, change the settings, and host that copy for the real day.

Spare Roll is independent. It is not Disposable, Revel, or any other hosted wedding camera.

## Try it with nothing to connect

```bash
npm install
npm run dev
```

Open the address Next prints. You can walk the whole event without a Google account, a Blob store, or a password:

1. Open **Host desk** and add a sample roll. The album, the wall, hide, and download all work on those photos.
2. Open the camera. On a laptop it uses the webcam. You can also choose a photo from the computer.
3. The album is open in the demo, so you can see photos right away.

Photos from this local run stay in a `.data` folder on your machine. That folder is gitignored. Nothing in the repo points at Google Drive, an Apps Script, or a private folder link.

To see the locked album, create `.env.local` (also gitignored):

```bash
REVEAL_AT=2099-01-01T00:00:00+00:00
```

Restart `npm run dev`. Guests see a countdown and a grid of smudges. The host desk still shows the real photos.

## Make it your event

1. Clone this repository into a **private** repository. Leave the public project on the demo names.
2. Set the variables in [`.env.example`](.env.example) in your host's settings, or in `.env.local` if you run it yourself. Do not commit them.
3. Deploy that private copy. Print the QR code from the live address on the host desk, not from a preview address.

There is no Google Drive step. A Drive link or an Apps Script URL ends up in the deployed site if you put it in the project, which is the thing this setup avoids. Photos live in one of two places:

- **Your own machine or a Node server.** `npm run build && npm start`. Files go in `.data`. Back that folder up. No token required.
- **Vercel.** Import the private repository, create a **private** Blob store, and connect it to the project. Vercel adds `BLOB_STORE_ID` or `BLOB_READ_WRITE_TOKEN` for you. The app never prints those values. The host desk only says that a private store is connected.

If you deploy to Vercel without a Blob store, the site still opens and the host desk tells you photos will not last.

Set `HOST_PASSWORD` before you share the address. Until you do, anyone who can open `/host` can hide photos, delete them, and download the album. The guest page does not ask for that password.

The guest site sends `noindex`. The album URL is unlisted, not a login. Anyone with the QR code can take photos until you close the camera from the host desk, or until their phone hits the roll limit.

## What a guest does

1. Scan the code on the table. The page opens. There is no app.
2. Shoot. Each phone gets its own roll. The counter shows photos taken against the limit you set. `0` means no limit.
3. Close the page when they are done. If the network drops, the photo stays on the phone and sends the next time they open the page with a connection.

The in-page camera is a viewfinder. "Use the phone camera" opens the phone's own camera instead. Either way, the browser resizes the photo so it can be sent on venue wifi and through a normal host request limit. A web page cannot use the phone's full HDR camera pipeline.

## What you do on the day

- **Host desk** (`/host`): the QR code, a poster, the wall, sample photos, hide, delete, download, and a switch to close the camera.
- **Wall** (`/wall`): a full-screen slideshow. Open it from the host's browser if you want to see photos before the reveal. Guests only see it once the album is open, or immediately if `FEED_MODE=immediate`.
- **Print** (`/print`): an A4 poster and a smaller table card.

`FEED_MODE=delayed` hides the album until `REVEAL_AT`. `FEED_MODE=immediate` shows photos as they arrive, which suits a screen in the room.

## Settings

| Variable | Default | |
| --- | --- | --- |
| `EVENT_NAME` | Alex & Jordan | Names on the welcome page, poster, and album |
| `EVENT_TAGLINE` | One roll for the whole table… | The line under the names |
| `EVENT_DATE` | Saturday 14 June | Shown as written |
| `EVENT_PLACE` | The walled garden | Shown next to the date |
| `REVEAL_AT` | open | ISO time. Blank or `open` shows the album now |
| `SHOTS_PER_GUEST` | 10 | `0` for no limit. The server enforces it per phone |
| `ASK_NAME` | true | Optional name. Guests can leave it blank |
| `CAMERA_MODE` | inpage | `native` opens the phone camera first |
| `FEED_MODE` | delayed | `immediate` for a live album and wall |
| `ALLOW_LIBRARY` | true | `false` hides "choose a photo" |
| `FILM_LOOK` | false | Warm filter, which re-encodes the photo |
| `HOST_PASSWORD` | empty | Locks the host desk and the download |
| `STORAGE` | auto | `local`, `blob`, or `auto` |
| `DATA_DIR` | `.data` | Local folder. On Vercel only a `/tmp/...` path is used, and it does not last |
| `BLOB_STORE_ID` | empty | From a private Vercel Blob store |
| `BLOB_READ_WRITE_TOKEN` | empty | The other way Vercel connects that store |

Changing a variable needs a restart locally, and a new deployment on Vercel.

## Develop

```bash
npm test
npm run lint
npm run build
```

The photo store is behind `PhotoStore` in `lib/store-local.ts`. A private fork can add another place to keep files by implementing that same interface. Keep tokens and folder addresses in the environment, and keep them out of the client.

## License

[MIT](LICENSE)
