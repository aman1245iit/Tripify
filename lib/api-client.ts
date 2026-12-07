export type ApiResult<T> =
  { ok: true; data: T } | { ok: false; message: string };

/** Call our /api/v1 routes from the browser; errors come back as a message safe to show. */
export async function apiCall<T = null>(
  path: string,
  method: "GET" | "POST" | "PATCH",
  body?: unknown,
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method,
      headers:
        body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = res.status === 204 ? null : await res.json().catch(() => null);
    if (res.ok) return { ok: true, data: json as T };
    const message = (json as { error?: { message?: string } } | null)?.error
      ?.message;
    return {
      ok: false,
      message: message ?? "Something went wrong. Please try again.",
    };
  } catch {
    return {
      ok: false,
      message: "You seem to be offline. Check your connection and try again.",
    };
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
    const json = res.status === 204 ? null : await res.json().catch(() => null);
    if (res.ok) return { ok: true, data: json as T };
    const message = (json as { error?: { message?: string } } | null)?.error
      ?.message;
    return {
      ok: false,
      message:
        message ??
        (res.status === 413
          ? "The photo must be 5 MB or smaller."
          : "Something went wrong. Please try again."),
    };
  } catch {
    return {
      ok: false,
      message: "You seem to be offline. Check your connection and try again.",
    };
  }
}
