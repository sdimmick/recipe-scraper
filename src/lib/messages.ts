import type { CreatedDoc } from './drive';
import type { Recipe } from './recipe';

export type Request = { type: 'save'; recipe: Recipe } | { type: 'createFolder'; name: string };

export type Response<T> =
  { ok: true; value: T } | { ok: false; error: string; notSignedIn?: boolean };

export interface ResponseMap {
  save: CreatedDoc;
  createFolder: string;
}

export async function send<K extends Request['type']>(
  request: Extract<Request, { type: K }>,
): Promise<ResponseMap[K]> {
  const res = (await chrome.runtime.sendMessage(request)) as Response<ResponseMap[K]> | undefined;
  if (!res) throw new Error('No response from the extension background worker.');
  if (!res.ok) throw Object.assign(new Error(res.error), { notSignedIn: res.notSignedIn });
  return res.value;
}
