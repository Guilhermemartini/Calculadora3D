"use client"

import { useMemo, useState } from "react"
import { Check, Copy, ExternalLink, Link2, Loader2 } from "lucide-react"
import { createPixPaymentLink, type PixPaymentLink, type SaleDetail } from "@/app/actions/sales"
import { DialogShell } from "@/components/stock/dialog-shell"
import { Field, NumberInput, Select } from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import { formatCents, toCents } from "@/lib/sales-finance"
import { parsePaymentConfig, type PaymentMethod } from "@/lib/payment-methods"
import { DialogError } from "@/components/sales/dialog-parts"

export function PixDialog({
  sale,
  methods,
  onClose,
}: {
  sale: SaleDetail
  methods: PaymentMethod[]
  onClose: () => void
}) {
  const pixMethods = useMemo(
    () => methods.filter((method) => method.isActive && method.type === "pix"),
    [methods],
  )
  const readyMethods = useMemo(
    () =>
      pixMethods.filter((method) => {
        const config = parsePaymentConfig(method.config)
        return Boolean(config.pixKey.trim() && config.pixBeneficiary.trim())
      }),
    [pixMethods],
  )

  const [methodId, setMethodId] = useState(readyMethods[0]?.id ?? "")
  const [amount, setAmount] = useState(sale.balance)
  const [link, setLink] = useState<PixPaymentLink | null>(null)
  const [fullUrl, setFullUrl] = useState("")
  const [copied, setCopied] = useState(false)
  const [copyMessage, setCopyMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const methodOptions = readyMethods.map((method) => ({ value: method.id, label: method.name }))

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setError(null)

    if (!methodId) {
      setError("Selecione uma forma de pagamento PIX com beneficiário e chave cadastrados.")
      return
    }
    if (!Number.isFinite(amount) || toCents(amount) <= 0) {
      setError("Informe um valor de cobrança maior que zero.")
      return
    }
    if (toCents(amount) > toCents(sale.balance)) {
      setError(`O valor máximo para cobrança é o saldo pendente: ${formatCents(toCents(sale.balance))}.`)
      return
    }

    setPending(true)
    try {
      const created = await createPixPaymentLink({ saleId: sale.id, paymentMethodId: methodId, amount })
      setLink(created)
      setFullUrl(`${window.location.origin}${created.url}`)
      setPending(false)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Não foi possível gerar a cobrança PIX.")
      setPending(false)
    }
  }

  async function copyLink() {
    setCopyMessage(null)
    try {
      await navigator.clipboard.writeText(fullUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      setCopyMessage("Não foi possível copiar automaticamente. Selecione o endereço acima e copie manualmente.")
    }
  }

  return (
    <DialogShell
      title="Gerar cobrança PIX"
      description={`${sale.code} · Saldo pendente: ${formatCents(toCents(sale.balance))}`}
      icon={Link2}
      onClose={onClose}
      footer={
        link ? (
          <Button type="button" onClick={onClose}>
            Fechar
          </Button>
        ) : (
          <>
            <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
              Cancelar
            </Button>
            <Button type="submit" form="sale-pix-form" disabled={pending || readyMethods.length === 0} className="gap-1.5">
              {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              {pending ? "Gerando..." : "Gerar link de pagamento"}
            </Button>
          </>
        )
      }
    >
      <form id="sale-pix-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <DialogError message={error} />

        {link ? (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-status-done/35 bg-status-done/10 px-3.5 py-3 text-sm leading-relaxed text-status-done text-pretty">
              Link de pagamento gerado para {formatCents(toCents(link.amount))}. Compartilhe com o cliente para que ele
              consulte os dados PIX e pague.
            </div>
            <Field label="Link da página de pagamento" htmlFor="pix-public-link" hint="O link não expira enquanto a cobrança estiver ativa e a venda tiver saldo.">
              <input
                id="pix-public-link"
                readOnly
                value={fullUrl}
                onFocus={(event) => event.currentTarget.select()}
                className="h-10 w-full rounded-lg border border-input bg-muted/40 px-3 font-mono text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
              />
            </Field>
            {copyMessage ? <p className="text-xs leading-relaxed text-status-today text-pretty">{copyMessage}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={copyLink} className="gap-1.5">
                {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                {copied ? "Link copiado" : "Copiar link"}
              </Button>
              <a
                href={fullUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-sm font-medium transition-colors hover:bg-muted"
              >
                <ExternalLink className="size-4" aria-hidden="true" />
                Abrir página
              </a>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground text-pretty">
              A página pública exibe somente o valor da cobrança, os dados PIX cadastrados e o nome da empresa. Nenhum
              registro de pagamento é feito automaticamente: confirme o recebimento em Registrar pagamento.
            </p>
          </div>
        ) : readyMethods.length === 0 ? (
          <div className="rounded-xl border border-border bg-muted/50 px-3.5 py-3 text-sm leading-relaxed text-muted-foreground text-pretty">
            {pixMethods.length === 0
              ? "Nenhuma forma de pagamento PIX ativa. Cadastre ou ative uma forma PIX em Configurações → Pagamentos."
              : "As formas PIX cadastradas estão sem beneficiário ou chave PIX. Complete o cadastro em Configurações → Pagamentos."}
          </div>
        ) : (
          <>
            <Field label="Forma de pagamento PIX" htmlFor="pix-method">
              <Select id="pix-method" value={methodId} onChange={setMethodId} options={methodOptions} />
            </Field>
            <Field
              label="Valor da cobrança"
              htmlFor="pix-amount"
              hint={`Saldo pendente: ${formatCents(toCents(sale.balance))}. A cobrança pode ser de um valor parcial.`}
            >
              <NumberInput
                id="pix-amount"
                value={amount}
                onChange={setAmount}
                prefix="R$"
                min={0}
                max={sale.balance}
                step={0.01}
                allowEmpty
              />
            </Field>
            <p className="text-xs leading-relaxed text-muted-foreground text-pretty">
              O link abre uma página pública com o valor, a chave PIX, o beneficiário e o QR Code (se cadastrado) para o
              cliente concluir o pagamento.
            </p>
          </>
        )}
      </form>
    </DialogShell>
  )
}
