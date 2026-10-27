# Spare Roll

A disposable camera for one event. Guests scan a QR code, shoot in the browser, and the photos land in **your Google Drive folder**. The album opens when you say. There is nothing to install and no guest account.

Spare Roll is independent. It is not Disposable, Revel, or any other hosted wedding camera.

## Google Drive

Photos are stored only in Google Drive. There is no disk folder and no Vercel Blob store.

The folder id, client secret, and refresh token stay in `.env.local` or in the host's environment settings. They are not committed, and the site never prints the Drive link.

### One-time setup

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project (or use one you already have).
2. Enable **Google Drive API**.
3. APIs & Services → OAuth consent screen. External is fine. Add your Google account as a test user while the app is in testing.
4. Credentials → Create credentials → OAuth client ID → **Desktop app**. Copy the client id and secret.
5. Copy `.env.example` to `.env.local` and paste:

```bash
GOOGLE_CLIENT_ID=....apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=...
```

6. Run `npm run drive:login`, open the printed URL, and sign in as the Google account that should own the wedding folder.
7. The script creates a Drive folder and prints `GOOGLE_REFRESH_TOKEN` and `GOOGLE_DRIVE_FOLDER_ID`. Put both in `.env.local`. On Vercel, add the same four `GOOGLE_*` keys in the project settings.

The folder looks like this:

```
Wedding photos/
  _spare-roll.json          (album index, not a guest photo)
  Guest 001 - iPhone - Sam/
    0001_photo0001.jpg
  Guest 002 - Pixel 8 - Priya/
```

If you already have a folder, put its id in `GOOGLE_DRIVE_FOLDER_ID` instead of using the one the script created. Share that folder with a service account only if you use a service account instead of a refresh token.

## Run it

```bash
npm install
npm run drive:login    # once, after the Google Cloud step
npm run dev
```

Open the address Next prints.

1. Open **Host desk**. If Drive is connected, add a sample roll. Those images go to Drive too; remove them before the day.
2. Open the camera. On a laptop it uses the webcam. You can also choose a photo from the computer.
3. The album is open in the demo names, so you can see photos as they arrive.

To see the locked album, set `REVEAL_AT` to a future time in `.env.local` and restart.

Until Drive is connected, the host desk says so and uploads are refused.

## Deploy

Import the private GitHub repository into Vercel (or another Node host). Set the same environment variables there. Print the QR from the live address, not from a preview address.

Set `HOST_PASSWORD` before you share the address. Until you do, anyone who can open `/host` can hide photos, delete them, and download the album. The guest page does not ask for that password.

The guest site sends `noindex`. Anyone with the QR code can take photos until you close the camera from the host desk, or until their phone hits the roll limit.

## What a guest does

1. Scan the code on the table. The page opens. There is no app.
2. Shoot. Each phone gets its own roll. The counter shows photos taken against the limit you set. `0` means no limit.
3. Close the page when they are done. If the network drops, the photo stays on the phone and sends the next time they open the page with a connection.

The in-page camera is a viewfinder. "Use the phone camera" opens the phone's own camera instead. Either way, the browser resizes the photo so it can be sent on venue wifi.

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
| `GOOGLE_CLIENT_ID` | empty | OAuth Desktop client id |
| `GOOGLE_CLIENT_SECRET` | empty | OAuth client secret |
| `GOOGLE_REFRESH_TOKEN` | empty | From `npm run drive:login` |
| `GOOGLE_DRIVE_FOLDER_ID` | empty | Drive folder that receives the photos |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | empty | Optional instead of the refresh token |

Changing a variable needs a restart locally, and a new deployment on Vercel.

## Develop

```bash
npm test
npm run lint
npm run build
```

## License

[MIT](LICENSE)
