"use client"

import { useState } from "react"
import { CalendarClock, Loader2 } from "lucide-react"
import { updateSaleDueDate, type SaleDetail } from "@/app/actions/sales"
import { DialogShell } from "@/components/stock/dialog-shell"
import { Field, TextInput } from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import { DialogError } from "@/components/sales/dialog-parts"

export function DueDateDialog({
  sale,
  onClose,
  onUpdated,
}: {
  sale: SaleDetail
  onClose: () => void
  onUpdated: (sale: SaleDetail) => void
}) {
  const [dueDate, setDueDate] = useState(sale.dueDate ?? "")
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const fromSchedule = sale.source === "schedule"

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setError(null)

    setPending(true)
    try {
      const updated = await updateSaleDueDate({ saleId: sale.id, dueDate: dueDate || null })
      onUpdated(updated)
      onClose()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Não foi possível alterar o vencimento.")
      setPending(false)
    }
  }

  return (
    <DialogShell
      title="Alterar vencimento"
      description={`${sale.code} · ${sale.title}`}
      icon={CalendarClock}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" form="sale-due-date-form" disabled={pending} className="gap-1.5">
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            {pending ? "Salvando..." : "Salvar vencimento"}
          </Button>
        </>
      }
    >
      <form id="sale-due-date-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <DialogError message={error} />

        <Field
          label="Data de vencimento"
          htmlFor="sale-due-date-edit"
          hint="Deixe em branco para remover o vencimento. O status Vencido é aplicado automaticamente quando a data passa com saldo pendente."
        >
          <TextInput id="sale-due-date-edit" type="date" value={dueDate} onChange={setDueDate} />
        </Field>

        {fromSchedule ? (
          <p className="rounded-xl border border-border bg-muted/40 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground text-pretty">
            Vendas originadas de agendamento seguem o prazo padrão definido em Configurações → Pagamentos. A alteração
            individual só está disponível quando essa opção está ativa nas configurações.
          </p>
        ) : (
          <p className="rounded-xl border border-border bg-muted/40 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground text-pretty">
            Vendas avulsas permitem informar o vencimento manualmente, independente do prazo padrão.
          </p>
        )}

        {sale.dueDate ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => setDueDate("")}
            disabled={pending || dueDate === ""}
            className="self-start"
          >
            Remover vencimento
          </Button>
        ) : null}
      </form>
    </DialogShell>
  )
}
