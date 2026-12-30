"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Banknote, Loader2 } from "lucide-react"
import { registerSalePayment, type SaleDetail } from "@/app/actions/sales"
import { DialogShell } from "@/components/stock/dialog-shell"
import { Field, NumberInput, Select, TextArea, TextInput } from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import { formatBRL } from "@/lib/calc"
import { PAYMENT_TYPE_LABELS, parsePaymentConfig, type PaymentMethod } from "@/lib/payment-methods"
import { formatCents, paymentAmountError, toCents, todayIsoDate } from "@/lib/sales-finance"
import { DialogError } from "@/components/sales/dialog-parts"

export function PaymentDialog({
  sale,
  methods,
  onClose,
  onUpdated,
}: {
  sale: SaleDetail
  methods: PaymentMethod[]
  onClose: () => void
  onUpdated: (sale: SaleDetail) => void
}) {
  const activeMethods = useMemo(() => methods.filter((method) => method.isActive), [methods])
  const defaultMethod = activeMethods.find((method) => method.isDefault) ?? activeMethods[0] ?? null

  const [methodId, setMethodId] = useState(defaultMethod?.id ?? "")
  const [amount, setAmount] = useState(sale.balance)
  const [paymentDate, setPaymentDate] = useState(todayIsoDate())
  const [installmentsText, setInstallmentsText] = useState("1")
  const [cardBrand, setCardBrand] = useState("")
  const [transactionCode, setTransactionCode] = useState("")
  const [note, setNote] = useState("")
  const [clientToken] = useState(() => crypto.randomUUID())
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const selectedMethod = activeMethods.find((method) => method.id === methodId) ?? defaultMethod
  const config = useMemo(() => parsePaymentConfig(selectedMethod?.config), [selectedMethod])
  const methodType = selectedMethod?.type ?? "other"
  const maxInstallments =
    methodType === "credit" && config.creditAllowInstallments && config.creditMaxInstallments
      ? Math.max(1, Math.floor(config.creditMaxInstallments))
      : 1
  const showCardFields = methodType === "credit" || methodType === "debit"

  const methodOptions = activeMethods.map((method) => ({
    value: method.id,
    label: `${method.name} (${PAYMENT_TYPE_LABELS[method.type]})`,
  }))

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setError(null)

    if (!selectedMethod) {
      setError("Selecione uma forma de pagamento ativa.")
      return
    }
    const amountCents = toCents(amount)
    const amountError = paymentAmountError(amountCents, toCents(sale.balance))
    if (amountError) {
      setError(amountError)
      return
    }
    if (!paymentDate) {
      setError("Informe a data do pagamento.")
      return
    }
    if (methodType === "credit" && maxInstallments <= 1 && Number(installmentsText) !== 1) {
      setError("Esta forma de pagamento não permite parcelamento.")
      return
    }

    setPending(true)
    try {
      const updated = await registerSalePayment({
        saleId: sale.id,
        paymentMethodId: selectedMethod.id,
        amount,
        paymentDate,
        installments: methodType === "credit" ? Number(installmentsText) : null,
        cardBrand: showCardFields ? cardBrand || null : null,
        transactionCode: transactionCode || null,
        note: note || null,
        clientToken,
      })
      onUpdated(updated)
      onClose()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Não foi possível registrar o pagamento.")
      setPending(false)
    }
  }

  return (
    <DialogShell
      title="Registrar pagamento"
      description={`${sale.code} · Saldo pendente: ${formatCents(toCents(sale.balance))}`}
      icon={Banknote}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" form="sale-payment-form" disabled={pending || activeMethods.length === 0} className="gap-1.5">
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            {pending ? "Registrando..." : "Confirmar pagamento"}
          </Button>
        </>
      }
    >
      <form id="sale-payment-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <DialogError message={error} />

        {activeMethods.length === 0 ? (
          <div className="rounded-xl border border-border bg-muted/50 px-3.5 py-3 text-sm leading-relaxed text-muted-foreground text-pretty">
            Nenhuma forma de pagamento ativa encontrada. Cadastre ou ative uma forma em{" "}
            <Link href="/configuracoes" className="font-medium text-primary underline-offset-4 hover:underline">
              Configurações → Pagamentos
            </Link>
            .
          </div>
        ) : null}

        <Field label="Forma de pagamento" htmlFor="payment-method">
          <Select id="payment-method" value={methodId} onChange={setMethodId} options={methodOptions} disabled={activeMethods.length === 0} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Valor do pagamento"
            htmlFor="payment-amount"
            hint={`Saldo pendente: ${formatCents(toCents(sale.balance))}. Pagamentos parciais são permitidos.`}
          >
            <NumberInput
              id="payment-amount"
              value={amount}
              onChange={setAmount}
              prefix="R$"
              min={0}
              max={sale.balance}
              step={0.01}
              allowEmpty
            />
          </Field>
          <Field label="Data do pagamento" htmlFor="payment-date">
            <TextInput id="payment-date" type="date" value={paymentDate} onChange={setPaymentDate} />
          </Field>
        </div>

        {methodType === "credit" && maxInstallments > 1 ? (
          <Field label="Parcelas" htmlFor="payment-installments" hint={`Parcelamento permitido em até ${maxInstallments}x.`}>
            <Select
              id="payment-installments"
              value={installmentsText}
              onChange={setInstallmentsText}
              options={Array.from({ length: maxInstallments }, (_, index) => {
                const value = String(index + 1)
                return { value, label: value === "1" ? "À vista" : `${value}x` }
              })}
            />
          </Field>
        ) : null}

        {methodType === "credit" && maxInstallments <= 1 ? (
          <p className="text-xs text-muted-foreground">Parcelamento não habilitado para esta forma de pagamento.</p>
        ) : null}

        {showCardFields ? (
          <Field label="Bandeira do cartão (opcional)" htmlFor="payment-brand">
            <TextInput id="payment-brand" value={cardBrand} onChange={setCardBrand} placeholder="Ex.: Visa, Mastercard" />
          </Field>
        ) : null}

        <Field label="Código da transação (opcional)" htmlFor="payment-code" hint="Identificador do comprovante ou da maquininha.">
          <TextInput id="payment-code" value={transactionCode} onChange={setTransactionCode} placeholder="Ex.: comprovante, NSU ou referência" />
        </Field>

        <Field label="Observação (opcional)" htmlFor="payment-note">
          <TextArea id="payment-note" value={note} onChange={setNote} maxLength={500} placeholder="Informações adicionais sobre este recebimento" />
        </Field>

        {methodType === "pix" ? (
          <p className="text-xs leading-relaxed text-muted-foreground text-pretty">
            Registrar o pagamento confirma que o valor foi recebido. Para enviar os dados PIX ao cliente, use a ação
            Gerar cobrança PIX na tela da venda.
          </p>
        ) : null}
      </form>
    </DialogShell>
  )
}
