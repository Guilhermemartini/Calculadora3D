"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import {
  AlertTriangle,
  BadgePercent,
  Ban,
  Banknote,
  CalendarClock,
  History,
  Link2,
  Package,
  StickyNote,
  Undo2,
  User,
} from "lucide-react"
import { getSaleDetail, type SaleDetail, type SalePaymentView } from "@/app/actions/sales"
import { Button } from "@/components/ui/button"
import { PaymentDialog } from "@/components/sales/payment-dialog"
import { DiscountDialog } from "@/components/sales/discount-dialog"
import { RefundDialog } from "@/components/sales/refund-dialog"
import { CancelSaleDialog } from "@/components/sales/cancel-dialog"
import { DueDateDialog } from "@/components/sales/due-date-dialog"
import { PixDialog } from "@/components/sales/pix-dialog"
import { SaleDeliveryStatusBadge, SalePaymentStatusBadge, SaleStatusBadge } from "@/components/sales/sale-badges"
import { formatDateTimeBR } from "@/components/sales/dialog-parts"
import type { PaymentMethod } from "@/lib/payment-methods"
import { PAYMENT_TYPE_LABELS } from "@/lib/payment-methods"
import {
  formatDateBR,
  formatCents,
  SALE_SOURCE_LABELS,
  toCents,
  type SaleDisplayStatus,
} from "@/lib/sales-finance"
import { cn } from "@/lib/utils"

type DialogState =
  | { kind: "payment" }
  | { kind: "discount" }
  | { kind: "refund"; paymentId: string }
  | { kind: "cancel" }
  | { kind: "due" }
  | { kind: "pix" }
  | null

function FinancialStat({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone?: "primary" | "done" | "muted" | "strike"
}) {
  return (
    <div className="rounded-xl border border-border bg-background/60 px-3.5 py-3">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "mt-1 text-base font-semibold tracking-tight tabular-nums",
          tone === "primary" && "text-primary",
          tone === "done" && "text-status-done",
          tone === "muted" && "text-muted-foreground",
          tone === "strike" && "text-muted-foreground line-through decoration-muted-foreground/60",
        )}
      >
        {value}
      </dd>
    </div>
  )
}

function PaymentCard({
  payment,
  cancelled,
  onRefund,
}: {
  payment: SalePaymentView
  cancelled: boolean
  onRefund: (payment: SalePaymentView) => void
}) {
  const canRefund = !cancelled && payment.refundableAmount > 0
  return (
    <li className="rounded-xl border border-border bg-background/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">
            {payment.methodName}{" "}
            <span className="text-xs font-normal text-muted-foreground">
              · {PAYMENT_TYPE_LABELS[payment.methodType]}
            </span>
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Recebido em {formatDateBR(payment.date)}
            {payment.installments && payment.installments > 1 ? ` · ${payment.installments}x` : ""}
            {payment.cardBrand ? ` · ${payment.cardBrand}` : ""}
            {payment.transactionCode ? ` · Cód. ${payment.transactionCode}` : ""}
          </p>
          {payment.note ? (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground text-pretty">{payment.note}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="text-right">
            <p className="text-sm font-semibold tabular-nums">{formatCents(toCents(payment.amount))}</p>
            {payment.refundedAmount > 0 ? (
              <p className="text-xs text-muted-foreground tabular-nums">
                Estornado: {formatCents(toCents(payment.refundedAmount))}
              </p>
            ) : null}
          </div>
          <SalePaymentStatusBadge status={payment.status} />
          {canRefund ? (
            <Button type="button" variant="outline" size="sm" onClick={() => onRefund(payment)} className="gap-1.5">
              <Undo2 className="size-3.5" aria-hidden="true" />
              Estornar
            </Button>
          ) : null}
        </div>
      </div>

      {payment.refunds.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-1.5 border-t border-border pt-3">
          {payment.refunds.map((refund) => (
            <li key={refund.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
              <span className="text-muted-foreground">
                Estorno em {formatDateBR(refund.date)} · <span className="text-foreground">{refund.reason}</span>
              </span>
              <span className="font-medium tabular-nums text-destructive">
                − {formatCents(toCents(refund.amount))}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  )
}

const ADJUSTMENT_LABELS: Record<"discount" | "cancel", string> = {
  discount: "Desconto concedido",
  cancel: "Cancelamento",
}

export function SaleDetailView({
  initialSale,
  methods,
}: {
  initialSale: SaleDetail
  methods: PaymentMethod[]
}) {
  const { data, mutate } = useSWR(["sale", initialSale.id], () => getSaleDetail(initialSale.id), {
    fallbackData: initialSale,
    revalidateOnFocus: false,
  })
  const sale = data ?? initialSale
  const [dialog, setDialog] = useState<DialogState>(null)

  function applyUpdate(updated: SaleDetail) {
    void mutate(updated, { revalidate: false })
  }

  const cancelled = sale.cancelled
  const canReceive = !cancelled && sale.maxPayment > 0
  const canDiscount = !cancelled && sale.maxDiscount > 0
  const refundableTotal = sale.payments.reduce((total, payment) => total + toCents(payment.refundableAmount), 0)
  const canRefundAny = !cancelled && refundableTotal > 0
  const canCancel = !cancelled && toCents(sale.receivedAmount) === 0
  const hasItems = sale.items.length > 0
  const refundPayment =
    dialog?.kind === "refund" ? (sale.payments.find((payment) => payment.id === dialog.paymentId) ?? null) : null

  function scrollToPayments() {
    const section = document.getElementById("pagamentos")
    if (!section) return
    section.scrollIntoView({ behavior: "smooth", block: "start" })
    section.focus({ preventScroll: true })
  }

  const statusSummary: SaleDisplayStatus = sale.status

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="order-2 flex min-w-0 flex-col gap-6 lg:order-1">
          {cancelled ? (
            <div className="flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3.5 text-sm text-destructive">
              <Ban className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium">
                  Venda cancelada{sale.cancelledAt ? ` em ${formatDateTimeBR(sale.cancelledAt)}` : ""}
                </p>
                {sale.cancelReason ? (
                  <p className="mt-0.5 leading-relaxed text-destructive/90 text-pretty">Motivo: {sale.cancelReason}</p>
                ) : null}
              </div>
            </div>
          ) : sale.overdue ? (
            <div className="flex items-start gap-3 rounded-2xl border border-status-today/40 bg-status-today/10 px-4 py-3.5 text-sm text-status-today">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium">Venda vencida em {formatDateBR(sale.dueDate)}</p>
                <p className="mt-0.5 leading-relaxed text-pretty">
                  Saldo pendente de {formatCents(toCents(sale.balance))}. Registre o recebimento ou altere o vencimento.
                </p>
              </div>
            </div>
          ) : null}

          <section aria-labelledby="sale-financial-title" className="rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="sale-financial-title" className="text-base font-semibold">
                Resumo financeiro
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-md border border-border bg-muted/60 px-2 py-0.5 text-xs text-muted-foreground">
                  {SALE_SOURCE_LABELS[sale.source]}
                </span>
                <SaleDeliveryStatusBadge status={sale.deliveryStatus} />
                <SaleStatusBadge status={statusSummary} />
              </div>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
              <FinancialStat
                label="Valor original"
                value={formatCents(toCents(sale.originalAmount))}
                tone={sale.discountAmount > 0 ? "strike" : undefined}
              />
              <FinancialStat
                label="Desconto concedido"
                value={formatCents(toCents(sale.discountAmount))}
                tone={sale.discountAmount > 0 ? "primary" : "muted"}
              />
              <FinancialStat label="Valor final" value={formatCents(toCents(sale.finalAmount))} />
              <FinancialStat
                label="Valor recebido"
                value={formatCents(toCents(sale.receivedAmount))}
                tone={sale.receivedAmount > 0 ? "done" : "muted"}
              />
              <FinancialStat
                label="Valor estornado"
                value={formatCents(toCents(sale.refundedAmount))}
                tone={sale.refundedAmount > 0 ? "muted" : "muted"}
              />
              <FinancialStat
                label="Saldo pendente"
                value={formatCents(toCents(sale.balance))}
                tone={sale.balance > 0 && !cancelled ? "primary" : "muted"}
              />
            </dl>
          </section>

          <section aria-labelledby="sale-items-title" className="rounded-2xl border border-border bg-card p-5">
            <h2 id="sale-items-title" className="flex items-center gap-2 text-base font-semibold">
              <Package className="size-4 text-muted-foreground" aria-hidden="true" />
              Itens da venda
            </h2>
            {hasItems ? (
              <div className="relative mt-4 overflow-x-auto">
                <table className="w-full min-w-[480px] border-collapse text-left text-sm">
                  <caption className="sr-only">Itens da venda com quantidade, valor unitário e subtotal</caption>
                  <thead>
                    <tr className="border-b border-border text-xs font-medium tracking-wide text-muted-foreground uppercase">
                      <th scope="col" className="py-2 pr-3">
                        Descrição
                      </th>
                      <th scope="col" className="px-3 py-2 text-right">
                        Qtd.
                      </th>
                      <th scope="col" className="px-3 py-2 text-right">
                        Valor unit.
                      </th>
                      <th scope="col" className="py-2 pl-3 text-right">
                        Subtotal
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sale.items.map((item) => (
                      <tr key={item.id} className="border-b border-border/70 last:border-0">
                        <td className="py-2.5 pr-3 align-middle">{item.description}</td>
                        <td className="px-3 py-2.5 text-right align-middle tabular-nums">
                          {new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(item.quantity)}
                        </td>
                        <td className="px-3 py-2.5 text-right align-middle tabular-nums">
                          {formatCents(toCents(item.unitPrice))}
                        </td>
                        <td className="py-2.5 pl-3 text-right align-middle font-medium tabular-nums">
                          {formatCents(toCents(item.subtotal))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
                Nenhum item detalhado. O valor desta venda foi definido pelo agendamento ou manualmente.
              </p>
            )}

            <dl className="mt-4 flex flex-col gap-1.5 border-t border-border pt-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">
                  {hasItems ? "Total dos itens" : "Valor original"}
                </dt>
                <dd className="tabular-nums">{formatCents(toCents(sale.originalAmount))}</dd>
              </div>
              {sale.discountAmount > 0 ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Desconto concedido</dt>
                  <dd className="tabular-nums text-primary">− {formatCents(toCents(sale.discountAmount))}</dd>
                </div>
              ) : null}
              <div className="flex items-baseline justify-between gap-3 border-t border-border pt-2">
                <dt className="font-medium">Valor final da venda</dt>
                <dd className="text-base font-semibold tabular-nums">{formatCents(toCents(sale.finalAmount))}</dd>
              </div>
            </dl>
          </section>

          <section
            id="pagamentos"
            tabIndex={-1}
            aria-labelledby="sale-payments-title"
            className="scroll-mt-6 rounded-2xl border border-border bg-card p-5 outline-none"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="sale-payments-title" className="flex items-center gap-2 text-base font-semibold">
                  <Banknote className="size-4 text-muted-foreground" aria-hidden="true" />
                  Pagamentos
                </h2>
                <p className="mt-1 text-sm text-muted-foreground text-pretty">
                  Recebimentos registrados, estornos e valores disponíveis para estorno.
                </p>
              </div>
              <Button
                type="button"
                onClick={() => setDialog({ kind: "payment" })}
                disabled={!canReceive}
                className="gap-1.5"
              >
                <Banknote className="size-4" aria-hidden="true" />
                Registrar pagamento
              </Button>
            </div>

            {sale.payments.length > 0 ? (
              <ul className="mt-4 flex flex-col gap-3">
                {sale.payments.map((payment) => (
                  <PaymentCard
                    key={payment.id}
                    payment={payment}
                    cancelled={cancelled}
                    onRefund={(selected) => setDialog({ kind: "refund", paymentId: selected.id })}
                  />
                ))}
              </ul>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-8 text-center">
                <Banknote className="mx-auto size-6 text-muted-foreground" aria-hidden="true" />
                <p className="mt-2 text-sm font-medium">
                  {cancelled ? "Esta venda foi cancelada sem pagamentos registrados" : "Nenhum pagamento registrado"}
                </p>
                {canReceive ? (
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground text-pretty">
                    Use Registrar pagamento para lançar recebimentos integrais ou parciais de{" "}
                    {formatCents(toCents(sale.balance))}.
                  </p>
                ) : null}
              </div>
            )}

            {cancelled ? null : (
              <p className="mt-4 text-xs leading-relaxed text-muted-foreground text-pretty">
                {canReceive
                  ? `Saldo disponível para recebimento: ${formatCents(toCents(sale.maxPayment))}. Estornos reduzem o valor recebido e devolvem o saldo à venda.`
                  : "Venda quitada: não há saldo pendente para receber. Um estorno reabre o saldo automaticamente."}
              </p>
            )}
          </section>

          {sale.adjustments.length > 0 ? (
            <section aria-labelledby="sale-history-title" className="rounded-2xl border border-border bg-card p-5">
              <h2 id="sale-history-title" className="flex items-center gap-2 text-base font-semibold">
                <History className="size-4 text-muted-foreground" aria-hidden="true" />
                Ajustes e histórico
              </h2>
              <ol className="mt-4 flex flex-col gap-3">
                {sale.adjustments.map((adjustment) => (
                  <li key={adjustment.id} className="rounded-xl border border-border bg-background/60 px-3.5 py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <p className="text-sm font-medium">{ADJUSTMENT_LABELS[adjustment.kind]}</p>
                      <p className="text-xs text-muted-foreground">{formatDateTimeBR(adjustment.createdAt)}</p>
                    </div>
                    {adjustment.kind === "discount" ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Valor final: {formatCents(toCents(adjustment.previousFinal))} →{" "}
                        <span className="font-medium text-foreground">
                          {formatCents(toCents(adjustment.newFinal))}
                        </span>{" "}
                        (desconto de {formatCents(toCents(adjustment.amount))})
                      </p>
                    ) : null}
                    {adjustment.note ? (
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground text-pretty">{adjustment.note}</p>
                    ) : null}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {sale.notes ? (
            <section aria-labelledby="sale-notes-title" className="rounded-2xl border border-border bg-card p-5">
              <h2 id="sale-notes-title" className="flex items-center gap-2 text-base font-semibold">
                <StickyNote className="size-4 text-muted-foreground" aria-hidden="true" />
                Observações
              </h2>
              <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-muted-foreground text-pretty">
                {sale.notes}
              </p>
            </section>
          ) : null}
        </div>

          <aside className="order-1 flex min-w-0 flex-col gap-6 lg:order-2 lg:sticky lg:top-6 lg:self-start">
          <section aria-labelledby="sale-actions-title" className="rounded-2xl border border-border bg-card p-5">
            <h2 id="sale-actions-title" className="text-base font-semibold">
              Ações da venda
            </h2>
            <div className="mt-4 flex flex-col gap-2">
              <Button
                type="button"
                onClick={() => setDialog({ kind: "payment" })}
                disabled={!canReceive}
                className="w-full justify-start gap-2"
              >
                <Banknote className="size-4" aria-hidden="true" />
                Registrar pagamento
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialog({ kind: "discount" })}
                disabled={!canDiscount}
                className="w-full justify-start gap-2"
              >
                <BadgePercent className="size-4" aria-hidden="true" />
                Editar valor / desconto
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialog({ kind: "due" })}
                disabled={!sale.canEditDueDate}
                className="w-full justify-start gap-2"
              >
                <CalendarClock className="size-4" aria-hidden="true" />
                Alterar vencimento
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialog({ kind: "pix" })}
                disabled={!canReceive}
                className="w-full justify-start gap-2"
              >
                <Link2 className="size-4" aria-hidden="true" />
                Gerar cobrança PIX
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={scrollToPayments}
                disabled={!canRefundAny}
                className="w-full justify-start gap-2"
              >
                <Undo2 className="size-4" aria-hidden="true" />
                Estornar pagamento
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => setDialog({ kind: "cancel" })}
                disabled={!canCancel}
                className="mt-1 w-full justify-start gap-2"
              >
                <Ban className="size-4" aria-hidden="true" />
                Cancelar venda
              </Button>
            </div>

            <div className="mt-4 flex flex-col gap-1.5 text-xs leading-relaxed text-muted-foreground">
              {cancelled ? <p>Venda cancelada: ações financeiras bloqueadas.</p> : null}
              {!cancelled && !canReceive ? <p>Venda quitada: não há saldo pendente.</p> : null}
              {!cancelled && !sale.canEditDueDate ? (
                <p>
                  O vencimento de vendas de agendamento segue o prazo padrão. Ative a alteração individual em
                  Configurações → Pagamentos para editar.
                </p>
              ) : null}
              {!cancelled && toCents(sale.receivedAmount) > 0 ? (
                <p>Para cancelar, estorne integralmente os pagamentos recebidos.</p>
              ) : null}
            </div>
          </section>

          <section aria-labelledby="sale-info-title" className="rounded-2xl border border-border bg-card p-5">
            <h2 id="sale-info-title" className="text-base font-semibold">
              Informações da venda
            </h2>
            <dl className="mt-4 flex flex-col gap-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Código</dt>
                <dd className="font-mono text-xs">{sale.code}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <User className="size-3.5" aria-hidden="true" />
                  Cliente
                </dt>
                <dd className="text-right">{sale.customerName ?? "Não informado"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Data da venda</dt>
                <dd>{formatDateBR(sale.saleDate)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Vencimento</dt>
                <dd>{sale.dueDate ? formatDateBR(sale.dueDate) : "Sem vencimento"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Origem</dt>
                <dd>{SALE_SOURCE_LABELS[sale.source]}</dd>
              </div>
              {sale.agendaTaskId ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Agendamento</dt>
                  <dd>
                    <Link
                      href={`/agenda?task=${sale.agendaTaskId}`}
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {sale.agendaCode ?? "Ver agendamento"}
                    </Link>
                  </dd>
                </div>
              ) : null}
              {sale.deliveryStatus ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Status da entrega</dt>
                  <dd>
                    <SaleDeliveryStatusBadge status={sale.deliveryStatus} />
                  </dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                <dt className="text-muted-foreground">Status do pagamento</dt>
                <dd>
                  <SaleStatusBadge status={statusSummary} />
                </dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>

      {dialog?.kind === "payment" ? (
        <PaymentDialog
          sale={sale}
          methods={methods}
          onClose={() => setDialog(null)}
          onUpdated={applyUpdate}
        />
      ) : null}
      {dialog?.kind === "discount" ? (
        <DiscountDialog sale={sale} onClose={() => setDialog(null)} onUpdated={applyUpdate} />
      ) : null}
      {dialog?.kind === "refund" && refundPayment ? (
        <RefundDialog
          sale={sale}
          payment={refundPayment}
          onClose={() => setDialog(null)}
          onUpdated={applyUpdate}
        />
      ) : null}
      {dialog?.kind === "cancel" ? (
        <CancelSaleDialog sale={sale} onClose={() => setDialog(null)} onUpdated={applyUpdate} />
      ) : null}
      {dialog?.kind === "due" ? (
        <DueDateDialog sale={sale} onClose={() => setDialog(null)} onUpdated={applyUpdate} />
      ) : null}
      {dialog?.kind === "pix" ? (
        <PixDialog sale={sale} methods={methods} onClose={() => setDialog(null)} />
      ) : null}
    </>
  )
}
