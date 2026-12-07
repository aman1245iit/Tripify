// Error shape from docs/API.md §15 (PROPOSAL): { error: { code, message } }. Messages are safe to show users.
export function apiError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}

export const MAX_JSON_BYTES = 16 * 1024;

/** Parse a small JSON body; returns undefined if missing, too large, or invalid. */
export async function readJson(request: Request): Promise<unknown> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_JSON_BYTES)
    return undefined;
  const text = await request.text();
  if (!text || text.length > MAX_JSON_BYTES) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
