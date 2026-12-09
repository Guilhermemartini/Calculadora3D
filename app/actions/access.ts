"use server"

import { ACCESS_STATUSES, type AccessStatus } from "@/lib/access"
import { LEGACY_MODULES, requireAdminAccess } from "@/lib/authz"
import { authDatabase } from "@/lib/auth"
import { revalidatePath } from "next/cache"

const ALLOWED_TRANSITIONS: Record<AccessStatus, readonly AccessStatus[]> = {
  pending: ["approved", "rejected"],
  approved: ["blocked"],
  rejected: ["approved"],
  blocked: ["approved"],
}

export type ChangeAccessStatusResult = { ok: true; message: string } | { ok: false; error: string }

function isAccessStatus(value: string): value is AccessStatus {
  return (ACCESS_STATUSES as readonly string[]).includes(value)
}

export async function changeAccessStatus(targetUserId: string, nextStatus: string): Promise<ChangeAccessStatusResult> {
  const admin = await requireAdminAccess().catch(() => null)
  if (!admin) return { ok: false, error: "Você não tem permissão para alterar acessos." }

  if (typeof targetUserId !== "string" || targetUserId.length === 0 || targetUserId.length > 128 || !isAccessStatus(nextStatus)) {
    return { ok: false, error: "Solicitação inválida." }
  }
  if (targetUserId === admin.id && nextStatus !== "approved") {
    return { ok: false, error: "A conta administrativa não pode ser bloqueada nem recusada." }
  }

  const client = await authDatabase.connect()
  try {
    await client.query("BEGIN")

    const user = await client.query(`SELECT id FROM auth."user" WHERE id = $1`, [targetUserId])
    if (!user.rowCount) {
      await client.query("ROLLBACK")
      return { ok: false, error: "Usuário não encontrado." }
    }

    await client.query(
      `INSERT INTO auth.user_access (user_id, status) VALUES ($1, 'pending') ON CONFLICT (user_id) DO NOTHING`,
      [targetUserId],
    )
    const current = await client.query<{ status: AccessStatus }>(
      `SELECT status FROM auth.user_access WHERE user_id = $1 FOR UPDATE`,
      [targetUserId],
    )
    const previousStatus = current.rows[0].status

    if (!ALLOWED_TRANSITIONS[previousStatus].includes(nextStatus)) {
      await client.query("ROLLBACK")
      return { ok: false, error: "Esta alteração não é permitida para o status atual." }
    }

    await client.query(
      `UPDATE auth.user_access
       SET status = $2, status_changed_at = now(), status_changed_by = $3
       WHERE user_id = $1`,
      [targetUserId, nextStatus, admin.id],
    )
    await client.query(
      `INSERT INTO auth.access_audit_log (target_user_id, actor_user_id, previous_status, new_status)
       VALUES ($1, $2, $3, $4)`,
      [targetUserId, admin.id, previousStatus, nextStatus],
    )

    if (nextStatus === "approved") {
      await client.query(
        `INSERT INTO auth.legacy_data_access (user_id, module_key)
         SELECT $1, module_key FROM unnest($2::text[]) AS module_key
         ON CONFLICT (user_id, module_key) DO NOTHING`,
        [targetUserId, [...LEGACY_MODULES]],
      )
    }
    if (nextStatus === "blocked") {
      await client.query(`DELETE FROM auth.session WHERE "userId" = $1`, [targetUserId])
    }

    await client.query("COMMIT")

    revalidatePath("/acessos")
    const message = nextStatus === "approved"
      ? previousStatus === "blocked" ? "Acesso desbloqueado com sucesso." : "Acesso aprovado com sucesso."
      : nextStatus === "rejected"
        ? "Solicitação recusada."
        : "Acesso bloqueado e sessões encerradas."
    return { ok: true, message }
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined)
    console.error("[access] Status change failed:", error instanceof Error ? error.message : "unknown error")
    return { ok: false, error: "Não foi possível alterar o acesso. Tente novamente." }
  } finally {
    client.release()
  }
}
