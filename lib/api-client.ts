export type ApiResult<T> =
  { ok: true; data: T } | { ok: false; message: string };

const OFFLINE = "You seem to be offline. Check your connection and try again.";
const GENERIC = "Something went wrong. Please try again.";

/** Turn a response from our API into a result; `fallback` is used when the error has no message. */
async function toResult<T>(
  res: Response,
  fallback = GENERIC,
): Promise<ApiResult<T>> {
  const json = res.status === 204 ? null : await res.json().catch(() => null);
  if (res.ok) return { ok: true, data: json as T };
  const message = (json as { error?: { message?: string } } | null)?.error
    ?.message;
  return { ok: false, message: message ?? fallback };
}

/** Call our /api/v1 routes from the browser; errors come back as a message safe to show. */
export async function apiCall<T = null>(
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method,
      headers:
        body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return await toResult<T>(res);
  } catch {
    return { ok: false, message: OFFLINE };
  }
}

/** Send one file as multipart form data (field "file") to our /api/v1 routes. */
export async function apiUpload<T = null>(
  path: string,
  file: File,
): Promise<ApiResult<T>> {
  const body = new FormData();
  body.append("file", file);
  try {
    const res = await fetch(path, { method: "POST", body });
    return await toResult<T>(
      res,
      res.status === 413 ? "The photo must be 5 MB or smaller." : GENERIC,
    );
  } catch {
    return { ok: false, message: OFFLINE };
  }
}
