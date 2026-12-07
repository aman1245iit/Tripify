/** Pages signed-out visitors may open. API routes answer 401 themselves rather than redirecting. */
export function isPublic(path: string) {
  return (
    path === "/welcome" ||
    path === "/login" ||
    path === "/signup" ||
    path === "/robots.txt" ||
    path.startsWith("/auth/") ||
    path.startsWith("/api/")
  );
}
