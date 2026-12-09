# Setup: Google Drive access

The extension signs in with `chrome.identity`, so it needs an OAuth client in a Google Cloud
project that **you** own. This is free, and no server is involved: Chrome talks to Google directly.
The only scope requested is `drive.file`, which lets the extension see only the files and folders
it creates.

## 1. Pin the extension ID

OAuth clients for Chrome extensions are tied to an extension ID. An unpacked extension's ID
normally depends on its folder path, so pin it with a key:

```sh
npm install
npm run gen-key
```

This writes `EXTENSION_KEY` to `.env`, saves the private key to `.keys/extension.pem` (git-ignored),
and prints the **extension ID**. Keep it for step 2.

## 2. Create the OAuth client

In the [Google Cloud console](https://console.cloud.google.com/):

1. **Create a project**, e.g. "Recipe Scraper".
2. **Enable the Google Drive API**: _APIs & Services → Library → Google Drive API → Enable_.
3. **Configure the consent screen** (_Google Auth Platform_):
   - _Branding_: enter an app name ("Recipe Scraper") and your support email.
   - _Audience_: choose **External**. While the app is in **Testing**, add your own Google
     account under **Test users**.
   - _Data access_: add the scope `https://www.googleapis.com/auth/drive.file`.
4. **Create the client**: _Clients → Create client → Application type: Chrome Extension_. For
   **Item ID**, paste the extension ID from step 1.
5. Copy the **Client ID** (`…apps.googleusercontent.com`) into `.env`:

   ```sh
   GOOGLE_OAUTH_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
   ```

## 3. Build and load

```sh
npm run build
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `dist/` folder.
3. Check that the ID shown matches the one from step 1.
4. Pin the extension, open a recipe page and click the toolbar button. The first time, you're
   asked to connect Google Drive and name your recipes folder.

During development, `npm run dev` rebuilds on change. Reload the extension in `chrome://extensions`
if a change doesn't show up.

## Troubleshooting

| Symptom                                              | Fix                                                                                            |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `OAuth2 request failed: bad client id`               | `GOOGLE_OAUTH_CLIENT_ID` is missing or wrong, or you didn't rebuild after editing `.env`.      |
| `OAuth2 not granted or revoked` / sign-in loops      | The extension ID doesn't match the client's Item ID. Re-run `npm run gen-key` to print the ID. |
| `Access blocked: app has not completed verification` | Add your account as a test user (step 2.3).                                                    |
| `Google Drive API has not been used in project …`    | Enable the Drive API (step 2.2).                                                               |

## On-device AI fallback

Pages without schema.org recipe data are read with Chrome's built-in Prompt API (Gemini Nano),
which runs locally. It needs a recent desktop Chrome on supported hardware. Check
`chrome://on-device-internals` for model status. The first use downloads the model after you
click to confirm. You can turn the fallback off in the extension's settings.
