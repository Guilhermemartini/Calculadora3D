'use server'

import { db } from '@/lib/db'
import { requireLegacyDataAccess } from '@/lib/authz'
import { EMPTY_COMPANY, type CompanyInfo } from '@/lib/quote-details'
import { formatPhone, formatPhoneForDisplay, phoneValidationMessage } from '@/lib/phone'
import { sql } from 'drizzle-orm'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const LOGO_DATA_PATTERN = /^data:image\/(png|jpeg);base64,/
const MAX_LOGO_DATA_LENGTH = 400_000

function text(value: unknown): string {
  return value ? String(value) : ''
}

export async function getCompanySettings(): Promise<CompanyInfo> {
  const user = await requireLegacyDataAccess('budgets')
  const result = await db.execute(sql`SELECT company_name, whatsapp, instagram, email, logo_data FROM company_settings WHERE user_id = ${user.id} LIMIT 1`)
  const row = result.rows[0] as Record<string, unknown> | undefined
  if (!row) return EMPTY_COMPANY
  return {
    companyName: text(row.company_name),
    whatsapp: formatPhoneForDisplay(text(row.whatsapp)),
    instagram: text(row.instagram),
    email: text(row.email),
    logoData: row.logo_data ? String(row.logo_data) : null,
  }
}

export async function saveCompanySettings(input: CompanyInfo) {
  const user = await requireLegacyDataAccess('budgets')
  const companyName = input.companyName.trim().slice(0, 120)
  const whatsapp = formatPhone(input.whatsapp)
  const whatsappError = phoneValidationMessage(whatsapp)
  if (whatsappError) throw new Error(whatsappError)
  const instagram = input.instagram.trim().slice(0, 60)
  const email = input.email.trim().slice(0, 120)
  if (email && !EMAIL_PATTERN.test(email)) throw new Error('Informe um e-mail válido.')
  const logoData = input.logoData
  if (logoData && (!LOGO_DATA_PATTERN.test(logoData) || logoData.length > MAX_LOGO_DATA_LENGTH)) {
    throw new Error('A logo deve ser PNG ou JPEG de até 300 KB.')
  }
  await db.execute(sql`
    INSERT INTO company_settings (user_id, company_name, whatsapp, instagram, email, logo_data, updated_at)
    VALUES (${user.id}, ${companyName || null}, ${whatsapp || null}, ${instagram || null}, ${email || null}, ${logoData}, now())
    ON CONFLICT (user_id) DO UPDATE SET
      company_name = EXCLUDED.company_name,
      whatsapp = EXCLUDED.whatsapp,
      instagram = EXCLUDED.instagram,
      email = EXCLUDED.email,
      logo_data = EXCLUDED.logo_data,
      updated_at = now()
  `)
}
