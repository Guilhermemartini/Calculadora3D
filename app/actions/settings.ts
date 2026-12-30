'use server'

import { db } from '@/lib/db'
import { requireLegacyDataAccess } from '@/lib/authz'
import { sql } from 'drizzle-orm'

export type CalculatorSettings = {
  hourlyRate: number
  profitMargin: number
  sandingCost: number
  paintingCost: number
  urgencyNormal: number
  urgencyUrgent: number
  urgencyVeryUrgent: number
  includedItemsMargin: number
  printFailureEnabled: boolean
  printFailurePercent: number
  roundFinalValue: boolean
}

const DEFAULT_SETTINGS: CalculatorSettings = {
  hourlyRate: 4,
  profitMargin: 40,
  sandingCost: 10,
  paintingCost: 20,
  urgencyNormal: 0,
  urgencyUrgent: 20,
  urgencyVeryUrgent: 50,
  includedItemsMargin: 0,
  printFailureEnabled: false,
  printFailurePercent: 0,
  roundFinalValue: false,
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export async function getCalculatorSettings() {
  const user = await requireLegacyDataAccess('calculator')
  try {
    const rows = await db.execute(sql`SELECT * FROM calculator_settings WHERE id = 'default' AND user_id = ${user.id} LIMIT 1`)
    const row = rows.rows[0] as Record<string, unknown> | undefined
    if (!row) return { exists: false, settings: DEFAULT_SETTINGS }
    return {
      exists: true,
      settings: {
        hourlyRate: Number(row.hourly_rate),
        profitMargin: Number(row.profit_margin),
        sandingCost: Number(row.sanding_cost),
        paintingCost: Number(row.painting_cost),
        urgencyNormal: Number(row.urgency_normal),
        urgencyUrgent: Number(row.urgency_urgent),
        urgencyVeryUrgent: Number(row.urgency_very_urgent),
        // Registros anteriores à etapa 03 assumem 0% de margem nos itens e reserva desabilitada.
        includedItemsMargin: Number(row.included_items_margin ?? 0),
        printFailureEnabled: row.print_failure_enabled === true,
        printFailurePercent: Number(row.print_failure_percent ?? 0),
        roundFinalValue: row.round_final_value === true,
      },
    }
  } catch {
    throw new Error('Não foi possível carregar os parâmetros.')
  }
}

function validateSettings(value: unknown): CalculatorSettings {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Revise os parâmetros informados.')
  const input = value as Record<string, unknown>
  const numericFields = [
    'hourlyRate', 'profitMargin', 'sandingCost', 'paintingCost',
    'urgencyNormal', 'urgencyUrgent', 'urgencyVeryUrgent',
    'includedItemsMargin', 'printFailurePercent',
  ] as const
  for (const field of numericFields) {
    if (typeof input[field] !== 'number' || !Number.isFinite(input[field]) || input[field] < 0) {
      throw new Error('Revise os parâmetros informados.')
    }
  }
  if (typeof input.roundFinalValue !== 'boolean' || typeof input.printFailureEnabled !== 'boolean') {
    throw new Error('Revise os parâmetros informados.')
  }
  const printFailurePercent = input.printFailurePercent as number
  if (printFailurePercent > 100) throw new Error('O percentual de falha de impressão deve ficar entre 0% e 100%.')
  if (Math.abs(printFailurePercent * 100 - Math.round(printFailurePercent * 100)) > 1e-6) {
    throw new Error('O percentual de falha de impressão aceita até duas casas decimais.')
  }
  return {
    hourlyRate: input.hourlyRate as number,
    profitMargin: input.profitMargin as number,
    sandingCost: input.sandingCost as number,
    paintingCost: input.paintingCost as number,
    urgencyNormal: input.urgencyNormal as number,
    urgencyUrgent: input.urgencyUrgent as number,
    urgencyVeryUrgent: input.urgencyVeryUrgent as number,
    includedItemsMargin: input.includedItemsMargin as number,
    printFailureEnabled: input.printFailureEnabled,
    printFailurePercent: round2(printFailurePercent),
    roundFinalValue: input.roundFinalValue,
  }
}

export async function saveCalculatorSettings(value: unknown) {
  const user = await requireLegacyDataAccess('calculator')
  const settings = validateSettings(value)
  try {
    await db.execute(sql`
    INSERT INTO calculator_settings (
      id, user_id, hourly_rate, profit_margin, sanding_cost, painting_cost,
      urgency_normal, urgency_urgent, urgency_very_urgent,
      included_items_margin, print_failure_enabled, print_failure_percent,
      round_final_value, updated_at
    ) VALUES (
      'default', ${user.id}, ${settings.hourlyRate}, ${settings.profitMargin}, ${settings.sandingCost}, ${settings.paintingCost},
      ${settings.urgencyNormal}, ${settings.urgencyUrgent}, ${settings.urgencyVeryUrgent},
      ${settings.includedItemsMargin}, ${settings.printFailureEnabled}, ${settings.printFailurePercent},
      ${settings.roundFinalValue}, now()
    )
    ON CONFLICT (id, user_id) DO UPDATE SET
      hourly_rate = EXCLUDED.hourly_rate, profit_margin = EXCLUDED.profit_margin,
      sanding_cost = EXCLUDED.sanding_cost, painting_cost = EXCLUDED.painting_cost,
      urgency_normal = EXCLUDED.urgency_normal, urgency_urgent = EXCLUDED.urgency_urgent,
      urgency_very_urgent = EXCLUDED.urgency_very_urgent,
      included_items_margin = EXCLUDED.included_items_margin,
      print_failure_enabled = EXCLUDED.print_failure_enabled,
      print_failure_percent = EXCLUDED.print_failure_percent,
      round_final_value = EXCLUDED.round_final_value,
      updated_at = now()
    `)
    return { saved: true }
  } catch {
    throw new Error('Não foi possível salvar os parâmetros. Tente novamente.')
  }
}
