import { auth, authDatabase } from "@/lib/auth"
import { type AccessStatus, getAccessProfile, restrictedPathFor } from "@/lib/access"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

export const LEGACY_MODULES = [
  "calculator",
  "filaments",
  "agenda",
  "shortcuts",
  "budgets",
] as const

export type LegacyModule = (typeof LEGACY_MODULES)[number]
export type AuthenticatedUser = typeof auth.$Infer.Session.user

export type AccessResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; status: 401 | 403 | 503; accessStatus?: AccessStatus }

function summarizeError(error: unknown) {
  return error instanceof Error
    ? { name: error.name, message: error.message }
    : { message: String(error) }
}

export function authorizationFailure(result: Extract<AccessResult, { ok: false }>) {
  const message = result.status === 401
    ? "Authentication required."
    : result.status === 403
      ? "This account cannot access these records."
      : "Access could not be verified."
  return Response.json({ error: message }, { status: result.status })
}

export async function authorizeLegacyRequest(
  requestHeaders: Headers,
  module: LegacyModule,
): Promise<AccessResult> {
  let session: Awaited<ReturnType<typeof auth.api.getSession>>
  try {
    session = await auth.api.getSession({ headers: requestHeaders })
  } catch (error) {
    console.error("[authz] Session verification failed:", summarizeError(error))
    return { ok: false, status: 503 }
  }
  if (!session) return { ok: false, status: 401 }

  try {
    const result = await authDatabase.query<{ status: AccessStatus; has_grant: boolean }>(
      `SELECT COALESCE(ua.status, 'pending') AS status,
              EXISTS (
                SELECT 1 FROM auth.legacy_data_access l
                WHERE l.user_id = u.id AND l.module_key = $2
              ) AS has_grant
       FROM auth."user" u
       LEFT JOIN auth.user_access ua ON ua.user_id = u.id
       WHERE u.id = $1`,
      [session.user.id, module],
    )
    const row = result.rows[0]
    if (!row) return { ok: false, status: 403, accessStatus: "pending" }
    if (row.status !== "approved") return { ok: false, status: 403, accessStatus: row.status }
    if (!row.has_grant) return { ok: false, status: 403, accessStatus: "approved" }
    return { ok: true, user: session.user }
  } catch (error) {
    console.error("[authz] Legacy access database query failed:", summarizeError(error))
    return { ok: false, status: 503 }
  }
}

export async function requireLegacyDataAccess(module: LegacyModule) {
  const result = await authorizeLegacyRequest(await headers(), module)
  if (result.ok) return result.user
  if (result.status === 401) throw new Error("Authentication required.")
  if (result.status === 403) throw new Error("This account cannot access these legacy records.")
  throw new Error("Access could not be verified.")
}

export async function requireLegacyPageAccess(module: LegacyModule) {
  const result = await authorizeLegacyRequest(await headers(), module)
  if (result.ok) return result.user
  if (result.status === 401) redirect("/login?reason=session-expired")
  if (result.status === 403) {
    const status = result.accessStatus ?? "pending"
    redirect(restrictedPathFor(status, status === "approved" ? module : undefined))
  }
  throw new Error("Access could not be verified.")
}

// Acesso de conta para módulos novos (Configurações, Estoque, Catálogo, Vendas):
// exige sessão válida e conta aprovada, sem vínculo com os módulos legados.
export async function authorizeApprovedRequest(requestHeaders: Headers): Promise<AccessResult> {
  let session: Awaited<ReturnType<typeof auth.api.getSession>>
  try {
    session = await auth.api.getSession({ headers: requestHeaders })
  } catch (error) {
    console.error("[authz] Session verification failed:", summarizeError(error))
    return { ok: false, status: 503 }
  }
  if (!session) return { ok: false, status: 401 }

  try {
    const result = await authDatabase.query<{ status: AccessStatus }>(
      `SELECT COALESCE(ua.status, 'pending') AS status
       FROM auth."user" u
       LEFT JOIN auth.user_access ua ON ua.user_id = u.id
       WHERE u.id = $1`,
      [session.user.id],
    )
    const row = result.rows[0]
    if (!row) return { ok: false, status: 403, accessStatus: "pending" }
    if (row.status !== "approved") return { ok: false, status: 403, accessStatus: row.status }
    return { ok: true, user: session.user }
  } catch (error) {
    console.error("[authz] Access database query failed:", summarizeError(error))
    return { ok: false, status: 503 }
  }
}

export async function requireApprovedUser() {
  const result = await authorizeApprovedRequest(await headers())
  if (result.ok) return result.user
  if (result.status === 401) throw new Error("Authentication required.")
  if (result.status === 403) throw new Error("This account cannot access these records.")
  throw new Error("Access could not be verified.")
}

export async function requireApprovedPageAccess(returnTo = "/") {
  const result = await authorizeApprovedRequest(await headers())
  if (result.ok) return result.user
  if (result.status === 401) redirect(`/login?reason=session-expired&returnTo=${encodeURIComponent(returnTo)}`)
  if (result.status === 403) redirect(restrictedPathFor(result.accessStatus ?? "pending"))
  throw new Error("Access could not be verified.")
}

export async function requireAdminAccess(): Promise<AuthenticatedUser> {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error("Authentication required.")
  const profile = await getAccessProfile(session.user.id)
  if (profile.status !== "approved" || !profile.isAdmin) throw new Error("Administrator access required.")
  return session.user
}

export async function requireAdminPageAccess(): Promise<AuthenticatedUser> {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect("/login?reason=session-expired&returnTo=%2Facessos")
  const profile = await getAccessProfile(session.user.id)
  if (profile.status !== "approved") redirect(restrictedPathFor(profile.status))
  if (!profile.isAdmin) redirect(restrictedPathFor("approved", "admin"))
  return session.user
}
