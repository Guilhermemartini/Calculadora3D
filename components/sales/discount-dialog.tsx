"use client"

import { useMemo, useState } from "react"
import { BadgePercent, Loader2 } from "lucide-react"
import { updateSaleValue, type SaleDetail } from "@/app/actions/sales"
import { DialogShell } from "@/components/stock/dialog-shell"
import { Field, NumberInput } from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import {
  centsToNumber,
  computeDirectValue,
  computeDiscount,
  formatCents,
  toCents,
} from "@/lib/sales-finance"
import { DialogError, DialogNotice } from "@/components/sales/dialog-parts"
import { cn } from "@/lib/utils"

type Mode = "discount" | "value"

export function DiscountDialog({
  sale,
  onClose,
  onUpdated,
}: {
  sale: SaleDetail
  onClose: () => void
  onUpdated: (sale: SaleDetail) => void
}) {
  const [mode, setMode] = useState<Mode>("discount")
  const [amount, setAmount] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const finalCents = toCents(sale.finalAmount)
  const receivedCents = toCents(sale.receivedAmount)
  const requestedCents = toCents(amount)

  const preview = useMemo(() => {
    if (mode === "discount") {
      const computation = computeDiscount(finalCents, receivedCents, requestedCents)
      return { ...computation, requestedFinalCents: null as number | null }
    }
    const computation = computeDirectValue(finalCents, receivedCents, requestedCents)
    return { ...computation, requestedFinalCents: requestedCents }
  }, [mode, finalCents, receivedCents, requestedCents])

  const limitCents = Math.max(0, finalCents - receivedCents)
  const receivedBlocks = finalCents <= receivedCents

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || notice) return
    setError(null)

    if (receivedBlocks) {
      setError("O valor final já está totalmente recebido e não pode ser reduzido.")
      return
    }
    if (mode === "discount" && requestedCents <= 0) {
      setError("Informe um valor de desconto maior que zero.")
      return
    }
    if (mode === "value") {
      if (requestedCents >= finalCents) {
        setError("O novo valor deve ser menor que o valor final atual.")
        return
      }
      if (requestedCents < receivedCents) {
        setError(`O novo valor não pode ficar abaixo do valor líquido já recebido (${formatCents(receivedCents)}).`)
        return
      }
    }

    setPending(true)
    try {
      const result = await updateSaleValue(
        mode === "discount"
          ? { saleId: sale.id, discountAmount: amount }
          : { saleId: sale.id, newFinalAmount: amount },
      )
      onUpdated(result.sale)
      if (result.adjusted) {
        setNotice(
          mode === "discount"
            ? `O desconto máximo permitido era ${formatCents(result.limitCents)}. O valor foi ajustado automaticamente e ${formatCents(result.appliedCents)} de desconto foram aplicados.`
            : `O novo valor foi ajustado para ${formatCents(toCents(result.sale.finalAmount))}, respeitando o valor líquido já recebido.`,
        )
        setPending(false)
        return
      }
      onClose()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Não foi possível editar o valor da venda.")
      setPending(false)
    }
  }

  function switchMode(next: Mode) {
    setMode(next)
    setError(null)
    setNotice(null)
    setAmount(next === "value" ? centsToNumber(finalCents) : 0)
  }

  return (
    <DialogShell
      title="Editar valor da venda"
      description={`${sale.code} · Valor final atual: ${formatCents(finalCents)}`}
      icon={BadgePercent}
      onClose={onClose}
      footer={
        notice ? (
          <Button type="button" onClick={onClose}>
            Fechar
          </Button>
        ) : (
          <>
            <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
              Cancelar
            </Button>
            <Button type="submit" form="sale-discount-form" disabled={pending || receivedBlocks} className="gap-1.5">
              {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              {pending ? "Aplicando..." : "Aplicar alteração"}
            </Button>
          </>
        )
      }
    >
      <form id="sale-discount-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <DialogError message={error} />
        <DialogNotice message={notice} />

        {!notice ? (
          <>
            <div role="group" aria-label="Tipo de alteração" className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={mode === "discount"}
                onClick={() => switchMode("discount")}
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-left text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
                  mode === "discount"
                    ? "border-primary/50 bg-primary/10 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-muted/50",
                )}
              >
                <span className="block font-medium">Conceder desconto</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">Informe o valor do desconto em R$</span>
              </button>
              <button
                type="button"
                aria-pressed={mode === "value"}
                onClick={() => switchMode("value")}
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-left text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
                  mode === "value"
                    ? "border-primary/50 bg-primary/10 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-muted/50",
                )}
              >
                <span className="block font-medium">Alterar valor final</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">Defina diretamente o novo total em R$</span>
              </button>
            </div>

            <Field
              label={mode === "discount" ? "Valor do desconto" : "Novo valor final"}
              htmlFor="discount-amount"
              hint={
                mode === "discount"
                  ? `Desconto máximo permitido: ${formatCents(limitCents)} (saldo pendente).`
                  : `Novo valor entre ${formatCents(Math.min(finalCents, receivedCents))} e ${formatCents(finalCents)}.`
              }
            >
              <NumberInput
                id="discount-amount"
                value={amount}
                onChange={setAmount}
                prefix="R$"
                min={0}
                max={mode === "discount" ? centsToNumber(limitCents) : centsToNumber(finalCents)}
                step={0.01}
                allowEmpty
                disabled={receivedBlocks}
              />
            </Field>

            {receivedBlocks ? (
              <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                O valor final já foi totalmente recebido. Para reduzir o valor, estorne parte do pagamento antes de
                conceder desconto.
              </p>
            ) : (
              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <dl className="flex flex-col gap-2 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Valor final atual</dt>
                    <dd className="tabular-nums">{formatCents(finalCents)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Desconto que será aplicado</dt>
                    <dd className="font-medium text-primary tabular-nums">{formatCents(preview.appliedCents)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 border-t border-border pt-2">
                    <dt className="font-medium">Novo valor final</dt>
                    <dd className="text-base font-semibold tabular-nums">{formatCents(preview.newFinalCents)}</dd>
                  </div>
                </dl>

                {preview.adjusted ? (
                  <p className="mt-3 rounded-lg border border-status-today/35 bg-status-today/10 px-3 py-2 text-xs leading-relaxed text-status-today text-pretty">
                    {mode === "discount"
                      ? `O desconto informado ultrapassa o máximo permitido (${formatCents(limitCents)}). Ao confirmar, o valor será ajustado automaticamente para ${formatCents(preview.appliedCents)}.`
                      : `O novo valor deve ficar entre ${formatCents(Math.min(finalCents, receivedCents))} e ${formatCents(finalCents)}. Ao confirmar, o valor será ajustado para ${formatCents(preview.newFinalCents)}.`}
                  </p>
                ) : null}
              </div>
            )}
          </>
        ) : null}
      </form>
    </DialogShell>
  )
}
