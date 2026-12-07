/** Public information pages in app/(info). */
export const INFO_PAGES = ["/about", "/contact", "/privacy", "/terms"];

/** Pages signed-out visitors may open. API routes answer 401 themselves rather than redirecting. */
export function isPublic(path: string) {
  return (
    path === "/welcome" ||
    path === "/login" ||
    path === "/signup" ||
    path === "/robots.txt" ||
    path === "/sitemap.xml" ||
    INFO_PAGES.includes(path) ||
    path.startsWith("/auth/") ||
    path.startsWith("/api/")
  );
}
