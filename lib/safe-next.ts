/** Returns `next` only if it is a same-site path (blocks open redirects like //evil.com or /\evil.com). */
export function safeNext(
  next: string | null | undefined,
  fallback = "/",
): string {
  if (!next || next.length > 512) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\"))
    return fallback;
  if (/[\u0000-\u001f]/.test(next)) return fallback; // control chars, e.g. "/\tevil.com"
  return next;
}
