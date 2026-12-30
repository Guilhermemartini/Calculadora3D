'use server'

import { db, pool } from '@/lib/db'
import { requireApprovedUser } from '@/lib/authz'
import {
  EMPTY_PAYMENT_CONFIG,
  isPaymentType,
  parsePaymentMethodRow,
  PIX_KEY_TYPES,
  TRANSFER_ACCOUNT_TYPES,
  type PaymentMethod,
  type PaymentMethodConfig,
  type PaymentType,
} from '@/lib/payment-methods'
import { sql } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'

const QR_CODE_PATTERN = /^data:image\/(png|jpeg|webp);base64,/
const MAX_QR_CODE_LENGTH = 1_500_000

function readText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function readFee(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  if (value < 0) throw new Error('A taxa informada não pode ser negativa.')
  if (value > 100_000_000) throw new Error('Revise a taxa informada.')
  return Math.round(value * 100) / 100
}

function readWholeNumber(value: unknown, min: number, max: number, label: string): number | null {
  if (value === null || value === undefined) return null
  if (typeof value !== 'number' || !Number.isInteger(value)) throw new Error(`Informe ${label} com um número inteiro.`)
  if (value < min || value > max) throw new Error(`Informe ${label} entre ${min} e ${max}.`)
  return value
}

function sanitizeConfig(type: PaymentType, raw: unknown): PaymentMethodConfig {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const config: PaymentMethodConfig = { ...EMPTY_PAYMENT_CONFIG }

  switch (type) {
    case 'pix': {
      const qrCode = typeof source.pixQrCodeData === 'string' && source.pixQrCodeData ? source.pixQrCodeData : null
      if (qrCode && (!QR_CODE_PATTERN.test(qrCode) || qrCode.length > MAX_QR_CODE_LENGTH)) {
        throw new Error('Envie o QR Code como imagem PNG, JPEG ou WebP de até 1 MB.')
      }
      config.pixBeneficiary = readText(source.pixBeneficiary, 120)
      config.pixKeyType = PIX_KEY_TYPES.includes(source.pixKeyType as PaymentMethodConfig['pixKeyType'])
        ? (source.pixKeyType as PaymentMethodConfig['pixKeyType'])
        : 'aleatoria'
      config.pixKey = readText(source.pixKey, 200)
      config.pixQrCodeData = qrCode
      break
    }
    case 'debit': {
      config.debitOperator = readText(source.debitOperator, 80)
      config.debitFee = readFee(source.debitFee)
      break
    }
    case 'credit': {
      config.creditOperator = readText(source.creditOperator, 80)
      config.creditAllowInstallments = source.creditAllowInstallments === true
      config.creditMaxInstallments = config.creditAllowInstallments
        ? readWholeNumber(source.creditMaxInstallments, 1, 48, 'o número máximo de parcelas')
        : null
      config.creditFee = readFee(source.creditFee)
      break
    }
    case 'boleto': {
      config.boletoIssuer = readText(source.boletoIssuer, 120)
      config.boletoDueDays = readWholeNumber(source.boletoDueDays, 1, 365, 'o prazo de vencimento')
      config.boletoFee = readFee(source.boletoFee)
      break
    }
    case 'transfer': {
      config.transferHolder = readText(source.transferHolder, 120)
      config.transferDocument = readText(source.transferDocument, 20)
      config.transferBank = readText(source.transferBank, 80)
      config.transferAgency = readText(source.transferAgency, 20)
      config.transferAccount = readText(source.transferAccount, 30)
      config.transferAccountType = TRANSFER_ACCOUNT_TYPES.includes(source.transferAccountType as PaymentMethodConfig['transferAccountType'])
        ? (source.transferAccountType as PaymentMethodConfig['transferAccountType'])
        : 'corrente'
      break
    }
    case 'other': {
      config.otherDescription = readText(source.otherDescription, 200)
      config.otherInstructions = readText(source.otherInstructions, 600)
      break
    }
    default:
      break
  }
  return config
}

export async function listPaymentMethods(): Promise<PaymentMethod[]> {
  const user = await requireApprovedUser()
  const result = await db.execute(sql`
    SELECT id, name, type, config, is_active, is_default
    FROM payment_methods
    WHERE user_id = ${user.id}
    ORDER BY created_at ASC
  `)
  return result.rows.map((row) => parsePaymentMethodRow(row as Record<string, unknown>))
}

export async function savePaymentMethod(input: unknown): Promise<PaymentMethod> {
  const user = await requireApprovedUser()
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Revise os dados da forma de pagamento.')
  const data = input as Record<string, unknown>

  const id = typeof data.id === 'string' && data.id ? data.id : null
  const name = readText(data.name, 80)
  if (!name) throw new Error('Informe o nome de identificação.')
  if (!isPaymentType(data.type)) throw new Error('Selecione o tipo de pagamento.')
  const type = data.type
  const isActive = data.isActive !== false
  const isDefault = data.isDefault === true && isActive
  const config = sanitizeConfig(type, data.config)

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    let savedId = id
    if (id) {
      const existing = await client.query<{ type: string }>('SELECT type FROM payment_methods WHERE id = $1 AND user_id = $2', [id, user.id])
      if (!existing.rowCount) throw new Error('Forma de pagamento não encontrada.')
      if (existing.rows[0].type !== type) throw new Error('O tipo de pagamento não pode ser alterado após o cadastro.')
      await client.query(
        `UPDATE payment_methods
         SET name = $1, config = $2::jsonb, is_active = $3, is_default = $4, updated_at = now()
         WHERE id = $5 AND user_id = $6`,
        [name, JSON.stringify(config), isActive, isDefault, id, user.id],
      )
    } else {
      savedId = randomUUID()
      await client.query(
        `INSERT INTO payment_methods (id, user_id, name, type, config, is_active, is_default, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, now(), now())`,
        [savedId, user.id, name, type, JSON.stringify(config), isActive, isDefault],
      )
    }
    if (isDefault && savedId) {
      await client.query(
        'UPDATE payment_methods SET is_default = false, updated_at = now() WHERE user_id = $1 AND type = $2 AND id <> $3 AND is_default',
        [user.id, type, savedId],
      )
    }
    await client.query('COMMIT')
    return { id: savedId as string, name, type, config, isActive, isDefault }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error instanceof Error ? error : new Error('Não foi possível salvar a forma de pagamento.')
  } finally {
    client.release()
  }
}

export async function setPaymentMethodActive(id: unknown, active: unknown) {
  const user = await requireApprovedUser()
  if (typeof id !== 'string' || !id) throw new Error('Forma de pagamento não encontrada.')
  const isActive = active === true
  const result = await db.execute(sql`
    UPDATE payment_methods
    SET is_active = ${isActive},
        is_default = CASE WHEN ${isActive} THEN is_default ELSE false END,
        updated_at = now()
    WHERE id = ${id} AND user_id = ${user.id}
    RETURNING id
  `)
  if (!result.rows.length) throw new Error('Forma de pagamento não encontrada.')
  return { id, isActive }
}

export async function setDefaultPaymentMethod(id: unknown) {
  const user = await requireApprovedUser()
  if (typeof id !== 'string' || !id) throw new Error('Forma de pagamento não encontrada.')
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const target = await client.query<{ type: string; is_active: boolean }>(
      'SELECT type, is_active FROM payment_methods WHERE id = $1 AND user_id = $2',
      [id, user.id],
    )
    if (!target.rowCount) throw new Error('Forma de pagamento não encontrada.')
    if (!target.rows[0].is_active) throw new Error('Ative a forma de pagamento antes de defini-la como padrão.')
    const type = target.rows[0].type
    await client.query(
      'UPDATE payment_methods SET is_default = false, updated_at = now() WHERE user_id = $1 AND type = $2 AND id <> $3 AND is_default',
      [user.id, type, id],
    )
    await client.query('UPDATE payment_methods SET is_default = true, updated_at = now() WHERE id = $1 AND user_id = $2', [id, user.id])
    await client.query('COMMIT')
    return { id, type }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error instanceof Error ? error : new Error('Não foi possível definir a forma padrão.')
  } finally {
    client.release()
  }
}
