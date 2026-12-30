import { AppShell } from "@/components/app-shell"
import { AgendaBoard, type AgendaBudgetDraft } from "@/components/agenda-board"
import { getAgendaTask, listAllAgendaTasks } from "@/app/actions/agenda"
import { getBudget } from "@/app/actions/budgets"
import { listCommemorativeDates } from "@/app/actions/commemorative-dates"
import { requireLegacyPageAccess } from "@/lib/authz"

export const dynamic = "force-dynamic"

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10)
}

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ fromBudget?: string; task?: string }>
}) {
  const [{ fromBudget, task: taskId }, user] = await Promise.all([
    searchParams,
    requireLegacyPageAccess("agenda", "/agenda"),
  ])
  const [tasks, commemorativeDates, budget, focusTask] = await Promise.all([
    listAllAgendaTasks(),
    listCommemorativeDates(),
    fromBudget ? getBudget(fromBudget) : Promise.resolve(null),
    taskId ? getAgendaTask(taskId) : Promise.resolve(null),
  ])

  const budgetDraft: AgendaBudgetDraft | null = budget && !budget.agendaTaskId
    ? {
        budgetId: budget.id,
        name: budget.name,
        customerName: budget.customer.name,
        date: budget.customer.deliveryDate,
        time: budget.customer.deliveryTime,
      }
    : null

  return (
    <AppShell>
      <AgendaBoard
        userId={user.id}
        initialTasks={tasks}
        initialWeek={focusTask ? focusTask.date.slice(0, 10) : dateKey(new Date())}
        initialCommemorativeDates={commemorativeDates}
        budgetDraft={budgetDraft}
        focusTask={focusTask}
      />
    </AppShell>
  )
}
