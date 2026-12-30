"use server"

import { randomBytes, randomUUID } from "node:crypto"
import type { PoolClient } from "pg"
import { pool } from "@/lib/db"
import { requireApprovedUser } from "@/lib/authz"
import { isPaymentType, parsePaymentConfig, type PaymentType } from "@/lib/payment-methods"
import {
  calculateSaleFinancials,
  centsToDb,
  centsToNumber,
  computeDirectValue,
  computeDiscount,
  deriveSaleStatus,
  formatCents,
  isValidIsoDate,
  paymentStatusFromRefunds,
  refundAmountError,
  refundableCents,
  toCents,
  todayIsoDate,
  isSaleDeliveryStatus,
  isSaleDisplayStatus,
  isSaleSource,
  type DiscountComputation,
  type SaleDeliveryStatus,
  type SaleDisplayStatus,
  type SalePaymentStatus,
  type SaleSource,
} from "@/lib/sales-finance"

const PAGE_SIZE = 10
const MAX_MONEY_CENTS = 999_999_999_999
const DEFAULT_PAYMENT_DATE_NOTE = "Informe uma data de pagamento válida."

export type SaleListFilters = {
  from?: string
  to?: string
  source?: string
  paymentStatus?: string
  deliveryStatus?: string
  search?: string
  page?: number
}

export type SaleListRow = {
  id: string
  code: string
  title: string
  customerName: string | null
  source: SaleSource
  saleDate: string
  dueDate: string | null
  finalAmount: number
  balance: number
  netReceived: number
  refundedAmount: number
  status: SaleDisplayStatus
  deliveryStatus: SaleDeliveryStatus | null
  agendaCode: string | null
}

export type SaleListSummary = {
  count: number
  totalValue: number
  received: number
  pending: number
  refunded: number
  cancelled: number
}

export type SaleListResult = {
  rows: SaleListRow[]
  summary: SaleListSummary
  page: number
  pageSize: number
  totalPages: number
  total: number
}

export type SaleItemView = {
  id: string
  description: string
  quantity: number
  unitPrice: number
  subtotal: number
}

export type SaleRefundView = {
  id: string
  amount: number
  reason: string
  date: string
}

export type SalePaymentView = {
  id: string
  methodName: string
  methodType: PaymentType
  amount: number
  refundedAmount: number
  refundableAmount: number
  status: SalePaymentStatus
  date: string
  installments: number | null
  cardBrand: string | null
  transactionCode: string | null
  note: string | null
  refunds: SaleRefundView[]
}

export type SaleAdjustmentView = {
  id: string
  kind: "discount" | "cancel"
  previousFinal: number
  newFinal: number
  amount: number
  note: string | null
  createdAt: string
}

export type SaleDetail = {
  id: string
  code: string
  title: string
  customerName: string | null
  source: SaleSource
  saleDate: string
  dueDate: string | null
  notes: string | null
  status: SaleDisplayStatus
  cancelled: boolean
  cancelledAt: string | null
  cancelReason: string | null
  budgetId: string | null
  agendaTaskId: string | null
  agendaCode: string | null
  deliveryStatus: SaleDeliveryStatus | null
  originalAmount: number
  discountAmount: number
  finalAmount: number
  receivedAmount: number
  refundedAmount: number
  balance: number
  maxDiscount: number
  maxPayment: number
  overdue: boolean
  canEditDueDate: boolean
  items: SaleItemView[]
  payments: SalePaymentView[]
  adjustments: SaleAdjustmentView[]
}

export type SaleValueUpdateResult = {
  sale: SaleDetail
  requestedCents: number
  appliedCents: number
  limitCents: number
  adjusted: boolean
}

type SaleLockRow = {
  id: string
  status: string
  source: SaleSource
  final_amount: string
  discount_amount: string
  original_amount: string
  agenda_task_id: string | null
  title: string
  customer_name: string | null
  agenda_code: string | null
}

function dbCents(value: unknown): number {
  return Math.round(Number(value ?? 0) * 100)
}

function readId(value: unknown, message: string): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > 100) throw new Error(message)
  return value.trim()
}

function readRequiredText(value: unknown, max: number, message: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(message)
  const trimmed = value.trim()
  if (trimmed.length > max) throw new Error(`${message} Limite de ${max} caracteres.`)
  return trimmed
}

function readOptionalText(value: unknown, max: number, label: string): string | null {
  if (value === null || value === undefined) return null
  if (typeof value !== "string") throw new Error(`${label} inválido.`)
  const trimmed = value.trim()
  if (!trimmed) return null
  if (trimmed.length > max) throw new Error(`${label} deve ter no máximo ${max} caracteres.`)
  return trimmed
}

function readMoneyCents(value: unknown, message: string): number {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value.replace(",", "."))
        : Number.NaN
  if (!Number.isFinite(numeric)) throw new Error(message)
  if (numeric < 0) throw new Error("Não são permitidos valores negativos.")
  const cents = Math.round(numeric * 100)
  if (cents > MAX_MONEY_CENTS) throw new Error("Valor acima do limite permitido.")
  return cents
}

function readIsoDate(value: unknown, message: string): string {
  if (typeof value !== "string" || !isValidIsoDate(value.trim())) throw new Error(message)
  return value.trim()
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`)
}

async function withClient<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  try {
    return await fn(client)
  } finally {
    client.release()
  }
}

async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    const result = await fn(client)
    await client.query("COMMIT")
    return result
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

async function lockSale(client: PoolClient, userId: string, saleId: string): Promise<SaleLockRow | null> {
  const result = await client.query(
    `SELECT id, status, source, final_amount, discount_amount, original_amount,
            agenda_task_id, title, customer_name, agenda_code
     FROM sales
     WHERE id = $1 AND user_id = $2
     FOR UPDATE`,
    [saleId, userId],
  )
  return (result.rows[0] as SaleLockRow | undefined) ?? null
}

async function sumPayments(client: PoolClient, saleId: string): Promise<{ netCents: number; refundedCents: number }> {
  const result = await client.query(
    `SELECT
       COALESCE((SELECT SUM(amount) FROM sale_payments WHERE sale_id = $1), 0) AS paid,
       COALESCE((SELECT SUM(amount) FROM sale_refunds WHERE sale_id = $1), 0) AS refunded`,
    [saleId],
  )
  const paid = dbCents(result.rows[0]?.paid)
  const refunded = dbCents(result.rows[0]?.refunded)
  return { netCents: paid - refunded, refundedCents: refunded }
}

async function nextSaleCode(client: PoolClient, userId: string): Promise<string> {
  await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`sale-code:${userId}`])
  const result = await client.query(
    `SELECT COALESCE(MAX(CAST(SUBSTRING(code FROM 3) AS INTEGER)), 0) + 1 AS next
     FROM sales
     WHERE user_id = $1 AND code ~ '^V-[0-9]+$'`,
    [userId],
  )
  const next = Number(result.rows[0]?.next ?? 1)
  return `V-${String(next).padStart(4, "0")}`
}

async function fetchSaleDetail(client: PoolClient, userId: string, saleId: string): Promise<SaleDetail | null> {
  const saleResult = await client.query(
    `SELECT s.id, s.code, s.title, s.customer_name, s.source,
            to_char(s.sale_date, 'YYYY-MM-DD') AS sale_date,
            to_char(s.due_date, 'YYYY-MM-DD') AS due_date,
            s.notes, s.original_amount, s.discount_amount, s.final_amount, s.status,
            s.cancelled_at, s.cancel_reason, s.budget_id, s.agenda_task_id, s.agenda_code,
            t.status AS agenda_status, t.cancelled_at AS agenda_cancelled_at
     FROM sales s
     LEFT JOIN agenda_tasks t ON t.id = s.agenda_task_id AND t.user_id = s.user_id
     WHERE s.id = $1 AND s.user_id = $2
     LIMIT 1`,
    [saleId, userId],
  )
  const row = saleResult.rows[0] as Record<string, unknown> | undefined
  if (!row) return null

  // Consultas sequenciais: um mesmo client de transação não executa queries em paralelo.
  const itemsResult = await client.query(
    `SELECT id, description, quantity, unit_price, subtotal
     FROM sale_items
     WHERE sale_id = $1 AND user_id = $2
     ORDER BY position ASC, created_at ASC`,
    [saleId, userId],
  )
  const paymentsResult = await client.query(
    `SELECT id, method_name, method_type, amount, to_char(payment_date, 'YYYY-MM-DD') AS payment_date,
            installments, card_brand, transaction_code, note, status
     FROM sale_payments
     WHERE sale_id = $1 AND user_id = $2
     ORDER BY payment_date ASC, created_at ASC`,
    [saleId, userId],
  )
  const refundsResult = await client.query(
    `SELECT id, payment_id, amount, reason, to_char(refund_date, 'YYYY-MM-DD') AS refund_date
     FROM sale_refunds
     WHERE sale_id = $1 AND user_id = $2
     ORDER BY created_at ASC`,
    [saleId, userId],
  )
  const adjustmentsResult = await client.query(
    `SELECT id, kind, previous_final, new_final, amount, note, created_at
     FROM sale_adjustments
     WHERE sale_id = $1 AND user_id = $2
     ORDER BY created_at DESC`,
    [saleId, userId],
  )
  const termsResult = await client.query(
    `SELECT allow_individual_change FROM payment_terms_settings WHERE user_id = $1 LIMIT 1`,
    [userId],
  )

  const refundsByPayment = new Map<string, SaleRefundView[]>()
  for (const refund of refundsResult.rows as Record<string, unknown>[]) {
    const paymentId = String(refund.payment_id)
    const list = refundsByPayment.get(paymentId) ?? []
    list.push({
      id: String(refund.id),
      amount: centsToNumber(dbCents(refund.amount)),
      reason: String(refund.reason ?? ""),
      date: String(refund.refund_date),
    })
    refundsByPayment.set(paymentId, list)
  }

  const payments: SalePaymentView[] = (paymentsResult.rows as Record<string, unknown>[]).map((payment) => {
    const id = String(payment.id)
    const amountCents = dbCents(payment.amount)
    const refunds = refundsByPayment.get(id) ?? []
    const refundedCents = refunds.reduce((total, refund) => total + toCents(refund.amount), 0)
    return {
      id,
      methodName: String(payment.method_name),
      methodType: isPaymentType(payment.method_type) ? payment.method_type : "other",
      amount: centsToNumber(amountCents),
      refundedAmount: centsToNumber(refundedCents),
      refundableAmount: centsToNumber(refundableCents(amountCents, refundedCents)),
      status: paymentStatusFromRefunds(amountCents, refundedCents),
      date: String(payment.payment_date),
      installments: payment.installments === null || payment.installments === undefined ? null : Number(payment.installments),
      cardBrand: payment.card_brand ? String(payment.card_brand) : null,
      transactionCode: payment.transaction_code ? String(payment.transaction_code) : null,
      note: payment.note ? String(payment.note) : null,
      refunds,
    }
  })

  const paidCents = payments.reduce((total, payment) => total + toCents(payment.amount), 0)
  const refundedCents = payments.reduce((total, payment) => total + toCents(payment.refundedAmount), 0)
  const netReceivedCents = paidCents - refundedCents
  const cancelled = row.status === "cancelled"

  const financials = calculateSaleFinancials({
    originalCents: dbCents(row.original_amount),
    discountCents: dbCents(row.discount_amount),
    finalCents: dbCents(row.final_amount),
    cancelled,
    dueDate: row.due_date ? String(row.due_date) : null,
    netReceivedCents,
    refundedCents,
  })

  const allowIndividual = termsResult.rows[0]?.allow_individual_change === true
  const source: SaleSource = row.source === "schedule" ? "schedule" : "standalone"
  const deliveryStatus: SaleDeliveryStatus | null =
    row.agenda_status === null || row.agenda_status === undefined
      ? null
      : row.agenda_cancelled_at
        ? "cancelled"
        : row.agenda_status === "concluido"
          ? "done"
          : row.agenda_status === "em_producao"
            ? "in_progress"
            : "pending"

  return {
    id: String(row.id),
    code: String(row.code),
    title: String(row.title),
    customerName: row.customer_name ? String(row.customer_name) : null,
    source,
    saleDate: String(row.sale_date),
    dueDate: row.due_date ? String(row.due_date) : null,
    notes: row.notes ? String(row.notes) : null,
    status: financials.displayStatus,
    cancelled,
    cancelledAt: row.cancelled_at ? new Date(row.cancelled_at as string).toISOString() : null,
    cancelReason: row.cancel_reason ? String(row.cancel_reason) : null,
    budgetId: row.budget_id ? String(row.budget_id) : null,
    agendaTaskId: row.agenda_task_id ? String(row.agenda_task_id) : null,
    agendaCode: row.agenda_code ? String(row.agenda_code) : null,
    deliveryStatus,
    originalAmount: centsToNumber(financials.originalCents),
    discountAmount: centsToNumber(financials.discountCents),
    finalAmount: centsToNumber(financials.finalCents),
    receivedAmount: centsToNumber(financials.receivedCents),
    refundedAmount: centsToNumber(financials.refundedCents),
    balance: centsToNumber(financials.balanceCents),
    maxDiscount: centsToNumber(financials.maxDiscountCents),
    maxPayment: centsToNumber(financials.maxPaymentCents),
    overdue: financials.overdue,
    canEditDueDate: !cancelled && (source === "standalone" || allowIndividual),
    items: (itemsResult.rows as Record<string, unknown>[]).map((item) => ({
      id: String(item.id),
      description: String(item.description),
      quantity: Number(item.quantity),
      unitPrice: centsToNumber(dbCents(item.unit_price)),
      subtotal: centsToNumber(dbCents(item.subtotal)),
    })),
    payments,
    adjustments: (adjustmentsResult.rows as Record<string, unknown>[]).map((adjustment) => ({
      id: String(adjustment.id),
      kind: adjustment.kind === "cancel" ? "cancel" : "discount",
      previousFinal: centsToNumber(dbCents(adjustment.previous_final)),
      newFinal: centsToNumber(dbCents(adjustment.new_final)),
      amount: centsToNumber(dbCents(adjustment.amount)),
      note: adjustment.note ? String(adjustment.note) : null,
      createdAt: new Date(adjustment.created_at as string).toISOString(),
    })),
  }
}

export async function getSaleDetail(saleId: string): Promise<SaleDetail | null> {
  const user = await requireApprovedUser()
  const id = readId(saleId, "Venda não encontrada.")
  return withClient((client) => fetchSaleDetail(client, user.id, id))
}

const LIST_CTES = `
WITH pay AS (
  SELECT sale_id, SUM(amount) AS paid_total
  FROM sale_payments
  WHERE user_id = $1
  GROUP BY sale_id
),
ref AS (
  SELECT sale_id, SUM(amount) AS refunded_total
  FROM sale_refunds
  WHERE user_id = $1
  GROUP BY sale_id
),
base AS (
  SELECT s.id, s.code, s.title, s.customer_name, s.source, s.sale_date, s.due_date,
         s.final_amount, s.status, s.agenda_code, s.created_at,
         COALESCE(pay.paid_total, 0) - COALESCE(ref.refunded_total, 0) AS net_paid,
         COALESCE(ref.refunded_total, 0) AS refunded_total,
         CASE WHEN t.id IS NULL THEN NULL
              WHEN t.cancelled_at IS NOT NULL THEN 'cancelled'
              WHEN t.status = 'concluido' THEN 'done'
              WHEN t.status = 'em_producao' THEN 'in_progress'
              ELSE 'pending' END AS delivery_status
  FROM sales s
  LEFT JOIN pay ON pay.sale_id = s.id
  LEFT JOIN ref ON ref.sale_id = s.id
  LEFT JOIN agenda_tasks t ON t.id = s.agenda_task_id AND t.user_id = s.user_id
  WHERE s.user_id = $1
),
computed AS (
  SELECT base.*,
         CASE WHEN base.status = 'cancelled' THEN 0 ELSE GREATEST(base.final_amount - base.net_paid, 0) END AS balance,
         CASE WHEN base.status = 'cancelled' THEN 'cancelled'
              WHEN base.final_amount - base.net_paid <= 0 THEN 'paid'
              WHEN base.net_paid > 0 THEN 'partial'
              ELSE 'pending' END AS payment_status
  FROM base
),
filtered AS (
  SELECT computed.*,
         CASE WHEN computed.payment_status IN ('pending', 'partial')
                   AND computed.due_date IS NOT NULL
                   AND computed.due_date < $2::date
              THEN 'overdue' ELSE computed.payment_status END AS display_status
  FROM computed
  WHERE TRUE
`

export async function listSales(filters: SaleListFilters = {}): Promise<SaleListResult> {
  const user = await requireApprovedUser()
  const params: unknown[] = [user.id, todayIsoDate()]
  const conditions: string[] = []

  const from = typeof filters.from === "string" && isValidIsoDate(filters.from) ? filters.from : null
  const to = typeof filters.to === "string" && isValidIsoDate(filters.to) ? filters.to : null

  if (from) {
    params.push(from)
    conditions.push(`AND sale_date >= $${params.length}::date`)
  }
  if (to) {
    params.push(to)
    conditions.push(`AND sale_date <= $${params.length}::date`)
  }
  if (isSaleSource(filters.source)) {
    params.push(filters.source)
    conditions.push(`AND source = $${params.length}`)
  }
  if (isSaleDisplayStatus(filters.paymentStatus)) {
    params.push(filters.paymentStatus)
    conditions.push(`AND display_status = $${params.length}`)
  }
  if (filters.deliveryStatus === "none") {
    conditions.push("AND delivery_status IS NULL")
  } else if (isSaleDeliveryStatus(filters.deliveryStatus)) {
    params.push(filters.deliveryStatus)
    conditions.push(`AND delivery_status = $${params.length}`)
  }
  const search = typeof filters.search === "string" ? filters.search.trim() : ""
  if (search) {
    params.push(`%${escapeLike(search.slice(0, 80))}%`)
    const index = params.length
    conditions.push(
      `AND (title ILIKE $${index} ESCAPE '\\' OR COALESCE(customer_name, '') ILIKE $${index} ESCAPE '\\' OR code ILIKE $${index} ESCAPE '\\' OR COALESCE(agenda_code, '') ILIKE $${index} ESCAPE '\\')`,
    )
  }

  const filteredCtes = `${LIST_CTES}\n  ${conditions.join("\n  ")}\n)\n`
  const requestedPage =
    typeof filters.page === "number" && Number.isFinite(filters.page) ? Math.max(1, Math.floor(filters.page)) : 1

  return withClient(async (client) => {
    const summaryResult = await client.query(
      `${filteredCtes}
       SELECT
         COUNT(*)::int AS count,
         COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN final_amount ELSE 0 END), 0) AS total_value,
         COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN net_paid ELSE 0 END), 0) AS received,
         COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN balance ELSE 0 END), 0) AS pending,
         COALESCE(SUM(refunded_total), 0) AS refunded,
         COALESCE(SUM(CASE WHEN status = 'cancelled' THEN final_amount ELSE 0 END), 0) AS cancelled
       FROM filtered`,
      params,
    )
    const summaryRow = summaryResult.rows[0] as Record<string, unknown>
    const total = Number(summaryRow.count ?? 0)
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
    const page = Math.min(requestedPage, totalPages)

    const rowParams = [...params, PAGE_SIZE, (page - 1) * PAGE_SIZE]
    const rowsResult = await client.query(
      `${filteredCtes}
       SELECT id, code, title, customer_name, source,
              to_char(sale_date, 'YYYY-MM-DD') AS sale_date,
              to_char(due_date, 'YYYY-MM-DD') AS due_date,
              final_amount, balance, net_paid, refunded_total, display_status, delivery_status, agenda_code
       FROM filtered
       ORDER BY sale_date DESC, created_at DESC
       LIMIT $${rowParams.length - 1} OFFSET $${rowParams.length}`,
      rowParams,
    )

    const rows: SaleListRow[] = (rowsResult.rows as Record<string, unknown>[]).map((row) => ({
      id: String(row.id),
      code: String(row.code),
      title: String(row.title),
      customerName: row.customer_name ? String(row.customer_name) : null,
      source: row.source === "schedule" ? "schedule" : "standalone",
      saleDate: String(row.sale_date),
      dueDate: row.due_date ? String(row.due_date) : null,
      finalAmount: centsToNumber(dbCents(row.final_amount)),
      balance: centsToNumber(dbCents(row.balance)),
      netReceived: centsToNumber(dbCents(row.net_paid)),
      refundedAmount: centsToNumber(dbCents(row.refunded_total)),
      status: row.display_status as SaleDisplayStatus,
      deliveryStatus: (row.delivery_status as SaleDeliveryStatus | null) ?? null,
      agendaCode: row.agenda_code ? String(row.agenda_code) : null,
    }))

    return {
      rows,
      summary: {
        count: total,
        totalValue: centsToNumber(dbCents(summaryRow.total_value)),
        received: centsToNumber(dbCents(summaryRow.received)),
        pending: centsToNumber(dbCents(summaryRow.pending)),
        refunded: centsToNumber(dbCents(summaryRow.refunded)),
        cancelled: centsToNumber(dbCents(summaryRow.cancelled)),
      },
      page,
      pageSize: PAGE_SIZE,
      totalPages,
      total,
    }
  })
}

export async function createStandaloneSale(input: unknown): Promise<{ id: string }> {
  const user = await requireApprovedUser()
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Revise os dados da venda.")
  const data = input as Record<string, unknown>

  const title = readRequiredText(data.title, 120, "Informe o título da venda.")
  const customerName = readOptionalText(data.customerName, 120, "Cliente")
  const saleDate = readIsoDate(data.saleDate, "Informe uma data da venda válida.")
  const dueDateRaw = data.dueDate
  const dueDate =
    dueDateRaw === null || dueDateRaw === undefined || dueDateRaw === ""
      ? null
      : readIsoDate(dueDateRaw, "Informe uma data de vencimento válida.")
  const notes = readOptionalText(data.notes, 1000, "Observações")

  if (!Array.isArray(data.items) || data.items.length === 0) throw new Error("Inclua ao menos um item na venda.")
  if (data.items.length > 200) throw new Error("A venda pode ter no máximo 200 itens.")

  const items = data.items.map((raw, index) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(`Revise o item ${index + 1}.`)
    const item = raw as Record<string, unknown>
    const description = readRequiredText(item.description, 200, `Informe a descrição do item ${index + 1}.`)
    const quantityRaw =
      typeof item.quantity === "number"
        ? item.quantity
        : typeof item.quantity === "string" && item.quantity.trim() !== ""
          ? Number(item.quantity.replace(",", "."))
          : Number.NaN
    if (!Number.isFinite(quantityRaw) || quantityRaw <= 0) {
      throw new Error(`Informe uma quantidade válida para o item ${index + 1}.`)
    }
    const quantity = Math.round(quantityRaw * 1000) / 1000
    if (quantity <= 0 || quantity > 1_000_000) throw new Error(`Quantidade inválida no item ${index + 1}.`)
    const unitPriceCents = readMoneyCents(item.unitPrice, `Informe um valor unitário válido para o item ${index + 1}.`)
    const subtotalCents = Math.round(quantity * unitPriceCents)
    return { description, quantity, unitPriceCents, subtotalCents }
  })

  const totalCents = items.reduce((total, item) => total + item.subtotalCents, 0)
  if (totalCents > MAX_MONEY_CENTS) throw new Error("Valor total acima do limite permitido.")

  const id = await withTransaction(async (client) => {
    const saleId = randomUUID()
    const code = await nextSaleCode(client, user.id)
    const status = deriveSaleStatus(totalCents, 0)
    await client.query(
      `INSERT INTO sales (id, user_id, code, title, customer_name, source, sale_date, original_amount,
                          discount_amount, final_amount, status, due_date, notes)
       VALUES ($1, $2, $3, $4, $5, 'standalone', $6, $7, 0, $7, $8, $9, $10)`,
      [saleId, user.id, code, title, customerName, saleDate, centsToDb(totalCents), status, dueDate, notes],
    )
    for (const [index, item] of items.entries()) {
      await client.query(
        `INSERT INTO sale_items (id, sale_id, user_id, position, description, quantity, unit_price, subtotal)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          randomUUID(),
          saleId,
          user.id,
          index,
          item.description,
          item.quantity.toFixed(3),
          centsToDb(item.unitPriceCents),
          centsToDb(item.subtotalCents),
        ],
      )
    }
    return saleId
  })

  return { id }
}

export async function updateSaleValue(input: unknown): Promise<SaleValueUpdateResult> {
  const user = await requireApprovedUser()
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Revise os dados do desconto.")
  const data = input as Record<string, unknown>
  const saleId = readId(data.saleId, "Venda não encontrada.")

  return withTransaction(async (client) => {
    const sale = await lockSale(client, user.id, saleId)
    if (!sale) throw new Error("Venda não encontrada.")
    if (sale.status === "cancelled") throw new Error("Não é possível editar o valor de uma venda cancelada.")

    const currentFinalCents = dbCents(sale.final_amount)
    const { netCents } = await sumPayments(client, saleId)

    const hasDirect = data.newFinalAmount !== undefined && data.newFinalAmount !== null && data.newFinalAmount !== ""
    const hasDiscount = data.discountAmount !== undefined && data.discountAmount !== null && data.discountAmount !== ""

    let computation: DiscountComputation
    if (hasDirect) {
      const requestedCents = readMoneyCents(data.newFinalAmount, "Informe um novo valor válido para a venda.")
      computation = computeDirectValue(currentFinalCents, netCents, requestedCents)
    } else if (hasDiscount) {
      const requestedCents = readMoneyCents(data.discountAmount, "Informe um desconto válido.")
      computation = computeDiscount(currentFinalCents, netCents, requestedCents)
    } else {
      throw new Error("Informe o desconto ou o novo valor da venda.")
    }

    if (computation.appliedCents > 0) {
      const newDiscountCents = dbCents(sale.discount_amount) + computation.appliedCents
      const newStatus = deriveSaleStatus(computation.newFinalCents, netCents)
      await client.query(
        `UPDATE sales
         SET discount_amount = $3, final_amount = $4, status = $5, updated_at = now()
         WHERE id = $1 AND user_id = $2`,
        [saleId, user.id, centsToDb(newDiscountCents), centsToDb(computation.newFinalCents), newStatus],
      )
      await client.query(
        `INSERT INTO sale_adjustments (id, sale_id, user_id, kind, previous_final, new_final, amount, note)
         VALUES ($1, $2, $3, 'discount', $4, $5, $6, $7)`,
        [
          randomUUID(),
          saleId,
          user.id,
          centsToDb(currentFinalCents),
          centsToDb(computation.newFinalCents),
          centsToDb(computation.appliedCents),
          "Desconto concedido na edição do valor da venda.",
        ],
      )
    }

    const detail = await fetchSaleDetail(client, user.id, saleId)
    if (!detail) throw new Error("Venda não encontrada.")
    return {
      sale: detail,
      requestedCents: computation.requestedCents,
      appliedCents: computation.appliedCents,
      limitCents: computation.limitCents,
      adjusted: computation.adjusted,
    }
  })
}

type PaymentMethodRow = {
  id: string
  name: string
  type: string
  config: unknown
  is_active: boolean
}

export async function registerSalePayment(input: unknown): Promise<SaleDetail> {
  const user = await requireApprovedUser()
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Revise os dados do pagamento.")
  const data = input as Record<string, unknown>

  const saleId = readId(data.saleId, "Venda não encontrada.")
  const methodId = readId(data.paymentMethodId, "Selecione uma forma de pagamento.")
  const amountCents = readMoneyCents(data.amount, "Informe um valor de pagamento maior que zero.")
  if (amountCents <= 0) throw new Error("Informe um valor de pagamento maior que zero.")
  const paymentDate = readIsoDate(data.paymentDate ?? todayIsoDate(), DEFAULT_PAYMENT_DATE_NOTE)
  const note = readOptionalText(data.note, 500, "Observação")
  const transactionCode = readOptionalText(data.transactionCode, 120, "Código da transação")
  const cardBrand = readOptionalText(data.cardBrand, 60, "Bandeira")
  const clientToken =
    typeof data.clientToken === "string" && data.clientToken.trim()
      ? data.clientToken.trim().slice(0, 80)
      : null

  return withTransaction(async (client) => {
    const sale = await lockSale(client, user.id, saleId)
    if (!sale) throw new Error("Venda não encontrada.")
    if (sale.status === "cancelled") throw new Error("Não é possível registrar pagamentos em uma venda cancelada.")

    if (clientToken) {
      const existing = await client.query(
        `SELECT sale_id FROM sale_payments WHERE user_id = $1 AND client_token = $2 LIMIT 1`,
        [user.id, clientToken],
      )
      const existingSaleId = existing.rows[0]?.sale_id ? String(existing.rows[0].sale_id) : null
      if (existingSaleId) {
        if (existingSaleId !== saleId) throw new Error("Não foi possível validar este pagamento. Tente novamente.")
        const detail = await fetchSaleDetail(client, user.id, saleId)
        if (detail) return detail
      }
    }

    const { netCents } = await sumPayments(client, saleId)
    const finalCents = dbCents(sale.final_amount)
    const balanceCents = Math.max(0, finalCents - netCents)
    if (balanceCents <= 0) throw new Error("Esta venda não possui saldo pendente para receber.")
    if (amountCents > balanceCents) {
      throw new Error(`O valor máximo disponível para recebimento é ${formatCents(balanceCents)}.`)
    }

    const methodResult = await client.query(
      `SELECT id, name, type, config, is_active FROM payment_methods WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [methodId, user.id],
    )
    const method = methodResult.rows[0] as PaymentMethodRow | undefined
    if (!method) throw new Error("Forma de pagamento não encontrada.")
    if (method.is_active !== true) throw new Error("Selecione uma forma de pagamento ativa.")

    const methodType: PaymentType = isPaymentType(method.type) ? method.type : "other"
    const config = parsePaymentConfig(method.config)

    let installments: number | null = null
    if (methodType === "credit") {
      const maxInstallments =
        config.creditAllowInstallments && config.creditMaxInstallments && config.creditMaxInstallments > 1
          ? Math.floor(config.creditMaxInstallments)
          : 1
      const raw = data.installments
      const value = raw === undefined || raw === null || raw === "" ? 1 : Number(raw)
      if (!Number.isInteger(value) || value < 1 || value > maxInstallments) {
        throw new Error(
          maxInstallments > 1
            ? `Informe um número de parcelas entre 1 e ${maxInstallments}.`
            : "Esta forma de pagamento não permite parcelamento.",
        )
      }
      installments = value
    }

    await client.query(
      `INSERT INTO sale_payments (id, sale_id, user_id, payment_method_id, method_name, method_type, amount,
                                  payment_date, installments, card_brand, transaction_code, note, client_token, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'confirmed')`,
      [
        randomUUID(),
        saleId,
        user.id,
        method.id,
        method.name,
        methodType,
        centsToDb(amountCents),
        paymentDate,
        installments,
        methodType === "credit" || methodType === "debit" ? cardBrand : null,
        transactionCode,
        note,
        clientToken,
      ],
    )

    const newStatus = deriveSaleStatus(finalCents, netCents + amountCents)
    await client.query(`UPDATE sales SET status = $3, updated_at = now() WHERE id = $1 AND user_id = $2`, [
      saleId,
      user.id,
      newStatus,
    ])

    const detail = await fetchSaleDetail(client, user.id, saleId)
    if (!detail) throw new Error("Venda não encontrada.")
    return detail
  })
}

export async function refundSalePayment(input: unknown): Promise<SaleDetail> {
  const user = await requireApprovedUser()
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Revise os dados do estorno.")
  const data = input as Record<string, unknown>

  const paymentId = readId(data.paymentId, "Pagamento não encontrado.")
  const reason = readRequiredText(data.reason, 300, "Informe o motivo do estorno.")
  const amountCents = readMoneyCents(data.amount, "Informe um valor de estorno maior que zero.")

  return withTransaction(async (client) => {
    const paymentLookup = await client.query(
      `SELECT id, sale_id FROM sale_payments WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [paymentId, user.id],
    )
    const lookup = paymentLookup.rows[0] as { id: string; sale_id: string } | undefined
    if (!lookup) throw new Error("Pagamento não encontrado.")

    const sale = await lockSale(client, user.id, lookup.sale_id)
    if (!sale) throw new Error("Venda não encontrada.")
    if (sale.status === "cancelled") throw new Error("Venda cancelada não permite novos estornos.")

    const paymentResult = await client.query(
      `SELECT id, amount FROM sale_payments WHERE id = $1 AND sale_id = $2 AND user_id = $3 FOR UPDATE`,
      [paymentId, lookup.sale_id, user.id],
    )
    const payment = paymentResult.rows[0] as { id: string; amount: string } | undefined
    if (!payment) throw new Error("Pagamento não encontrado.")

    const refundedResult = await client.query(
      `SELECT COALESCE(SUM(amount), 0) AS refunded FROM sale_refunds WHERE payment_id = $1 AND user_id = $2`,
      [paymentId, user.id],
    )
    const paymentCents = dbCents(payment.amount)
    const alreadyRefundedCents = dbCents(refundedResult.rows[0]?.refunded)
    const availableCents = refundableCents(paymentCents, alreadyRefundedCents)

    const error = refundAmountError(amountCents, availableCents)
    if (error) throw new Error(error)

    await client.query(
      `INSERT INTO sale_refunds (id, sale_id, payment_id, user_id, amount, reason, refund_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [randomUUID(), lookup.sale_id, paymentId, user.id, centsToDb(amountCents), reason, todayIsoDate()],
    )

    const newPaymentStatus = paymentStatusFromRefunds(paymentCents, alreadyRefundedCents + amountCents)
    await client.query(`UPDATE sale_payments SET status = $3, updated_at = now() WHERE id = $1 AND user_id = $2`, [
      paymentId,
      user.id,
      newPaymentStatus,
    ])

    const { netCents } = await sumPayments(client, lookup.sale_id)
    const newStatus = deriveSaleStatus(dbCents(sale.final_amount), netCents)
    await client.query(`UPDATE sales SET status = $3, updated_at = now() WHERE id = $1 AND user_id = $2`, [
      lookup.sale_id,
      user.id,
      newStatus,
    ])

    const detail = await fetchSaleDetail(client, user.id, lookup.sale_id)
    if (!detail) throw new Error("Venda não encontrada.")
    return detail
  })
}

export async function cancelSale(input: unknown): Promise<SaleDetail> {
  const user = await requireApprovedUser()
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Revise os dados do cancelamento.")
  const data = input as Record<string, unknown>

  const saleId = readId(data.saleId, "Venda não encontrada.")
  const reason = readRequiredText(data.reason, 500, "Informe o motivo do cancelamento.")

  return withTransaction(async (client) => {
    const sale = await lockSale(client, user.id, saleId)
    if (!sale) throw new Error("Venda não encontrada.")
    if (sale.status === "cancelled") throw new Error("Esta venda já foi cancelada.")

    const { netCents } = await sumPayments(client, saleId)
    if (netCents > 0) {
      throw new Error(
        `Estorne integralmente os pagamentos antes de cancelar. Valor líquido recebido: ${formatCents(netCents)}.`,
      )
    }

    const finalCents = dbCents(sale.final_amount)
    await client.query(
      `UPDATE sales
       SET status = 'cancelled', cancelled_at = now(), cancel_reason = $3, updated_at = now()
       WHERE id = $1 AND user_id = $2`,
      [saleId, user.id, reason],
    )
    await client.query(
      `UPDATE sale_payment_links SET status = 'closed', closed_at = now()
       WHERE sale_id = $1 AND user_id = $2 AND status = 'active'`,
      [saleId, user.id],
    )
    if (sale.agenda_task_id) {
      // Cancelamento vinculado: o agendamento correspondente é cancelado na mesma transação (etapa 07).
      await client.query(
        `UPDATE agenda_tasks SET cancelled_at = COALESCE(cancelled_at, now()), updated_at = now()
         WHERE id = $1 AND user_id = $2`,
        [sale.agenda_task_id, user.id],
      )
    }
    await client.query(
      `INSERT INTO sale_adjustments (id, sale_id, user_id, kind, previous_final, new_final, amount, note)
       VALUES ($1, $2, $3, 'cancel', $4, $4, 0, $5)`,
      [randomUUID(), saleId, user.id, centsToDb(finalCents), reason],
    )

    const detail = await fetchSaleDetail(client, user.id, saleId)
    if (!detail) throw new Error("Venda não encontrada.")
    return detail
  })
}

export async function updateSaleDueDate(input: unknown): Promise<SaleDetail> {
  const user = await requireApprovedUser()
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Revise a data de vencimento.")
  const data = input as Record<string, unknown>
  const saleId = readId(data.saleId, "Venda não encontrada.")
  const dueDate =
    data.dueDate === null || data.dueDate === undefined || data.dueDate === ""
      ? null
      : readIsoDate(data.dueDate, "Informe uma data de vencimento válida.")

  return withTransaction(async (client) => {
    const sale = await lockSale(client, user.id, saleId)
    if (!sale) throw new Error("Venda não encontrada.")
    if (sale.status === "cancelled") throw new Error("Não é possível alterar o vencimento de uma venda cancelada.")

    if (sale.source === "schedule") {
      const terms = await client.query(
        `SELECT allow_individual_change FROM payment_terms_settings WHERE user_id = $1 LIMIT 1`,
        [user.id],
      )
      if (terms.rows[0]?.allow_individual_change !== true) {
        throw new Error("As configurações de pagamento não permitem alterar o vencimento individualmente.")
      }
    }

    await client.query(`UPDATE sales SET due_date = $3, updated_at = now() WHERE id = $1 AND user_id = $2`, [
      saleId,
      user.id,
      dueDate,
    ])

    const detail = await fetchSaleDetail(client, user.id, saleId)
    if (!detail) throw new Error("Venda não encontrada.")
    return detail
  })
}

export type PixPaymentLink = {
  token: string
  url: string
  amount: number
}

export async function createPixPaymentLink(input: unknown): Promise<PixPaymentLink> {
  const user = await requireApprovedUser()
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Revise os dados da cobrança PIX.")
  const data = input as Record<string, unknown>
  const saleId = readId(data.saleId, "Venda não encontrada.")
  const methodId = readId(data.paymentMethodId, "Selecione uma forma de pagamento PIX.")

  return withTransaction(async (client) => {
    const sale = await lockSale(client, user.id, saleId)
    if (!sale) throw new Error("Venda não encontrada.")
    if (sale.status === "cancelled") throw new Error("Não é possível gerar cobrança para uma venda cancelada.")

    const { netCents } = await sumPayments(client, saleId)
    const balanceCents = Math.max(0, dbCents(sale.final_amount) - netCents)
    if (balanceCents <= 0) throw new Error("Esta venda não possui saldo pendente para cobrança.")
    const amountCents =
      data.amount === undefined || data.amount === null || data.amount === ""
        ? balanceCents
        : readMoneyCents(data.amount, "Informe um valor de cobrança válido.")
    if (amountCents <= 0) throw new Error("Informe um valor de cobrança maior que zero.")
    if (amountCents > balanceCents) {
      throw new Error(`O valor máximo para cobrança é o saldo pendente: ${formatCents(balanceCents)}.`)
    }

    const methodResult = await client.query(
      `SELECT id, name, type, config, is_active FROM payment_methods WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [methodId, user.id],
    )
    const method = methodResult.rows[0] as PaymentMethodRow | undefined
    if (!method) throw new Error("Forma de pagamento não encontrada.")
    if (method.is_active !== true) throw new Error("Selecione uma forma de pagamento ativa.")
    if (method.type !== "pix") throw new Error("A página de pagamento está disponível apenas para formas PIX.")

    const config = parsePaymentConfig(method.config)
    if (!config.pixKey.trim() || !config.pixBeneficiary.trim()) {
      throw new Error("Complete o cadastro PIX (beneficiário e chave) na forma de pagamento antes de gerar a página.")
    }

    const token = randomBytes(24).toString("base64url")
    await client.query(
      `INSERT INTO sale_payment_links (id, token, sale_id, payment_method_id, user_id, amount, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'active')`,
      [randomUUID(), token, saleId, method.id, user.id, centsToDb(amountCents)],
    )

    return { token, url: `/pagamento/${token}`, amount: centsToNumber(amountCents) }
  })
}
