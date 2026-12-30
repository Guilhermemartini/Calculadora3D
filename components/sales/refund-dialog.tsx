"use client"

import { useState } from "react"
import { Loader2, Undo2 } from "lucide-react"
import { refundSalePayment, type SaleDetail, type SalePaymentView } from "@/app/actions/sales"
import { DialogShell } from "@/components/stock/dialog-shell"
import { Field, NumberInput, TextArea } from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import { formatCents, refundAmountError, toCents } from "@/lib/sales-finance"
import { PAYMENT_TYPE_LABELS } from "@/lib/payment-methods"
import { DialogError } from "@/components/sales/dialog-parts"

export function RefundDialog({
  sale,
  payment,
  onClose,
  onUpdated,
}: {
  sale: SaleDetail
  payment: SalePaymentView
  onClose: () => void
  onUpdated: (sale: SaleDetail) => void
}) {
  const [amount, setAmount] = useState(payment.refundableAmount)
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const availableCents = toCents(payment.refundableAmount)
  const isFullRefund = toCents(amount) >= availableCents

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setError(null)

    const amountError = refundAmountError(toCents(amount), availableCents)
    if (amountError) {
      setError(amountError)
      return
    }
    if (!reason.trim()) {
      setError("Informe o motivo do estorno.")
      return
    }

    setPending(true)
    try {
      const updated = await refundSalePayment({
        paymentId: payment.id,
        amount,
        reason,
      })
      onUpdated(updated)
      onClose()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Não foi possível registrar o estorno.")
      setPending(false)
    }
  }

  return (
    <DialogShell
      title="Estornar pagamento"
      description={`${sale.code} · ${payment.methodName} (${PAYMENT_TYPE_LABELS[payment.methodType]})`}
      icon={Undo2}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" form="sale-refund-form" variant="destructive" disabled={pending} className="gap-1.5">
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            {pending ? "Estornando..." : isFullRefund ? "Confirmar estorno total" : "Confirmar estorno parcial"}
          </Button>
        </>
      }
    >
      <form id="sale-refund-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <DialogError message={error} />

        <dl className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-muted/40 p-4 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Valor do pagamento</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{formatCents(toCents(payment.amount))}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Disponível para estorno</dt>
            <dd className="mt-0.5 font-semibold text-primary tabular-nums">{formatCents(availableCents)}</dd>
          </div>
        </dl>

        <Field
          label="Valor do estorno"
          htmlFor="refund-amount"
          hint={`Máximo disponível: ${formatCents(availableCents)}. Estornos parciais podem ser feitos mais de uma vez até esse limite.`}
        >
          <NumberInput
            id="refund-amount"
            value={amount}
            onChange={setAmount}
            prefix="R$"
            min={0}
            max={payment.refundableAmount}
            step={0.01}
            allowEmpty
          />
        </Field>

        <Field label="Motivo do estorno" htmlFor="refund-reason">
          <TextArea
            id="refund-reason"
            value={reason}
            onChange={setReason}
            maxLength={300}
            placeholder="Ex.: pedido cancelado pelo cliente, cobrança em duplicidade"
          />
        </Field>

        <p className="rounded-xl border border-status-today/35 bg-status-today/10 px-3.5 py-2.5 text-xs leading-relaxed text-status-today text-pretty">
          O estorno devolve o valor ao cliente, reduz o total recebido e reabre o saldo da venda. O histórico do
          pagamento permanece registrado com o status atualizado.
        </p>
      </form>
    </DialogShell>
  )
}
