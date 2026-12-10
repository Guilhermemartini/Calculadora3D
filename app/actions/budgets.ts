'use server'

import { db } from '@/lib/db'
import { requireLegacyDataAccess } from '@/lib/authz'
import { del } from '@vercel/blob'
import { sql } from 'drizzle-orm'
import { normalizeValidityDays, type CommercialDetails, type CustomerDetails } from '@/lib/quote-details'
import { formatPhone, formatPhoneForDisplay, phoneValidationMessage } from '@/lib/phone'

export type Budget = {
  id: string
  name: string
  stlFileName: string | null
  stlFileData: string | null
  snapshotData: string | null
  weight: number
  hours: number
  minutes: number
  printValue: number
  finishes: Array<{ name: string; value: number }>
  freightEnabled: boolean
  origin: string | null
  destination: string | null
  distanceKm: number
  vehicle: string | null
  freightValue: number
  totalValue: number
  customer: CustomerDetails
  commercial: CommercialDetails
  agendaTaskId: string | null
  createdAt: string
  updatedAt: string
}

type BudgetSaveInput = Omit<Budget, 'createdAt' | 'updatedAt' | 'agendaTaskId'>

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

function text(value: unknown, maxLength: number): string {
  return value ? String(value).slice(0, maxLength) : ''
}

function nullable(value: string): string | null {
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function map(row: Record<string, unknown>): Budget {
  return {
    id: String(row.id), name: String(row.name), stlFileName: row.stl_file_name ? String(row.stl_file_name) : null,
    stlFileData: row.stl_file_data ? String(row.stl_file_data) : null, snapshotData: row.snapshot_data ? String(row.snapshot_data) : null,
    weight: Number(row.weight), hours: Number(row.hours), minutes: Number(row.minutes), printValue: Number(row.print_value),
    finishes: Array.isArray(row.finishes) ? row.finishes as Budget['finishes'] : [], freightEnabled: Boolean(row.freight_enabled),
    origin: row.origin ? String(row.origin) : null, destination: row.destination ? String(row.destination) : null,
    distanceKm: Number(row.distance_km), vehicle: row.vehicle ? String(row.vehicle) : null, freightValue: Number(row.freight_value), totalValue: Number(row.total_value),
    customer: {
      name: text(row.customer_name, 120),
      phone: formatPhoneForDisplay(text(row.customer_phone, 40)),
      deliveryDate: text(row.delivery_date_text, 10),
      deliveryTime: text(row.delivery_time, 5),
    },
    commercial: {
      productDescription: text(row.product_description, 2000),
      productColor: text(row.product_color, 120),
      productDimensions: text(row.product_dimensions, 120),
      validity: normalizeValidityDays(text(row.validity, 120)),
      paymentTerms: text(row.payment_terms, 500),
      commercialNotes: text(row.commercial_notes, 2000),
      showMaterialInPdf: Boolean(row.show_material_in_pdf),
    },
    agendaTaskId: row.agenda_task_id ? String(row.agenda_task_id) : null,
    createdAt: String(row.created_at), updatedAt: String(row.updated_at),
  }
}

function budgetDetails(input: BudgetSaveInput) {
  const phoneError = phoneValidationMessage(input.customer.phone)
  if (phoneError) throw new Error(phoneError)
  return {
    customerName: nullable(text(input.customer.name, 120)),
    customerPhone: nullable(formatPhone(text(input.customer.phone, 40))),
    deliveryDate: DATE_PATTERN.test(input.customer.deliveryDate) ? input.customer.deliveryDate : null,
    deliveryTime: TIME_PATTERN.test(input.customer.deliveryTime) ? input.customer.deliveryTime : null,
    productDescription: nullable(text(input.commercial.productDescription, 2000)),
    productColor: nullable(text(input.commercial.productColor, 120)),
    productDimensions: nullable(text(input.commercial.productDimensions, 120)),
    validity: nullable(normalizeValidityDays(text(input.commercial.validity, 120))),
    paymentTerms: nullable(text(input.commercial.paymentTerms, 500)),
    commercialNotes: nullable(text(input.commercial.commercialNotes, 2000)),
    showMaterialInPdf: input.commercial.showMaterialInPdf === true,
  }
}

export async function listBudgets() {
  const user = await requireLegacyDataAccess('budgets')
  const result = await db.execute(sql`
    SELECT b.*, to_char(b.delivery_date, 'YYYY-MM-DD') AS delivery_date_text, t.id AS agenda_task_id
    FROM budgets b
    LEFT JOIN agenda_tasks t ON t.budget_id = b.id AND t.user_id = b.user_id
    WHERE b.user_id = ${user.id}
    ORDER BY b.created_at DESC
  `)
  return result.rows.map((row) => map(row as Record<string, unknown>))
}

export async function getBudget(id: string) {
  const user = await requireLegacyDataAccess('budgets')
  const result = await db.execute(sql`
    SELECT b.*, to_char(b.delivery_date, 'YYYY-MM-DD') AS delivery_date_text, t.id AS agenda_task_id
    FROM budgets b
    LEFT JOIN agenda_tasks t ON t.budget_id = b.id AND t.user_id = b.user_id
    WHERE b.id = ${id} AND b.user_id = ${user.id}
    LIMIT 1
  `)
  return result.rows[0] ? map(result.rows[0] as Record<string, unknown>) : null
}

export async function saveBudget(input: BudgetSaveInput) {
  const user = await requireLegacyDataAccess('budgets')
  const existing = await db.execute(sql`SELECT stl_file_data FROM budgets WHERE id = ${input.id} AND user_id = ${user.id} LIMIT 1`)
  const existingPathname = (existing.rows[0] as { stl_file_data?: string | null } | undefined)?.stl_file_data ?? null
  const pendingPathname = `budgets/${user.id}/pending/${input.id}/`
  if (input.stlFileData && !input.stlFileData.startsWith(pendingPathname) && input.stlFileData !== existingPathname) {
    throw new Error('O arquivo STL não pertence a esta conta ou orçamento.')
  }
  const details = budgetDetails(input)
  await db.execute(sql`
    INSERT INTO budgets (
      id, user_id, name, stl_file_name, stl_file_data, snapshot_data, weight, hours, minutes, print_value, finishes,
      freight_enabled, origin, destination, distance_km, vehicle, freight_value, total_value,
      customer_name, customer_phone, delivery_date, delivery_time, product_description, product_color, product_dimensions,
      validity, payment_terms, commercial_notes, show_material_in_pdf
    ) VALUES (
      ${input.id}, ${user.id}, ${input.name}, ${input.stlFileName}, ${input.stlFileData}, ${input.snapshotData}, ${input.weight}, ${input.hours}, ${input.minutes}, ${input.printValue}, ${JSON.stringify(input.finishes)}::jsonb,
      ${input.freightEnabled}, ${input.origin}, ${input.destination}, ${input.distanceKm}, ${input.vehicle}, ${input.freightValue}, ${input.totalValue},
      ${details.customerName}, ${details.customerPhone}, ${details.deliveryDate}::date, ${details.deliveryTime}, ${details.productDescription}, ${details.productColor}, ${details.productDimensions},
      ${details.validity}, ${details.paymentTerms}, ${details.commercialNotes}, ${details.showMaterialInPdf}
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name, stl_file_name = EXCLUDED.stl_file_name, stl_file_data = EXCLUDED.stl_file_data, snapshot_data = EXCLUDED.snapshot_data,
      weight = EXCLUDED.weight, hours = EXCLUDED.hours, minutes = EXCLUDED.minutes, print_value = EXCLUDED.print_value, finishes = EXCLUDED.finishes,
      freight_enabled = EXCLUDED.freight_enabled, origin = EXCLUDED.origin, destination = EXCLUDED.destination, distance_km = EXCLUDED.distance_km,
      vehicle = EXCLUDED.vehicle, freight_value = EXCLUDED.freight_value, total_value = EXCLUDED.total_value,
      customer_name = EXCLUDED.customer_name, customer_phone = EXCLUDED.customer_phone, delivery_date = EXCLUDED.delivery_date, delivery_time = EXCLUDED.delivery_time,
      product_description = EXCLUDED.product_description, product_color = EXCLUDED.product_color, product_dimensions = EXCLUDED.product_dimensions,
      validity = EXCLUDED.validity, payment_terms = EXCLUDED.payment_terms, commercial_notes = EXCLUDED.commercial_notes,
      show_material_in_pdf = EXCLUDED.show_material_in_pdf, updated_at = now()
    WHERE budgets.user_id = EXCLUDED.user_id
  `)
  if (existingPathname && existingPathname !== input.stlFileData && existingPathname.startsWith(`budgets/${user.id}/`)) {
    await del(existingPathname).catch((error) => console.error('Budget STL cleanup failed:', error))
  }
}

export async function deleteBudget(id: string) {
  const user = await requireLegacyDataAccess('budgets')
  const result = await db.execute(sql`DELETE FROM budgets WHERE id = ${id} AND user_id = ${user.id} RETURNING stl_file_data`)
  const pathname = (result.rows[0] as { stl_file_data?: string | null } | undefined)?.stl_file_data
  if (pathname?.startsWith(`budgets/${user.id}/`)) {
    await del(pathname).catch((error) => console.error('Budget STL cleanup failed:', error))
  }
}
