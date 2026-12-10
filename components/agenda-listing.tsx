"use client"

import type { AgendaStatus, AgendaTask } from "@/app/actions/agenda"
import { Button } from "@/components/ui/button"
import {
  countTasksByStatus,
  filterTasksByPeriod,
  filterTasksByStatus,
  PERIOD_OPTIONS,
  sortTasksByDateTime,
  type AgendaStatusCounts,
  type PeriodFilter,
  type StatusFilter,
} from "@/lib/agenda-filters"
import { formatCreatedAt, getDeliveryTone, type DeliveryTone } from "@/lib/agenda-delivery"
import { Clock3, LayoutGrid, List, Pencil, Trash2, X } from "lucide-react"
import { useMemo, useState } from "react"

const STATUS_OPTIONS: Array<{ value: AgendaStatus; label: string; accentBorder: string; accentText: string; dot: string }> = [
  { value: "a_fazer", label: "A fazer", accentBorder: "border-l-muted-foreground", accentText: "text-muted-foreground", dot: "bg-muted-foreground" },
  { value: "em_producao", label: "Em produção", accentBorder: "border-l-primary", accentText: "text-primary", dot: "bg-primary" },
  { value: "concluido", label: "Concluído", accentBorder: "border-l-status-done", accentText: "text-status-done", dot: "bg-status-done" },
]

const TOTAL_STATUS_OPTION = { label: "Total de tarefas", accentBorder: "border-l-status-total", accentText: "text-status-total" }

type Layout = "lista" | "kanban"

type AgendaListingProps = {
  tasks: AgendaTask[]
  now: Date | null
  onStatusChange: (id: string, status: AgendaStatus) => void
  onEdit: (task: AgendaTask) => void
  onDelete: (id: string) => void
}

function formatTaskDay(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("pt-BR", options).format(new Date(`${date.slice(0, 10)}T12:00:00`))
}

export function AgendaListing({ tasks, now, onStatusChange, onEdit, onDelete }: AgendaListingProps) {
  const [period, setPeriod] = useState<PeriodFilter>("todos")
  const [customStart, setCustomStart] = useState("")
  const [customEnd, setCustomEnd] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("todos")
  const [layout, setLayout] = useState<Layout>("lista")
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<AgendaStatus | null>(null)

  const periodTasks = useMemo(() => filterTasksByPeriod(tasks, period, customStart, customEnd), [tasks, period, customStart, customEnd])
  const counts: AgendaStatusCounts = useMemo(() => countTasksByStatus(periodTasks), [periodTasks])
  const visibleTasks = useMemo(() => sortTasksByDateTime(filterTasksByStatus(periodTasks, statusFilter)), [periodTasks, statusFilter])
  const visibleColumns = statusFilter === "todos" ? STATUS_OPTIONS : STATUS_OPTIONS.filter((option) => option.value === statusFilter)
  const hasActiveFilters = period !== "todos" || statusFilter !== "todos"

  function clearFilters() {
    setPeriod("todos")
    setCustomStart("")
    setCustomEnd("")
    setStatusFilter("todos")
  }

  function handleDrop(event: React.DragEvent<HTMLElement>, target: AgendaStatus) {
    event.preventDefault()
    const id = event.dataTransfer.getData("text/plain")
    const task = tasks.find((item) => item.id === id)
    setDraggingId(null)
    setDropTarget(null)
    if (task && task.status !== target) onStatusChange(id, target)
  }

  return <div className="space-y-4">
    <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-3">
      <label className="flex w-full flex-col gap-1.5 sm:w-64">
        <span className="text-xs font-medium text-muted-foreground">Período</span>
        <select value={period} onChange={(event) => setPeriod(event.target.value as PeriodFilter)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/40">
          {PERIOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      {period === "personalizado" ? <>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Data inicial</span>
          <input type="date" value={customStart} max={customEnd || undefined} onChange={(event) => setCustomStart(event.target.value)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/40" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Data final</span>
          <input type="date" value={customEnd} min={customStart || undefined} onChange={(event) => setCustomEnd(event.target.value)} className="h-10 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/40" />
        </label>
      </> : null}
      {hasActiveFilters ? <Button type="button" variant="ghost" onClick={clearFilters}><X /> Limpar filtros</Button> : null}
    </div>

    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="group" aria-label="Filtrar por status">
      <StatusCard label={TOTAL_STATUS_OPTION.label} count={counts.total} active={statusFilter === "todos"} accentBorder={TOTAL_STATUS_OPTION.accentBorder} accentText={TOTAL_STATUS_OPTION.accentText} onClick={() => setStatusFilter("todos")} />
      {STATUS_OPTIONS.map((option) => <StatusCard key={option.value} label={option.label} count={counts[option.value]} active={statusFilter === option.value} accentBorder={option.accentBorder} accentText={option.accentText} onClick={() => setStatusFilter(option.value)} />)}
    </div>

    <div className="flex justify-end">
      <div className="inline-flex rounded-xl border border-border bg-card p-1" role="group" aria-label="Modo de visualização">
        <ViewToggle active={layout === "lista"} onClick={() => setLayout("lista")} icon={<List className="size-4" />} label="Lista" />
        <ViewToggle active={layout === "kanban"} onClick={() => setLayout("kanban")} icon={<LayoutGrid className="size-4" />} label="Kanban" />
      </div>
    </div>

    {layout === "lista" ? <section className="rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <div><h2 className="font-semibold">Serviços agendados</h2><p className="text-sm text-muted-foreground">Ordenados dos mais próximos aos mais longos.</p></div>
        <span className="text-sm text-muted-foreground">{visibleTasks.length} {visibleTasks.length === 1 ? "serviço" : "serviços"}</span>
      </div>
      {visibleTasks.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">Nenhum serviço agendado.</div> : <ul className="divide-y divide-border">
        {visibleTasks.map((task) => <li key={task.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Clock3 className="size-5" /></div>
            <div className="min-w-0 space-y-1">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <p className="truncate font-medium">{task.name}</p>
                <DeliveryBadge tone={getDeliveryTone(task, now)} />
              </div>
              <p className="text-sm"><span className="text-muted-foreground">Entrega </span><span className={`font-semibold ${getDeliveryTone(task, now).text}`}>{formatTaskDay(task.date, { dateStyle: "full" })} às {task.time}</span></p>
              <p className="text-xs text-muted-foreground">Criado em: {formatCreatedAt(task.createdAt)}</p>
              {task.notes ? <p className="truncate text-xs text-muted-foreground">{task.notes}</p> : null}
            </div>
          </div>
          <select aria-label={`Status de ${task.name}`} value={task.status} onChange={(event) => onStatusChange(task.id, event.target.value as AgendaStatus)} className="h-8 rounded-lg border border-border bg-background px-2 text-xs outline-none focus:ring-2 focus:ring-ring/40">
            {STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <Button type="button" variant="ghost" size="icon" onClick={() => onEdit(task)} aria-label="Editar tarefa"><Pencil className="size-4" /></Button>
          <Button type="button" variant="ghost" size="icon" onClick={() => onDelete(task.id)} aria-label="Excluir tarefa"><Trash2 className="size-4" /></Button>
        </li>)}
      </ul>}
    </section> : <div className={`grid gap-4 ${visibleColumns.length > 1 ? "md:grid-cols-3" : ""}`}>
      {visibleColumns.map((column) => {
        const columnTasks = visibleTasks.filter((task) => task.status === column.value)
        const isDropTarget = dropTarget === column.value
        return <section
          key={column.value}
          aria-label={`Coluna ${column.label}`}
          onDragOver={(event) => {
            event.preventDefault()
            event.dataTransfer.dropEffect = "move"
            setDropTarget(column.value)
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTarget(null)
          }}
          onDrop={(event) => handleDrop(event, column.value)}
          className={`flex min-h-64 min-w-0 flex-col gap-3 rounded-2xl border bg-card p-3 transition-colors ${isDropTarget ? "border-primary bg-primary/5" : "border-border"}`}
        >
          <header className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <span className={`size-2 rounded-full ${column.dot}`} aria-hidden="true" />
              <h3 className="text-sm font-semibold">{column.label}</h3>
            </div>
            <span className="text-sm text-muted-foreground">{columnTasks.length}</span>
          </header>
          {columnTasks.length === 0 ? <p className="px-1 py-6 text-center text-xs text-muted-foreground">Nenhuma tarefa</p> : <ul className="flex flex-col gap-3">
            {columnTasks.map((task) => <li
              key={task.id}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.setData("text/plain", task.id)
                event.dataTransfer.effectAllowed = "move"
                setDraggingId(task.id)
              }}
              onDragEnd={() => {
                setDraggingId(null)
                setDropTarget(null)
              }}
              className={`cursor-grab rounded-xl border border-border bg-background p-3 active:cursor-grabbing ${draggingId === task.id ? "opacity-50" : ""}`}
            >
              <p className="truncate text-sm font-medium">{task.name}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <span className="text-xs text-muted-foreground">Entrega</span>
                <span className={`flex items-center gap-1 font-semibold ${getDeliveryTone(task, now).text}`}><Clock3 className="size-3.5" aria-hidden="true" />{formatTaskDay(task.date, { day: "2-digit", month: "short" })} · {task.time}</span>
                <DeliveryBadge tone={getDeliveryTone(task, now)} />
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Criado em: {formatCreatedAt(task.createdAt)}</p>
              {task.notes ? <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{task.notes}</p> : null}
              <div className="mt-3 flex items-center gap-2">
                <select aria-label={`Status de ${task.name}`} value={task.status} onChange={(event) => onStatusChange(task.id, event.target.value as AgendaStatus)} className="h-7 min-w-0 flex-1 rounded-md border border-border bg-card px-1.5 text-xs outline-none focus:ring-2 focus:ring-ring/40">
                  {STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
                <button type="button" onClick={() => onEdit(task)} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Editar tarefa"><Pencil className="size-3.5" /></button>
                <button type="button" onClick={() => onDelete(task.id)} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive" aria-label="Excluir tarefa"><Trash2 className="size-3.5" /></button>
              </div>
            </li>)}
          </ul>}
        </section>
      })}
    </div>}
  </div>
}

function DeliveryBadge({ tone }: { tone: DeliveryTone }) {
  if (!tone.label) return null
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tone.text} ${tone.surface}`}>{tone.label}</span>
}

function StatusCard({ label, count, active, accentBorder, accentText, onClick }: { label: string; count: number; active: boolean; accentBorder: string; accentText: string; onClick: () => void }) {
  return <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`rounded-xl border border-border border-l-4 bg-card p-4 text-left transition-colors hover:bg-muted/50 ${accentBorder} ${active ? "bg-muted/60 ring-1 ring-ring/60" : ""}`}
  >
    <p className="text-sm text-muted-foreground">{label}</p>
    <p className={`mt-2 text-2xl font-semibold ${accentText}`}>{count}</p>
  </button>
}

function ViewToggle({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${active ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"}`}
  >
    {icon}
    {label}
  </button>
}
