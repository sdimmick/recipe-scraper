import { defineManifest } from '@crxjs/vite-plugin';
import pkg from './package.json' with { type: 'json' };

export interface ManifestEnv {
  GOOGLE_OAUTH_CLIENT_ID?: string;
  EXTENSION_KEY?: string;
}

const PLACEHOLDER_CLIENT_ID = 'REPLACE_ME.apps.googleusercontent.com';

export function makeManifest(env: ManifestEnv) {
  const clientId = env.GOOGLE_OAUTH_CLIENT_ID || PLACEHOLDER_CLIENT_ID;
  if (clientId === PLACEHOLDER_CLIENT_ID) {
    console.warn(
      '\n[recipe-scraper] GOOGLE_OAUTH_CLIENT_ID is not set in .env — Google Drive sign-in will fail. See docs/setup.md.\n',
    );
  }
  if (!env.EXTENSION_KEY) {
    console.warn(
      '\n[recipe-scraper] EXTENSION_KEY is not set in .env — the extension ID will not match your OAuth client and sign-in will fail. Run `npm run gen-key` or copy .env from your other machine. See docs/setup.md.\n',
    );
  }
  return defineManifest({
    manifest_version: 3,
    name: 'Recipe Scraper',
    version: pkg.version,
    description: pkg.description,
    // A fixed public key keeps the extension ID stable, which the OAuth client requires.
    ...(env.EXTENSION_KEY ? { key: env.EXTENSION_KEY } : {}),
    action: {
      default_title: 'Save recipe to Google Drive',
      default_popup: 'src/popup/index.html',
    },
    options_page: 'src/options/index.html',
    background: {
      service_worker: 'src/background/service-worker.ts',
      type: 'module',
    },
    permissions: ['activeTab', 'scripting', 'identity', 'storage'],
    host_permissions: ['https://www.googleapis.com/*', 'https://oauth2.googleapis.com/*'],
    oauth2: {
      client_id: clientId,
      scopes: ['https://www.googleapis.com/auth/drive.file'],
    },
  });
}
