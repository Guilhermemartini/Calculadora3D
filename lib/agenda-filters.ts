import type { AgendaStatus, AgendaTask } from "@/app/actions/agenda"

export type PeriodFilter = "todos" | "hoje" | "semana" | "mes" | "proximos_7" | "personalizado"
export type StatusFilter = AgendaStatus | "todos"
export type AgendaStatusCounts = { total: number } & Record<AgendaStatus, number>

export const PERIOD_OPTIONS: Array<{ value: PeriodFilter; label: string }> = [
  { value: "todos", label: "Todos os períodos" },
  { value: "hoje", label: "Hoje" },
  { value: "semana", label: "Esta semana" },
  { value: "mes", label: "Este mês" },
  { value: "proximos_7", label: "Próximos 7 dias" },
  { value: "personalizado", label: "Período personalizado" },
]

export function toLocalDateKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

function shiftDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function getPeriodBounds(period: PeriodFilter, customStart: string, customEnd: string, now: Date) {
  const today = toLocalDateKey(now)

  if (period === "hoje") return { start: today, end: today }

  if (period === "semana") {
    const weekday = now.getDay()
    const monday = shiftDays(now, weekday === 0 ? -6 : 1 - weekday)
    return { start: toLocalDateKey(monday), end: toLocalDateKey(shiftDays(monday, 6)) }
  }

  if (period === "mes") {
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1)
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    return { start: toLocalDateKey(firstDay), end: toLocalDateKey(lastDay) }
  }

  if (period === "proximos_7") return { start: today, end: toLocalDateKey(shiftDays(now, 6)) }

  if (period === "personalizado") return { start: customStart || null, end: customEnd || null }

  return { start: null, end: null }
}

export function filterTasksByPeriod(tasks: AgendaTask[], period: PeriodFilter, customStart: string, customEnd: string, now = new Date()) {
  const { start, end } = getPeriodBounds(period, customStart, customEnd, now)
  return tasks.filter((task) => {
    const key = task.date.slice(0, 10)
    return (!start || key >= start) && (!end || key <= end)
  })
}

export function filterTasksByStatus(tasks: AgendaTask[], status: StatusFilter) {
  return tasks.filter((task) => status === "todos" || task.status === status)
}

export function countTasksByStatus(tasks: AgendaTask[]): AgendaStatusCounts {
  return tasks.reduce<AgendaStatusCounts>(
    (counts, task) => {
      counts.total += 1
      counts[task.status] += 1
      return counts
    },
    { total: 0, a_fazer: 0, em_producao: 0, concluido: 0 },
  )
}

export function sortTasksByDateTime(tasks: AgendaTask[]) {
  return [...tasks].sort((a, b) => `${a.date.slice(0, 10)} ${a.time}`.localeCompare(`${b.date.slice(0, 10)} ${b.time}`))
}
