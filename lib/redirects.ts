const RETURN_TO_ORIGIN = "https://app.local"
const AUTH_PATHS = ["/login", "/cadastro"]

export function safeReturnTo(value: unknown): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 2048) return "/"
  if (!value.startsWith("/") || value.startsWith("//")) return "/"
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return "/"

  try {
    const url = new URL(value, RETURN_TO_ORIGIN)
    if (url.origin !== RETURN_TO_ORIGIN) return "/"
    if (AUTH_PATHS.some((path) => url.pathname === path || url.pathname.startsWith(`${path}/`))) return "/"
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return "/"
  }
}

export function loginPath(returnTo = "/"): string {
  const safe = safeReturnTo(returnTo)
  const params = new URLSearchParams({ reason: "session-expired" })
  if (safe !== "/") params.set("returnTo", safe)
  return `/login?${params.toString()}`
}
