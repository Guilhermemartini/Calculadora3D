'use server'

import { db } from '@/lib/db'
import { requireApprovedUser } from '@/lib/authz'
import { digitsOnly, formatCep, formatTaxId, isValidTaxId, STATE_VALUES } from '@/lib/company'
import { EMPTY_COMPANY, type CompanyInfo } from '@/lib/quote-details'
import { formatPhone, formatPhoneForDisplay, phoneValidationMessage } from '@/lib/phone'
import { sql } from 'drizzle-orm'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const WEBSITE_PATTERN = /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i
const LOGO_DATA_PATTERN = /^data:image\/(png|jpeg);base64,/
const MAX_LOGO_DATA_LENGTH = 400_000

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function trimmed(value: unknown, max: number): string {
  return text(value).trim().slice(0, max)
}

export async function getCompanySettings(): Promise<CompanyInfo> {
  const user = await requireApprovedUser()
  const result = await db.execute(sql`
    SELECT company_name, legal_name, tax_id, whatsapp, phone, instagram, email, website, logo_data,
           postal_code, state, city, neighborhood, street, street_number, address_complement
    FROM company_settings
    WHERE user_id = ${user.id}
    LIMIT 1
  `)
  const row = result.rows[0] as Record<string, unknown> | undefined
  if (!row) return EMPTY_COMPANY
  const taxId = text(row.tax_id)
  const postalCode = text(row.postal_code)
  return {
    companyName: text(row.company_name),
    legalName: text(row.legal_name),
    taxId: taxId ? formatTaxId(taxId) : '',
    whatsapp: formatPhoneForDisplay(text(row.whatsapp)),
    phone: formatPhoneForDisplay(text(row.phone)),
    instagram: text(row.instagram),
    email: text(row.email),
    website: text(row.website),
    logoData: row.logo_data ? String(row.logo_data) : null,
    postalCode: postalCode ? formatCep(postalCode) : '',
    state: text(row.state),
    city: text(row.city),
    neighborhood: text(row.neighborhood),
    street: text(row.street),
    streetNumber: text(row.street_number),
    addressComplement: text(row.address_complement),
  }
}

export async function saveCompanySettings(input: CompanyInfo) {
  const user = await requireApprovedUser()
  if (!input || typeof input !== 'object') throw new Error('Revise os dados da empresa.')

  const companyName = trimmed(input.companyName, 120)
  const legalName = trimmed(input.legalName, 160)

  const taxIdDigits = digitsOnly(text(input.taxId))
  if (taxIdDigits && !isValidTaxId(taxIdDigits)) throw new Error('Informe um CPF ou CNPJ válido.')
  const taxId = taxIdDigits ? formatTaxId(taxIdDigits) : null

  const whatsapp = formatPhone(text(input.whatsapp))
  const whatsappError = phoneValidationMessage(whatsapp)
  if (whatsappError) throw new Error(whatsappError)
  const phone = formatPhone(text(input.phone))
  const phoneError = phoneValidationMessage(phone)
  if (phoneError) throw new Error(phoneError)

  const instagram = trimmed(input.instagram, 60)
  const email = trimmed(input.email, 120)
  if (email && !EMAIL_PATTERN.test(email)) throw new Error('Informe um e-mail válido.')
  const website = trimmed(input.website, 200)
  if (website && !WEBSITE_PATTERN.test(website)) throw new Error('Informe um site válido, como empresa.com.br.')

  const logoData = input.logoData
  if (logoData && (!LOGO_DATA_PATTERN.test(logoData) || logoData.length > MAX_LOGO_DATA_LENGTH)) {
    throw new Error('A logo deve ser PNG ou JPEG de até 300 KB.')
  }

  const postalDigits = digitsOnly(text(input.postalCode))
  if (postalDigits && postalDigits.length !== 8) throw new Error('Informe um CEP com 8 dígitos.')
  const postalCode = postalDigits || null

  const state = trimmed(input.state, 2).toUpperCase()
  if (state && !STATE_VALUES.includes(state)) throw new Error('Selecione um estado válido.')

  const city = trimmed(input.city, 100)
  const neighborhood = trimmed(input.neighborhood, 100)
  const street = trimmed(input.street, 160)
  const streetNumber = trimmed(input.streetNumber, 20)
  const addressComplement = trimmed(input.addressComplement, 120)

  await db.execute(sql`
    INSERT INTO company_settings (
      user_id, company_name, legal_name, tax_id, whatsapp, phone, instagram, email, website, logo_data,
      postal_code, state, city, neighborhood, street, street_number, address_complement, updated_at
    )
    VALUES (
      ${user.id}, ${companyName || null}, ${legalName || null}, ${taxId}, ${whatsapp || null}, ${phone || null},
      ${instagram || null}, ${email || null}, ${website || null}, ${logoData},
      ${postalCode}, ${state || null}, ${city || null}, ${neighborhood || null}, ${street || null},
      ${streetNumber || null}, ${addressComplement || null}, now()
    )
    ON CONFLICT (user_id) DO UPDATE SET
      company_name = EXCLUDED.company_name,
      legal_name = EXCLUDED.legal_name,
      tax_id = EXCLUDED.tax_id,
      whatsapp = EXCLUDED.whatsapp,
      phone = EXCLUDED.phone,
      instagram = EXCLUDED.instagram,
      email = EXCLUDED.email,
      website = EXCLUDED.website,
      logo_data = EXCLUDED.logo_data,
      postal_code = EXCLUDED.postal_code,
      state = EXCLUDED.state,
      city = EXCLUDED.city,
      neighborhood = EXCLUDED.neighborhood,
      street = EXCLUDED.street,
      street_number = EXCLUDED.street_number,
      address_complement = EXCLUDED.address_complement,
      updated_at = now()
  `)
  return { saved: true }
}
