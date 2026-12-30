"use client"

import { useState } from "react"
import { Ban, Loader2 } from "lucide-react"
import { cancelSale, type SaleDetail } from "@/app/actions/sales"
import { DialogShell } from "@/components/stock/dialog-shell"
import { Field, TextArea } from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import { formatCents, toCents } from "@/lib/sales-finance"
import { DialogError } from "@/components/sales/dialog-parts"

export function CancelSaleDialog({
  sale,
  onClose,
  onUpdated,
}: {
  sale: SaleDetail
  onClose: () => void
  onUpdated: (sale: SaleDetail) => void
}) {
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const receivedCents = toCents(sale.receivedAmount)
  const hasReceived = receivedCents > 0

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setError(null)

    if (hasReceived) {
      setError("Estorne integralmente os pagamentos antes de cancelar esta venda.")
      return
    }
    if (!reason.trim()) {
      setError("Informe o motivo do cancelamento.")
      return
    }

    setPending(true)
    try {
      const updated = await cancelSale({ saleId: sale.id, reason })
      onUpdated(updated)
      onClose()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Não foi possível cancelar a venda.")
      setPending(false)
    }
  }

  return (
    <DialogShell
      title="Cancelar venda"
      description={`${sale.code} · ${sale.title}`}
      icon={Ban}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            Voltar
          </Button>
          <Button type="submit" form="sale-cancel-form" variant="destructive" disabled={pending || hasReceived} className="gap-1.5">
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            {pending ? "Cancelando..." : "Confirmar cancelamento"}
          </Button>
        </>
      }
    >
      <form id="sale-cancel-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <DialogError message={error} />

        <div className="rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-3 text-sm leading-relaxed text-destructive text-pretty">
          O cancelamento encerra a venda: ela deixa de contar como saldo pendente, não aceita novos pagamentos e mantém
          todo o histórico visível para consulta.
        </div>

        {sale.agendaTaskId ? (
          <p className="rounded-xl border border-status-today/35 bg-status-today/10 px-3.5 py-2.5 text-xs leading-relaxed text-status-today text-pretty">
            Esta venda está vinculada ao agendamento {sale.agendaCode ?? ""}. O cancelamento também cancela o
            agendamento correspondente.
          </p>
        ) : null}

        {hasReceived ? (
          <p className="rounded-xl border border-border bg-muted/40 px-3.5 py-3 text-sm leading-relaxed text-muted-foreground text-pretty">
            Esta venda possui {formatCents(receivedCents)} em pagamentos líquidos recebidos. Estorne integralmente os
            pagamentos na seção Pagamentos antes de cancelar.
          </p>
        ) : null}

        <Field label="Motivo do cancelamento" htmlFor="cancel-reason">
          <TextArea
            id="cancel-reason"
            value={reason}
            onChange={setReason}
            maxLength={500}
            placeholder="Ex.: cliente desistiu da compra, venda registrada em duplicidade"
          />
        </Field>
      </form>
    </DialogShell>
  )
}
