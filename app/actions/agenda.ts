'use server'

import { db } from '@/lib/db'
import { requireLegacyDataAccess } from '@/lib/authz'
import { sql } from 'drizzle-orm'

export type AgendaStatus = 'a_fazer' | 'em_producao' | 'concluido'

export type AgendaTask = {
  id: string
  date: string
  name: string
  customerName: string | null
  imageData: string | null
  time: string
  status: AgendaStatus
  notes: string | null
  budgetId: string | null
  createdAt: string | null
  updatedAt: string
}

export type CreateAgendaTaskFromBudgetInput = {
  id: string
  budgetId: string
  date: string
  name: string
  customerName?: string | null
  imageData?: string | null
  time: string
  status: AgendaStatus
  notes?: string | null
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

function map(row: Record<string, unknown>): AgendaTask {
  return {
    id: String(row.id),
    date: String(row.task_date),
    name: String(row.name),
    customerName: row.customer_name ? String(row.customer_name) : null,
    imageData: row.image_data ? String(row.image_data) : null,
    time: String(row.task_time),
    status: String(row.status) as AgendaStatus,
    notes: row.notes ? String(row.notes) : null,
    budgetId: row.budget_id ? String(row.budget_id) : null,
    createdAt: row.created_at ? new Date(row.created_at as string | Date).toISOString() : null,
    updatedAt: String(row.updated_at),
  }
}

export async function listAgendaTasks(startDate: string, endDate: string) {
  const user = await requireLegacyDataAccess('agenda')
  const result = await db.execute(sql`
    SELECT * FROM agenda_tasks
    WHERE user_id = ${user.id} AND task_date BETWEEN ${startDate}::date AND ${endDate}::date
    ORDER BY task_date ASC, task_time ASC, created_at ASC
  `)
  return result.rows.map((row) => map(row as Record<string, unknown>))
}

export async function listAllAgendaTasks() {
  const user = await requireLegacyDataAccess('agenda')
  const result = await db.execute(sql`
    SELECT * FROM agenda_tasks WHERE user_id = ${user.id}
    ORDER BY task_date ASC, task_time ASC, created_at ASC
  `)
  return result.rows.map((row) => map(row as Record<string, unknown>))
}

export async function getAgendaTask(id: string) {
  const user = await requireLegacyDataAccess('agenda')
  const result = await db.execute(sql`SELECT * FROM agenda_tasks WHERE id = ${id} AND user_id = ${user.id} LIMIT 1`)
  return result.rows[0] ? map(result.rows[0] as Record<string, unknown>) : null
}

export async function saveAgendaTask(input: {
  id: string
  date: string
  name: string
  customerName?: string | null
  imageData?: string | null
  time: string
  status: AgendaStatus
  notes?: string | null
}) {
  const user = await requireLegacyDataAccess('agenda')
  await db.execute(sql`
    INSERT INTO agenda_tasks (id, user_id, task_date, name, customer_name, image_data, task_time, status, notes)
    VALUES (${input.id}, ${user.id}, ${input.date}::date, ${input.name}, ${input.customerName ?? null}, ${input.imageData ?? null}, ${input.time}, ${input.status}, ${input.notes ?? null})
    ON CONFLICT (id) DO UPDATE SET
      task_date = EXCLUDED.task_date,
      name = EXCLUDED.name,
      customer_name = EXCLUDED.customer_name,
      image_data = EXCLUDED.image_data,
      task_time = EXCLUDED.task_time,
      status = EXCLUDED.status,
      notes = EXCLUDED.notes,
      updated_at = now()
    WHERE agenda_tasks.user_id = EXCLUDED.user_id
  `)
}

// O índice único parcial em budget_id impede duas tarefas para o mesmo orçamento, mesmo em cliques simultâneos.
export async function createAgendaTaskFromBudget(input: CreateAgendaTaskFromBudgetInput) {
  const user = await requireLegacyDataAccess('agenda')
  if (!DATE_PATTERN.test(input.date) || !TIME_PATTERN.test(input.time)) {
    throw new Error('Informe a data e o horário de entrega.')
  }
  const budget = await db.execute(sql`SELECT id FROM budgets WHERE id = ${input.budgetId} AND user_id = ${user.id} LIMIT 1`)
  if (!budget.rows[0]) throw new Error('Orçamento não encontrado.')

  const inserted = await db.execute(sql`
    INSERT INTO agenda_tasks (id, user_id, task_date, name, customer_name, image_data, task_time, status, notes, budget_id)
    VALUES (${input.id}, ${user.id}, ${input.date}::date, ${input.name}, ${input.customerName ?? null}, ${input.imageData ?? null}, ${input.time}, ${input.status}, ${input.notes ?? null}, ${input.budgetId})
    ON CONFLICT (budget_id) WHERE budget_id IS NOT NULL DO NOTHING
    RETURNING id
  `)
  if (!inserted.rows[0]) throw new Error('Este orçamento já possui uma tarefa vinculada.')
}

export async function updateAgendaTaskStatus(id: string, status: AgendaStatus) {
  const user = await requireLegacyDataAccess('agenda')
  await db.execute(sql`UPDATE agenda_tasks SET status = ${status}, updated_at = now() WHERE id = ${id} AND user_id = ${user.id}`)
}

export async function moveAgendaTask(id: string, date: string) {
  const user = await requireLegacyDataAccess('agenda')
  await db.execute(sql`UPDATE agenda_tasks SET task_date = ${date}::date, updated_at = now() WHERE id = ${id} AND user_id = ${user.id}`)
}

export async function deleteAgendaTask(id: string) {
  const user = await requireLegacyDataAccess('agenda')
  await db.execute(sql`DELETE FROM agenda_tasks WHERE id = ${id} AND user_id = ${user.id}`)
}
