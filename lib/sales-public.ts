import { db } from "@/lib/db"
import { sql } from "drizzle-orm"
import { PIX_KEY_TYPE_LABELS, parsePaymentConfig, type PixKeyType } from "@/lib/payment-methods"
import { toCents } from "@/lib/sales-finance"

export type PublicPixPaymentStatus = "active" | "paid" | "cancelled" | "unavailable"

export type PublicPixPayment = {
  status: PublicPixPaymentStatus
  companyName: string
  companyLogo: string | null
  saleTitle: string
  amountCents: number
  beneficiary: string
  pixKey: string
  pixKeyTypeLabel: string
  qrCodeData: string | null
  methodName: string
}

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/

function unavailable(): PublicPixPayment {
  return {
    status: "unavailable",
    companyName: "",
    companyLogo: null,
    saleTitle: "",
    amountCents: 0,
    beneficiary: "",
    pixKey: "",
    pixKeyTypeLabel: "",
    qrCodeData: null,
    methodName: "",
  }
}

// Página pública: expõe somente dados de cobrança (nunca custos, orçamento ou identificadores internos).
export async function loadPublicPixPayment(token: string): Promise<PublicPixPayment> {
  if (!TOKEN_PATTERN.test(token)) return unavailable()

  const result = await db.execute(sql`
    SELECT l.status AS link_status,
           l.amount AS link_amount,
           s.status AS sale_status,
           s.title AS sale_title,
           s.final_amount AS final_amount,
           pm.name AS method_name,
           pm.type AS method_type,
           pm.config AS method_config,
           c.company_name,
           c.logo_data,
           COALESCE((SELECT SUM(p.amount) FROM sale_payments p WHERE p.sale_id = s.id), 0)
             - COALESCE((SELECT SUM(r.amount) FROM sale_refunds r WHERE r.sale_id = s.id), 0) AS net_paid
    FROM sale_payment_links l
    JOIN sales s ON s.id = l.sale_id
    JOIN payment_methods pm ON pm.id = l.payment_method_id
    LEFT JOIN company_settings c ON c.user_id = s.user_id
    WHERE l.token = ${token}
    LIMIT 1
  `)

  const row = result.rows[0] as Record<string, unknown> | undefined
  if (!row || row.method_type !== "pix") return unavailable()

  const config = parsePaymentConfig(row.method_config)
  const companyName = row.company_name ? String(row.company_name).trim() : ""
  const beneficiary = config.pixBeneficiary.trim() || companyName || String(row.method_name ?? "")
  const base: PublicPixPayment = {
    status: "unavailable",
    companyName: companyName || beneficiary,
    companyLogo: row.logo_data ? String(row.logo_data) : null,
    saleTitle: String(row.sale_title ?? ""),
    amountCents: 0,
    beneficiary,
    pixKey: config.pixKey.trim(),
    pixKeyTypeLabel: config.pixKey ? PIX_KEY_TYPE_LABELS[config.pixKeyType as PixKeyType] : "",
    qrCodeData: config.pixQrCodeData,
    methodName: String(row.method_name ?? ""),
  }

  if (row.sale_status === "cancelled") {
    return { ...base, status: "cancelled" }
  }
  if (row.link_status !== "active") {
    return { ...base, status: "unavailable" }
  }

  const balanceCents = Math.max(0, toCents(Number(row.final_amount ?? 0)) - toCents(Number(row.net_paid ?? 0)))
  if (balanceCents <= 0) {
    return { ...base, status: "paid" }
  }

  const linkCents = toCents(Number(row.link_amount ?? 0))
  const amountCents = Math.min(linkCents, balanceCents)
  if (amountCents <= 0 || !base.pixKey) {
    return { ...base, status: "unavailable" }
  }

  return { ...base, status: "active", amountCents }
}
