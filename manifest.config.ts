import { defineManifest } from '@crxjs/vite-plugin';
import oauth from './oauth.config.json' with { type: 'json' };
import pkg from './package.json' with { type: 'json' };

export interface ManifestEnv {
  GOOGLE_OAUTH_CLIENT_ID?: string;
  EXTENSION_KEY?: string;
}

/**
 * The project's OAuth client ID and the public key that pins the extension ID are committed in
 * oauth.config.json (neither is secret). Values in .env override them, for forks that use
 * their own Google Cloud OAuth client.
 */
export function makeManifest(env: ManifestEnv) {
  const clientId = env.GOOGLE_OAUTH_CLIENT_ID || oauth.googleOAuthClientId;
  const key = env.EXTENSION_KEY || oauth.extensionKey;
  if (Boolean(env.GOOGLE_OAUTH_CLIENT_ID) !== Boolean(env.EXTENSION_KEY)) {
    console.warn(
      '\n[recipe-scraper] .env sets only one of GOOGLE_OAUTH_CLIENT_ID and EXTENSION_KEY. They must belong to the same OAuth client, or sign-in will fail. See docs/setup.md.\n',
    );
  }
  return defineManifest({
    manifest_version: 3,
    name: 'Recipe Scraper',
    version: pkg.version,
    description: pkg.description,
    // A fixed public key keeps the extension ID stable, which the OAuth client requires.
    key,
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
