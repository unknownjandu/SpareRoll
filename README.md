# Spare Roll

A self-hosted event camera. Guests scan a QR code, take photos on their phones and share an album. The event host owns the Google Drive folder and controls when the album opens.

## Set up your event

1. Install Node.js 22.13 or newer and run `npm ci` in the project directory.
2. Copy [.env.example](.env.example) to `.env.local` in the project root. Use `Copy-Item .env.example .env.local` in PowerShell or `cp .env.example .env.local` on macOS and Linux.
3. Set a unique `HOST_PASSWORD`. Fill in the event details and choose the camera, roll limit and reveal settings in that same file. With a blank reveal time, the album opens immediately.
4. Connect a Google Drive folder using one of the methods below.
5. Run `npm run config:check`, then `npm run dev`. Open the local address printed in the terminal. Sign in at `/host`, add a sample roll, confirm the photos appear in your folder and remove the samples.

You can preview the app before connecting Drive. Uploads need working Drive access. The host desk, moderation and exports require a password. The configuration check runs offline and reports missing or invalid settings by name.

## Layout options

Choose defaults in `.env.local` and restart the app.

| Setting | Options |
| --- | --- |
| `WELCOME_LAYOUT` | `split` (default) puts the guide beside the event on wide screens. `invitation` centers the event details above the guide. `compact` puts instructions in an expandable section beneath the camera controls. |
| `ALBUM_LAYOUT` | `masonry` (default) preserves photo proportions in columns. `grid` shows square thumbnails. `feed` shows one photo per row. Guests can switch views in the open album. |
| `PRINT_LAYOUT` | `both` (default), `poster` or `card` selects the QR sheets. Hosts can change this in the print preview. |

## Connect Google Drive

Use a dedicated folder for each event. The app stores the album index in `_spare-roll.json` and photos in numbered guest folders.

**Personal Drive or Google Workspace with OAuth**

1. Create or select a [Google Cloud project](https://console.cloud.google.com/), enable the Google Drive API, configure the OAuth consent screen and create a **Desktop app** OAuth client. If the consent screen is in testing, add the event owner as a test user. External apps in testing can receive refresh tokens that expire after seven days. Check the [Google OAuth token guidance](https://developers.google.com/identity/protocols/oauth2#expiration) before relying on a testing grant for an event.
2. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env.local`. Leave `GOOGLE_DRIVE_FOLDER_ID` blank to create a folder with access limited to app files. To reuse an existing folder, enter its ID first. That flow requests Drive access so it can open a folder created outside the app.
3. Run `npm run drive:login` on your computer and open the printed address there. Sign in with the account that will store the photos. Copy the refresh token and folder ID printed in your terminal into `.env.local`.

**Workspace shared drive with a service account**

Enable the Drive API, grant the service account access to the shared drive folder, and give it permission to create, rename and delete files for full host functionality. Set the folder ID and one of the service account credential formats in `.env.local`. The template accepts the JSON key, base64-encoded JSON, or separate email and private key values. This method skips the interactive login. See [Google Drive storage and permissions](https://developers.google.com/workspace/drive/api/guides/handle-errors#storageQuotaExceeded).

## Deploy and use

Deploy the repository to a Node.js host such as Vercel. Add the same settings from `.env.local` to the host's environment and restart or redeploy. For a self-hosted production server, run `npm run build` and `npm start`. Use HTTPS for the guest-facing address so phones can access the viewfinder.

- **Host desk** (`/host`) provides the QR code, upload switch, sample roll, moderation and ZIP export.
- **Print** (`/print`) prepares a poster and table cards. Open it at the final guest-facing address before printing. The QR uses the current site address.
- **Album** (`/album`) and **wall** (`/wall`) follow the reveal settings. A signed-in host can see photos before the reveal.
- **Camera** (`/camera`) keeps unsent photos on the phone and retries when guests reopen it with a connection.

## Development

Run `npm test`, `npm run lint` and `npm run build`. Tests use an in-memory Drive implementation. Build and test work without event credentials. Keep real settings and downloaded Google keys outside version control.

If your build environment blocks local connections between Turbopack workers, use `npm run build -- --webpack` for the production build.

## License

The application uses the [MIT license](LICENSE). The bundled Outfit and Fraunces fonts use the [SIL Open Font License](public/fonts/OFL.txt).

