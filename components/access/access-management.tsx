"use client"

import { changeAccessStatus } from "@/app/actions/access"
import { AccessStatusDialog, type PendingStatusChange } from "@/components/access/access-status-dialog"
import type { AccessStatus, ManagedUser } from "@/lib/access"
import { cn } from "@/lib/utils"
import { Check, Clock, Lock, LockOpen, type LucideIcon, Search, ShieldAlert, Users, X } from "lucide-react"
import { useRouter } from "next/navigation"
import { useCallback, useMemo, useState, useTransition } from "react"

const STATUS_META: Record<AccessStatus, { label: string; badge: string; value: string }> = {
  pending: { label: "Pendente", badge: "bg-status-pending/15 text-status-pending", value: "text-status-pending" },
  approved: { label: "Aprovado", badge: "bg-status-done/15 text-status-done", value: "text-status-done" },
  rejected: { label: "Recusado", badge: "bg-destructive/15 text-destructive", value: "text-destructive" },
  blocked: { label: "Bloqueado", badge: "bg-destructive/15 text-destructive", value: "text-destructive" },
}

const STATUS_FILTERS: { value: "all" | AccessStatus; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "pending", label: "Pendentes" },
  { value: "approved", label: "Aprovados" },
  { value: "rejected", label: "Recusados" },
  { value: "blocked", label: "Bloqueados" },
]

const TONE_CLASS = {
  success: "border-status-done/40 text-status-done hover:bg-status-done/10",
  danger: "border-destructive/40 text-destructive hover:bg-destructive/10",
} as const

const DATE_FORMAT = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "America/Sao_Paulo",
})

const ROW_GRID = "md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:gap-4"

type RowAction = { nextStatus: AccessStatus; label: string; icon: LucideIcon; tone: keyof typeof TONE_CLASS }

function actionsFor(status: AccessStatus): RowAction[] {
  switch (status) {
    case "pending":
      return [
        { nextStatus: "approved", label: "Aprovar", icon: Check, tone: "success" },
        { nextStatus: "rejected", label: "Recusar", icon: X, tone: "danger" },
      ]
    case "approved":
      return [{ nextStatus: "blocked", label: "Bloquear", icon: Lock, tone: "danger" }]
    case "rejected":
      return [{ nextStatus: "approved", label: "Aprovar", icon: Check, tone: "success" }]
    case "blocked":
      return [{ nextStatus: "approved", label: "Desbloquear", icon: LockOpen, tone: "success" }]
  }
}

function ActionIconButton({
  label,
  icon: Icon,
  tone,
  disabled,
  onClick,
}: {
  label: string
  icon: LucideIcon
  tone: keyof typeof TONE_CLASS
  disabled: boolean
  onClick: () => void
}) {
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
        className={cn(
          "flex size-9 items-center justify-center rounded-lg border transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50",
          TONE_CLASS[tone],
        )}
      >
        <Icon aria-hidden="true" className="size-4" />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 rounded-md bg-foreground px-2 py-1 text-xs whitespace-nowrap text-background opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
      >
        {label}
      </span>
    </span>
  )
}

export function AccessManagement({ users, currentUserId }: { users: ManagedUser[]; currentUserId: string }) {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | AccessStatus>("all")
  const [pendingChange, setPendingChange] = useState<PendingStatusChange | null>(null)
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(null)
  const [isSaving, startSaving] = useTransition()

  const counts = useMemo(
    () => ({
      total: users.length,
      pending: users.filter((user) => user.status === "pending").length,
      approved: users.filter((user) => user.status === "approved").length,
      blocked: users.filter((user) => user.status === "blocked").length,
    }),
    [users],
  )

  const visibleUsers = useMemo(() => {
    const term = query.trim().toLowerCase()
    return users.filter(
      (user) =>
        (statusFilter === "all" || user.status === statusFilter) &&
        (term === "" || user.name.toLowerCase().includes(term) || user.email.toLowerCase().includes(term)),
    )
  }, [users, query, statusFilter])

  const indicators = [
    { label: "Total de usuários", value: counts.total, icon: Users, valueClass: "text-foreground" },
    { label: "Pendentes", value: counts.pending, icon: Clock, valueClass: STATUS_META.pending.value },
    { label: "Aprovados", value: counts.approved, icon: Check, valueClass: STATUS_META.approved.value },
    { label: "Bloqueados", value: counts.blocked, icon: ShieldAlert, valueClass: STATUS_META.blocked.value },
  ]

  const cancelChange = useCallback(() => setPendingChange(null), [])

  function confirmChange() {
    if (!pendingChange) return
    const { user, nextStatus } = pendingChange
    startSaving(async () => {
      const result = await changeAccessStatus(user.id, nextStatus)
      setPendingChange(null)
      setFeedback(result.ok ? { tone: "success", message: result.message } : { tone: "error", message: result.error })
      if (result.ok) router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-6">
      {feedback ? (
        <p
          role={feedback.tone === "error" ? "alert" : "status"}
          className={cn(
            "rounded-xl border px-4 py-3 text-sm",
            feedback.tone === "error"
              ? "border-destructive/40 bg-destructive/10 text-destructive"
              : "border-status-done/40 bg-status-done/10 text-status-done",
          )}
        >
          {feedback.message}
        </p>
      ) : null}

      <section aria-label="Resumo de acessos" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {indicators.map(({ label, value, icon: Icon, valueClass }) => (
          <article key={label} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>{label}</span>
              <Icon aria-hidden="true" className="size-4 shrink-0" />
            </div>
            <p className={cn("text-3xl font-semibold tabular-nums", valueClass)}>{value}</p>
          </article>
        ))}
      </section>

      <section aria-labelledby="access-list-title" className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:p-6">
        <h2 id="access-list-title" className="text-lg font-semibold">
          Usuários cadastrados
        </h2>

        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="flex flex-1 flex-col gap-1.5 text-sm font-medium">
            Buscar por nome ou e-mail
            <span className="relative flex items-center">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Digite para buscar"
                className="h-10 w-full rounded-lg border border-input bg-background pr-3 pl-9 text-sm font-normal outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
              />
            </span>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium sm:w-56">
            Status do acesso
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as "all" | AccessStatus)}
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm font-normal outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
            >
              {STATUS_FILTERS.map((filter) => (
                <option key={filter.value} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {users.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Nenhum usuário cadastrado ainda.</p>
        ) : visibleUsers.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Nenhum usuário encontrado com esses filtros.</p>
        ) : (
          <>
            <div
              aria-hidden="true"
              className={cn("hidden border-b border-border pb-2 text-xs font-medium text-muted-foreground uppercase md:grid", ROW_GRID)}
            >
              <span>Nome / E-mail</span>
              <span>Cadastro</span>
              <span>Status</span>
              <span>Ações</span>
            </div>
            <ul className="flex flex-col divide-y divide-border">
              {visibleUsers.map((user) => {
                const isSelf = user.id === currentUserId
                const actions = isSelf ? [] : actionsFor(user.status)
                const meta = STATUS_META[user.status]
                return (
                  <li key={user.id} className={cn("flex flex-col gap-3 py-4 md:items-center", ROW_GRID, "md:grid")}>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {user.name}
                        {isSelf ? <span className="ml-2 text-xs font-normal text-muted-foreground">(você)</span> : null}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">{user.email}</p>
                    </div>
                    <p className="text-sm tabular-nums">
                      <span className="text-muted-foreground md:hidden">Cadastro: </span>
                      {DATE_FORMAT.format(new Date(user.createdAt))}
                    </p>
                    <p>
                      <span className={cn("inline-flex rounded-md px-2 py-0.5 text-xs font-medium", meta.badge)}>
                        {meta.label}
                      </span>
                    </p>
                    <div className="flex items-center gap-2">
                      {actions.length === 0 ? (
                        <span className="text-xs text-muted-foreground">{isSelf ? "Conta administrativa" : "Sem ações"}</span>
                      ) : (
                        actions.map((action) => (
                          <ActionIconButton
                            key={`${user.id}-${action.nextStatus}`}
                            label={action.label}
                            icon={action.icon}
                            tone={action.tone}
                            disabled={isSaving}
                            onClick={() => setPendingChange({ user, nextStatus: action.nextStatus })}
                          />
                        ))
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </section>

      <AccessStatusDialog change={pendingChange} saving={isSaving} onCancel={cancelChange} onConfirm={confirmChange} />
    </div>
  )
}
