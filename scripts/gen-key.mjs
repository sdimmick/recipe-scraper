// Generates an RSA key pair that pins the extension's ID.
// Writes EXTENSION_KEY (the public key) to .env, saves the private key to .keys/extension.pem,
// and prints the resulting extension ID to register with your Google OAuth client.
import { generateKeyPairSync, createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const envPath = '.env';
const env = existsSync(envPath) ? readFileSync(envPath, 'utf8') : '';
const existing = env.match(/^EXTENSION_KEY=(.+)$/m)?.[1]?.trim();

function extensionIdFromKey(base64Der) {
  const hash = createHash('sha256').update(Buffer.from(base64Der, 'base64')).digest('hex');
  return [...hash.slice(0, 32)].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');
}

if (existing) {
  console.log('EXTENSION_KEY already set in .env.');
  console.log(`Extension ID: ${extensionIdFromKey(existing)}`);
  process.exit(0);
}

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const publicDer = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
mkdirSync('.keys', { recursive: true });
writeFileSync('.keys/extension.pem', privateKey.export({ type: 'pkcs8', format: 'pem' }), {
  mode: 0o600,
});

const line = `EXTENSION_KEY=${publicDer}`;
const next = /^EXTENSION_KEY=.*$/m.test(env)
  ? env.replace(/^EXTENSION_KEY=.*$/m, line)
  : `${env}${env && !env.endsWith('\n') ? '\n' : ''}${line}\n`;
writeFileSync(envPath, next);

console.log(
  'Wrote EXTENSION_KEY to .env and the private key to .keys/extension.pem (git-ignored).',
);
console.log(`Extension ID: ${extensionIdFromKey(publicDer)}`);
