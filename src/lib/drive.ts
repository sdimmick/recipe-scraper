import { getToken, invalidateToken } from './auth';
import type { Recipe } from './recipe';
import { renderRecipeHtml } from './render';
import { DEFAULT_FOLDER_NAME, getSettings, saveSettings } from './storage';

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const DOC_MIME = 'application/vnd.google-apps.document';

export class DriveError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'DriveError';
  }
}

/** fetch() against the Drive API with auth; on 401 drops the cached token and retries once. */
async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const token = await getToken(false);
    const res = await fetch(url, {
      ...init,
      headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}` },
    });
    if (res.status === 401 && attempt === 0) {
      await invalidateToken(token);
      continue;
    }
    return res;
  }
}

async function errorFrom(res: Response): Promise<DriveError> {
  let message = `Google Drive request failed (${res.status})`;
  try {
    const body = (await res.json()) as { error?: { message?: string } };
    if (body.error?.message) message = `Google Drive: ${body.error.message}`;
  } catch {
    // Non-JSON error body.
  }
  return new DriveError(res.status, message);
}

/** Escape a value for a Drive query string literal. */
export function driveQueryString(value: string): string {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

/**
 * Oldest non-trashed folder with this name that the extension created, on any device. With the
 * drive.file scope Drive only returns folders this app created, so a folder you made yourself
 * is never matched.
 */
async function findFolder(name: string): Promise<string | undefined> {
  const q = `mimeType = '${FOLDER_MIME}' and name = ${driveQueryString(name)} and trashed = false`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id)',
    orderBy: 'createdTime',
    pageSize: '1',
    spaces: 'drive',
  });
  const res = await driveFetch(`${API}/files?${params}`);
  if (!res.ok) throw await errorFrom(res);
  const { files } = (await res.json()) as { files?: { id: string }[] };
  return files?.[0]?.id;
}

async function createFolder(name: string): Promise<string> {
  const res = await driveFetch(`${API}/files?fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME }),
  });
  if (!res.ok) throw await errorFrom(res);
  const { id } = (await res.json()) as { id: string };
  return id;
}

/**
 * Use the folder with this name that the extension created earlier (for example from another
 * computer), or create one, and remember it as the recipes folder.
 */
export async function useFolder(name: string): Promise<string> {
  const id = (await findFolder(name)) ?? (await createFolder(name));
  await saveSettings({ folderId: id, folderName: name });
  return id;
}

/** The stored folder's id. If it was deleted or trashed, find or create one by the stored name. */
export async function ensureFolder(): Promise<string> {
  const { folderId, folderName } = await getSettings();
  if (folderId) {
    const res = await driveFetch(`${API}/files/${encodeURIComponent(folderId)}?fields=id,trashed`);
    if (res.ok) {
      const { trashed } = (await res.json()) as { trashed?: boolean };
      if (!trashed) return folderId;
    } else if (res.status !== 404) {
      throw await errorFrom(res);
    }
  }
  return useFolder(folderName || DEFAULT_FOLDER_NAME);
}

export function buildMultipartBody(metadata: object, html: string, boundary: string): string {
  return [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    '',
    html,
    `--${boundary}--`,
    '',
  ].join('\r\n');
}

export interface CreatedDoc {
  id: string;
  webViewLink: string;
}

/** Upload the rendered recipe as HTML, converted by Drive into a Google Doc in the recipes folder. */
export async function createRecipeDoc(recipe: Recipe): Promise<CreatedDoc> {
  const folderId = await ensureFolder();
  const boundary = `recipe-scraper-${crypto.randomUUID()}`;
  const metadata = { name: recipe.title, mimeType: DOC_MIME, parents: [folderId] };
  const res = await driveFetch(`${UPLOAD_API}/files?uploadType=multipart&fields=id,webViewLink`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: buildMultipartBody(metadata, renderRecipeHtml(recipe), boundary),
  });
  if (!res.ok) throw await errorFrom(res);
  const doc = (await res.json()) as Partial<CreatedDoc> & { id: string };
  return {
    id: doc.id,
    webViewLink: doc.webViewLink ?? `https://docs.google.com/document/d/${doc.id}/edit`,
  };
}
