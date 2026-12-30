'use server'

import { db } from '@/lib/db'
import { requireApprovedUser } from '@/lib/authz'
import { EMPTY_PAYMENT_TERMS, type PaymentTermsSettings } from '@/lib/payment-terms'
import { sql } from 'drizzle-orm'

export async function getPaymentTermsSettings(): Promise<PaymentTermsSettings> {
  const user = await requireApprovedUser()
  const result = await db.execute(sql`
    SELECT enabled, days, allow_individual_change
    FROM payment_terms_settings
    WHERE user_id = ${user.id}
    LIMIT 1
  `)
  const row = result.rows[0] as Record<string, unknown> | undefined
  if (!row) return EMPTY_PAYMENT_TERMS
  return {
    enabled: row.enabled === true,
    days: Number(row.days ?? 0),
    allowIndividualChange: row.allow_individual_change === true,
  }
}

export async function savePaymentTermsSettings(input: unknown): Promise<PaymentTermsSettings> {
  const user = await requireApprovedUser()
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Revise as configurações de prazo.')
  const data = input as Record<string, unknown>
  if (typeof data.enabled !== 'boolean' || typeof data.allowIndividualChange !== 'boolean') {
    throw new Error('Revise as configurações de prazo.')
  }
  const days = data.days
  if (typeof days !== 'number' || !Number.isInteger(days) || days < 0 || days > 365) {
    throw new Error('Informe uma quantidade de dias entre 0 e 365.')
  }
  if (data.enabled && days < 1) throw new Error('Informe a quantidade de dias do prazo padrão.')
  const settings: PaymentTermsSettings = {
    enabled: data.enabled,
    days,
    allowIndividualChange: data.allowIndividualChange,
  }
  await db.execute(sql`
    INSERT INTO payment_terms_settings (user_id, enabled, days, allow_individual_change, updated_at)
    VALUES (${user.id}, ${settings.enabled}, ${settings.days}, ${settings.allowIndividualChange}, now())
    ON CONFLICT (user_id) DO UPDATE SET
      enabled = EXCLUDED.enabled,
      days = EXCLUDED.days,
      allow_individual_change = EXCLUDED.allow_individual_change,
      updated_at = now()
  `)
  return settings
}
