"use client"

import type { AccessStatus, ManagedUser } from "@/lib/access"
import { cn } from "@/lib/utils"
import { useEffect, useRef } from "react"

export type PendingStatusChange = { user: ManagedUser; nextStatus: AccessStatus }

function describeChange({ user, nextStatus }: PendingStatusChange) {
  if (nextStatus === "approved" && user.status === "blocked") {
    return {
      title: `Desbloquear acesso de ${user.name}?`,
      description: "O usuário poderá entrar e usar a calculadora novamente.",
      confirmLabel: "Desbloquear",
      destructive: false,
    }
  }
  if (nextStatus === "approved") {
    return {
      title: `Aprovar acesso de ${user.name}?`,
      description: "O usuário poderá entrar e usar a calculadora.",
      confirmLabel: "Aprovar",
      destructive: false,
    }
  }
  if (nextStatus === "rejected") {
    return {
      title: `Recusar solicitação de ${user.name}?`,
      description: "O usuário não terá acesso à calculadora. Você poderá aprovar a conta depois.",
      confirmLabel: "Recusar",
      destructive: true,
    }
  }
  return {
    title: `Bloquear acesso de ${user.name}?`,
    description: "O usuário perderá o acesso imediatamente e as sessões ativas serão encerradas.",
    confirmLabel: "Bloquear",
    destructive: true,
  }
}

export function AccessStatusDialog({
  change,
  saving,
  onCancel,
  onConfirm,
}: {
  change: PendingStatusChange | null
  saving: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null)
  const isOpen = change !== null

  useEffect(() => {
    if (!isOpen) return
    cancelButtonRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) onCancel()
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, saving, onCancel])

  if (!change) return null
  const copy = describeChange(change)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 p-4 backdrop-blur-sm">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="access-dialog-title"
        aria-describedby="access-dialog-description"
        className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-xl"
      >
        <h2 id="access-dialog-title" className="text-lg font-semibold text-balance">
          {copy.title}
        </h2>
        <p id="access-dialog-description" className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
          {copy.description}
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-border px-4 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={saving}
            className={cn(
              "inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-semibold transition-colors disabled:opacity-60",
              copy.destructive
                ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                : "bg-primary text-primary-foreground hover:bg-primary/90",
            )}
          >
            {saving ? "Salvando..." : copy.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
