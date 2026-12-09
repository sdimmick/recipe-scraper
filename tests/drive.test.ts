import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRecipeDoc, driveQueryString, ensureFolder, useFolder } from '../src/lib/drive';
import { parseIngredient } from '../src/lib/ingredients';
import type { Recipe } from '../src/lib/recipe';

const recipe: Recipe = {
  title: 'Toast',
  sourceUrl: 'https://example.com/toast',
  times: {},
  ingredients: [parseIngredient('1 slice bread')],
  instructions: [{ steps: ['Toast it.'] }],
  tips: [],
  extractedBy: 'json-ld',
};

let store: Record<string, unknown>;
let tokens: string[];
const fetchMock = vi.fn();

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  store = {};
  tokens = ['token-1', 'token-2'];
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('chrome', {
    identity: {
      getAuthToken: vi.fn(async () => ({ token: tokens[0] })),
      removeCachedAuthToken: vi.fn(async () => void tokens.shift()),
    },
    storage: {
      local: {
        get: vi.fn(async () => ({ ...store })),
        set: vi.fn(async (patch: Record<string, unknown>) => void Object.assign(store, patch)),
      },
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('useFolder', () => {
  it('reuses a folder the extension already created (e.g. on another computer)', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { files: [{ id: 'existing' }] }));
    expect(await useFolder('Recipes')).toBe('existing');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = new URL(fetchMock.mock.calls[0]![0] as string);
    expect(url.searchParams.get('q')).toBe(
      "mimeType = 'application/vnd.google-apps.folder' and name = 'Recipes' and trashed = false",
    );
    expect(url.searchParams.get('orderBy')).toBe('createdTime');
    expect(store).toMatchObject({ folderId: 'existing', folderName: 'Recipes' });
  });

  it('creates the folder when none exists', async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, { files: [] }))
      .mockResolvedValueOnce(json(200, { id: 'new' }));
    expect(await useFolder('Recipes')).toBe('new');
    const body = JSON.parse(fetchMock.mock.calls[1]![1].body as string);
    expect(body).toEqual({ name: 'Recipes', mimeType: 'application/vnd.google-apps.folder' });
    expect(store).toMatchObject({ folderId: 'new', folderName: 'Recipes' });
  });

  it('escapes quotes and backslashes in the query', () => {
    expect(driveQueryString("Mom's \\ Recipes")).toBe("'Mom\\'s \\\\ Recipes'");
  });
});

describe('ensureFolder', () => {
  it('reuses the stored folder', async () => {
    store.folderId = 'f1';
    fetchMock.mockResolvedValueOnce(json(200, { id: 'f1', trashed: false }));
    expect(await ensureFolder()).toBe('f1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('replaces a trashed folder, finding or creating one by the stored name', async () => {
    Object.assign(store, { folderId: 'f1', folderName: 'My Recipes' });
    fetchMock
      .mockResolvedValueOnce(json(200, { id: 'f1', trashed: true }))
      .mockResolvedValueOnce(json(200, { files: [] }))
      .mockResolvedValueOnce(json(200, { id: 'f2' }));
    expect(await ensureFolder()).toBe('f2');
    expect(new URL(fetchMock.mock.calls[1]![0] as string).searchParams.get('q')).toContain(
      "name = 'My Recipes'",
    );
    expect(store.folderId).toBe('f2');
  });

  it('switches to another folder of the same name when the stored one was deleted (404)', async () => {
    store.folderId = 'gone';
    fetchMock
      .mockResolvedValueOnce(json(404, { error: { message: 'File not found' } }))
      .mockResolvedValueOnce(json(200, { files: [{ id: 'other' }] }));
    expect(await ensureFolder()).toBe('other');
  });
});

describe('createRecipeDoc', () => {
  it('uploads HTML as a Google Doc into the folder', async () => {
    store.folderId = 'f1';
    fetchMock
      .mockResolvedValueOnce(json(200, { id: 'f1' }))
      .mockResolvedValueOnce(json(200, { id: 'd1', webViewLink: 'https://docs.google.com/d1' }));
    expect(await createRecipeDoc(recipe)).toEqual({
      id: 'd1',
      webViewLink: 'https://docs.google.com/d1',
    });

    const [url, init] = fetchMock.mock.calls[1]!;
    expect(url).toContain('/upload/drive/v3/files?uploadType=multipart');
    expect(init.headers.Authorization).toBe('Bearer token-1');
    const body = init.body as string;
    expect(body).toContain('"mimeType":"application/vnd.google-apps.document"');
    expect(body).toContain('"parents":["f1"]');
    expect(body).toContain('Content-Type: text/html; charset=UTF-8');
    expect(body).toContain('<h1>Toast</h1>');
  });

  it('refreshes an expired token once on 401', async () => {
    store.folderId = 'f1';
    fetchMock
      .mockResolvedValueOnce(json(401, {}))
      .mockResolvedValueOnce(json(200, { id: 'f1' }))
      .mockResolvedValueOnce(json(200, { id: 'd1', webViewLink: 'L' }));
    await createRecipeDoc(recipe);
    expect(fetchMock.mock.calls[1]![1].headers.Authorization).toBe('Bearer token-2');
  });

  it('surfaces Drive error messages', async () => {
    store.folderId = 'f1';
    fetchMock
      .mockResolvedValueOnce(json(200, { id: 'f1' }))
      .mockResolvedValueOnce(json(403, { error: { message: 'Rate limit exceeded' } }));
    await expect(createRecipeDoc(recipe)).rejects.toThrow('Google Drive: Rate limit exceeded');
  });
});
