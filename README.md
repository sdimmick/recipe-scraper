# Recipe Scraper

A Chrome extension that saves the recipe on the current page as a clean Google Doc in your
Google Drive, with one click. It keeps the ingredients, instructions, the author's tips and a
link back to the original page, and leaves out the life story, the ads and everything else.

## How it works

1. Click the toolbar button on a recipe page.
2. The first time, connect Google Drive and name a folder (default: **Recipes**).
3. The page is read locally in your browser:
   - **schema.org JSON-LD** `Recipe` data (most recipe sites have it), then
   - **schema.org microdata**, then
   - **the page layout**: "Ingredients" and "Instructions" headings with the lists and
     paragraphs under them, for blogs without a recipe card or with empty recipe data, then
   - **Chrome's on-device AI** (Gemini Nano) as a last resort, where your device supports it.
   - Tips and notes come from popular recipe-card plugins (WP Recipe Maker, Tasty Recipes,
     Mediavine Create, …) or "Notes" / "Tips" sections.
4. A Google Doc is created in your folder, with the title, source link, yield and times,
   ingredients (quantity in bold), numbered instructions (grouped by section) and tips.

## Privacy

- **No servers.** There's no backend, analytics or telemetry. The only network requests go to
  Google's APIs, to save the doc to _your_ Drive.
- **Minimal access.** It uses the `drive.file` scope only, so the extension can see just the
  files and folders it created, never the rest of your Drive.
- **Runs on demand.** Nothing runs on pages until you click the button (`activeTab`).
- **AI stays on your device.** The fallback uses Chrome's built-in model, and page text never
  leaves your computer.

## Development

Requires Node 22+.

```sh
npm install
npm run gen-key        # pins the extension ID (see docs/setup.md)
# put GOOGLE_OAUTH_CLIENT_ID in .env (see docs/setup.md)
npm run build          # → dist/, load it unpacked in chrome://extensions
npm run dev            # watch mode
npm test               # unit tests (Vitest + jsdom)
npm run lint && npm run typecheck
```

You need your own Google Cloud OAuth client to sign in. Setup takes about 5 minutes; see
**[docs/setup.md](docs/setup.md)**.

### Layout

```
src/
  popup/        toolbar popup: connect → folder setup → read page → save
  options/      settings: Drive connection, folder, AI fallback toggle
  background/   service worker: Drive writes (they finish even if the popup closes)
  lib/
    jsonld.ts, microdata.ts, tips.ts   extractors
    heuristic.ts, sections.ts          page-layout fallback (headings, lists)
    ingredients.ts, duration.ts, text.ts  parsing and cleanup
    recipe.ts   types + normalization     render.ts   Recipe → HTML for the Doc
    drive.ts, auth.ts, storage.ts       Google Drive + chrome.identity
    ai.ts       on-device Prompt API fallback
    snapshot.ts page capture via chrome.scripting
tests/          unit tests with HTML fixtures
```

## Contributing

Issues and PRs are welcome. The most useful contribution is a recipe page that gets parsed badly.
Add a trimmed fixture to `tests/fixtures/` along with a failing test.

## License

[MIT](LICENSE)
