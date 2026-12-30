import { authDatabase } from "@/lib/auth"

export const ACCESS_STATUSES = ["pending", "approved", "rejected", "blocked"] as const
export type AccessStatus = (typeof ACCESS_STATUSES)[number]

export type AccessProfile = { status: AccessStatus; isAdmin: boolean }

export type ManagedUser = {
  id: string
  name: string
  email: string
  createdAt: string
  status: AccessStatus
  isAdmin: boolean
}

const PENDING_PROFILE: AccessProfile = { status: "pending", isAdmin: false }

export async function getAccessProfile(userId: string): Promise<AccessProfile> {
  const result = await authDatabase.query<{ status: AccessStatus; is_admin: boolean }>(
    `SELECT COALESCE(ua.status, 'pending') AS status, COALESCE(ua.is_admin, false) AS is_admin
     FROM auth."user" u
     LEFT JOIN auth.user_access ua ON ua.user_id = u.id
     WHERE u.id = $1`,
    [userId],
  )
  const row = result.rows[0]
  return row ? { status: row.status, isAdmin: row.is_admin } : PENDING_PROFILE
}

export const ACCESS_MODULE_LABELS = {
  calculator: "a calculadora",
  filaments: "o estoque de filamentos",
  agenda: "a agenda",
  shortcuts: "os atalhos",
  budgets: "os orçamentos",
  admin: "o gerenciamento de acessos",
} as const

export type AccessModuleKey = keyof typeof ACCESS_MODULE_LABELS

export const ACCESS_MODULE_ROUTES: Record<AccessModuleKey, string> = {
  calculator: "/",
  filaments: "/estoque",
  agenda: "/agenda",
  shortcuts: "/atalhos",
  budgets: "/orcamentos",
  admin: "/acessos",
}

export function isAccessModuleKey(value: string | undefined): value is AccessModuleKey {
  return value !== undefined && value in ACCESS_MODULE_LABELS
}

export function restrictedPathFor(status: AccessStatus, deniedModule?: AccessModuleKey) {
  if (status === "pending") return "/aguardando-aprovacao"
  if (status === "approved" && deniedModule) return `/acesso-restrito?modulo=${deniedModule}`
  return "/acesso-restrito"
}

export async function hasAccessModule(
  userId: string,
  profile: AccessProfile,
  module: AccessModuleKey,
): Promise<boolean> {
  if (profile.status !== "approved") return false
  if (module === "admin") return profile.isAdmin
  const result = await authDatabase.query<{ module_key: string }>(
    `SELECT module_key FROM auth.legacy_data_access WHERE user_id = $1 AND module_key = $2 LIMIT 1`,
    [userId, module],
  )
  return result.rows.length > 0
}

export async function listManagedUsers(): Promise<ManagedUser[]> {
  const result = await authDatabase.query<{
    id: string
    name: string
    email: string
    createdAt: Date
    status: AccessStatus
    is_admin: boolean
  }>(
    `SELECT u.id, u.name, u.email, u."createdAt",
            COALESCE(ua.status, 'pending') AS status,
            COALESCE(ua.is_admin, false) AS is_admin
     FROM auth."user" u
     LEFT JOIN auth.user_access ua ON ua.user_id = u.id
     ORDER BY u."createdAt" DESC`,
  )
  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: new Date(row.createdAt).toISOString(),
    status: row.status,
    isAdmin: row.is_admin,
  }))
}
