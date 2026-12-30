'use server'

import { pool } from '@/lib/db'
import { requireApprovedUser } from '@/lib/authz'
import { formatTaxId, isValidTaxId } from '@/lib/company'
import { formatPhone, phoneValidationMessage } from '@/lib/phone'
import {
  SUPPLIER_CATEGORIES,
  type StockStatus,
  type Supplier,
  type SupplierCategory,
} from '@/lib/stock'
import { randomUUID } from 'node:crypto'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const WEBSITE_PATTERN = /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function trimmed(value: unknown, max: number): string {
  return text(value).trim().slice(0, max)
}

function mapSupplier(row: Record<string, unknown>): Supplier {
  const categories = Array.isArray(row.categories)
    ? (row.categories as unknown[]).filter((value): value is SupplierCategory =>
        SUPPLIER_CATEGORIES.includes(value as SupplierCategory),
      )
    : []
  return {
    id: String(row.id),
    name: text(row.name),
    legalName: text(row.legal_name),
    taxId: text(row.tax_id),
    phone: text(row.phone),
    whatsapp: text(row.whatsapp),
    email: text(row.email),
    website: text(row.website),
    categories,
    status: row.status === 'inactive' ? 'inactive' : 'active',
    notes: text(row.notes),
    linkedItems: Number(row.linked_items ?? 0),
  }
}

const SUPPLIER_SELECT = `
  SELECT s.id, s.name, s.legal_name, s.tax_id, s.phone, s.whatsapp, s.email, s.website,
         s.categories, s.status, s.notes,
         (SELECT COUNT(*)::int FROM stock_items i WHERE i.supplier_id = s.id AND i.user_id = s.user_id) AS linked_items
  FROM suppliers s
  WHERE s.user_id = $1
  ORDER BY s.name ASC
`

export async function listSuppliers(): Promise<Supplier[]> {
  const user = await requireApprovedUser()
  const result = await pool.query(SUPPLIER_SELECT, [user.id])
  return result.rows.map((row) => mapSupplier(row as Record<string, unknown>))
}

export async function saveSupplier(input: unknown): Promise<Supplier> {
  const user = await requireApprovedUser()
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Revise os dados do fornecedor.')
  const data = input as Record<string, unknown>
  const id = typeof data.id === 'string' && data.id ? data.id : null

  const name = trimmed(data.name, 120)
  if (!name) throw new Error('Informe o nome do fornecedor.')
  const legalName = trimmed(data.legalName, 160)

  const taxIdDigits = text(data.taxId).replace(/\D/g, '')
  if (taxIdDigits && !isValidTaxId(taxIdDigits)) throw new Error('Informe um CPF ou CNPJ válido.')
  const taxId = taxIdDigits ? formatTaxId(taxIdDigits) : null

  const phone = formatPhone(text(data.phone))
  const phoneError = phoneValidationMessage(phone)
  if (phoneError) throw new Error(phoneError)
  const whatsapp = formatPhone(text(data.whatsapp))
  const whatsappError = phoneValidationMessage(whatsapp)
  if (whatsappError) throw new Error(whatsappError)

  const email = trimmed(data.email, 120)
  if (email && !EMAIL_PATTERN.test(email)) throw new Error('Informe um e-mail válido.')
  const website = trimmed(data.website, 200)
  if (website && !WEBSITE_PATTERN.test(website)) throw new Error('Informe um site válido, como loja.com.br.')
  const notes = trimmed(data.notes, 600)

  const rawCategories = Array.isArray(data.categories) ? data.categories : []
  const categories = SUPPLIER_CATEGORIES.filter((category) => rawCategories.includes(category))
  if (!categories.length) throw new Error('Selecione ao menos uma categoria de fornecimento.')
  const status: StockStatus = data.status === 'inactive' ? 'inactive' : 'active'

  let savedId = id
  if (id) {
    const result = await pool.query(
      `UPDATE suppliers
       SET name = $1, legal_name = $2, tax_id = $3, phone = $4, whatsapp = $5, email = $6, website = $7,
           categories = $8::text[], status = $9, notes = $10, updated_at = now()
       WHERE id = $11 AND user_id = $12
       RETURNING id`,
      [name, legalName || null, taxId, phone || null, whatsapp || null, email || null, website || null, categories, status, notes || null, id, user.id],
    )
    if (!result.rowCount) throw new Error('Fornecedor não encontrado.')
  } else {
    savedId = randomUUID()
    await pool.query(
      `INSERT INTO suppliers (id, user_id, name, legal_name, tax_id, phone, whatsapp, email, website, categories, status, notes, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::text[],$11,$12,now(),now())`,
      [savedId, user.id, name, legalName || null, taxId, phone || null, whatsapp || null, email || null, website || null, categories, status, notes || null],
    )
  }

  const result = await pool.query(`${SUPPLIER_SELECT.replace('ORDER BY s.name ASC', '')}`.replace('WHERE s.user_id = $1', 'WHERE s.user_id = $1 AND s.id = $2'), [user.id, savedId])
  return mapSupplier(result.rows[0] as Record<string, unknown>)
}

export async function setSupplierStatus(id: unknown, status: unknown) {
  const user = await requireApprovedUser()
  if (typeof id !== 'string' || !id) throw new Error('Fornecedor não encontrado.')
  const nextStatus: StockStatus = status === 'inactive' ? 'inactive' : 'active'
  const result = await pool.query(
    'UPDATE suppliers SET status = $1, updated_at = now() WHERE id = $2 AND user_id = $3 RETURNING id',
    [nextStatus, id, user.id],
  )
  if (!result.rowCount) throw new Error('Fornecedor não encontrado.')
  return { id, status: nextStatus }
}
