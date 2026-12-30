"use client"

import { useState } from "react"
import { Ban, Check, CheckCircle2, Copy, Link2Off, QrCode, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatCents } from "@/lib/sales-finance"
import type { PublicPixPayment } from "@/lib/sales-public"

function CompanyHeader({ payment }: { payment: PublicPixPayment }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary text-primary-foreground">
        {payment.companyLogo ? (
          // eslint-disable-next-line @next/next/no-img-element -- logotipo cadastrado pelo recebedor
          <img src={payment.companyLogo} alt={`Logotipo de ${payment.companyName}`} className="size-full object-contain" />
        ) : (
          <QrCode className="size-5" aria-hidden="true" />
        )}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold leading-tight">{payment.companyName || "Recebedor"}</p>
        <p className="text-xs uppercase tracking-wider text-muted-foreground">Pagamento via PIX</p>
      </div>
    </div>
  )
}

function StatusPanel({
  icon: Icon,
  tone,
  title,
  description,
}: {
  icon: typeof Ban
  tone: "muted" | "done" | "warn"
  title: string
  description: string
}) {
  return (
    <div className="flex flex-col items-center py-6 text-center">
      <span
        className={
          tone === "done"
            ? "flex size-14 items-center justify-center rounded-2xl bg-status-done/15 text-status-done"
            : tone === "warn"
              ? "flex size-14 items-center justify-center rounded-2xl bg-status-today/15 text-status-today"
              : "flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground"
        }
      >
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-lg font-semibold text-balance">{title}</h2>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground text-pretty">{description}</p>
    </div>
  )
}

export function PixPaymentCard({ payment }: { payment: PublicPixPayment }) {
  const [copied, setCopied] = useState(false)
  const [copyMessage, setCopyMessage] = useState<string | null>(null)

  async function copyKey() {
    setCopyMessage(null)
    try {
      await navigator.clipboard.writeText(payment.pixKey)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      setCopyMessage("Não foi possível copiar automaticamente. Selecione a chave acima e copie manualmente.")
    }
  }

  return (
    <article className="overflow-hidden rounded-3xl border border-border bg-card shadow-xl">
      <header className="border-b border-border px-5 py-4 sm:px-6">
        <CompanyHeader payment={payment} />
      </header>

      <div className="px-5 py-6 sm:px-6">
        <h1 className="sr-only">Pagamento via PIX</h1>

        {payment.status === "active" ? (
          <div className="flex flex-col gap-6">
            <div className="text-center">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Valor a pagar</p>
              <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums text-foreground">
                {formatCents(payment.amountCents)}
              </p>
              {payment.saleTitle ? (
                <p className="mt-1.5 text-sm text-muted-foreground text-pretty">{payment.saleTitle}</p>
              ) : null}
            </div>

            {payment.qrCodeData ? (
              <div className="flex flex-col items-center gap-2">
                <div className="w-fit rounded-2xl bg-white p-3 shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element -- QR Code PIX em data URL cadastrado pelo recebedor */}
                  <img
                    src={payment.qrCodeData}
                    alt="QR Code PIX para pagamento"
                    width={224}
                    height={224}
                    className="size-52 sm:size-56"
                  />
                </div>
                <p className="text-xs text-muted-foreground">Escaneie o QR Code pelo app do banco</p>
              </div>
            ) : null}

            <div className="rounded-2xl border border-border bg-background/60 p-4">
              <p className="text-xs font-medium text-muted-foreground">
                {payment.qrCodeData ? "Ou use a chave PIX" : "Chave PIX para pagamento"}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <code className="min-w-0 flex-1 rounded-lg border border-input bg-muted/40 px-3 py-2 font-mono text-sm break-all text-foreground select-all">
                  {payment.pixKey}
                </code>
                <Button type="button" onClick={copyKey} variant="secondary" className="gap-1.5">
                  {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                  {copied ? "Chave copiada" : "Copiar chave"}
                </Button>
              </div>
              {copyMessage ? (
                <p className="mt-2 text-xs leading-relaxed text-status-today text-pretty">{copyMessage}</p>
              ) : null}
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Tipo de chave</dt>
                  <dd className="mt-0.5 font-medium">{payment.pixKeyTypeLabel || "Chave PIX"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Beneficiário</dt>
                  <dd className="mt-0.5 font-medium break-words">{payment.beneficiary}</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-border bg-muted/30 p-4">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <ShieldCheck className="size-4 text-muted-foreground" aria-hidden="true" />
                Como pagar com segurança
              </h2>
              <ol className="mt-3 flex list-decimal flex-col gap-2 pl-4 text-sm leading-relaxed text-muted-foreground">
                <li>Abra o aplicativo do seu banco e escolha pagar com PIX.</li>
                <li>
                  {payment.qrCodeData
                    ? `Escaneie o QR Code ou copie a chave PIX${payment.pixKeyTypeLabel ? ` do tipo ${payment.pixKeyTypeLabel.toLowerCase()}` : ""} e cole no app.`
                    : `Copie a chave PIX${payment.pixKeyTypeLabel ? ` do tipo ${payment.pixKeyTypeLabel.toLowerCase()}` : ""} e cole no app do banco.`}
                </li>
                <li>
                  Confira o valor de <span className="font-medium text-foreground">{formatCents(payment.amountCents)}</span> e o
                  beneficiário antes de confirmar.
                </li>
              </ol>
            </div>

            <p className="text-center text-xs leading-relaxed text-muted-foreground text-pretty">
              Após pagar, envie o comprovante para o recebedor. Este link não confirma o pagamento automaticamente: o
              recebedor confere e registra a baixa.
            </p>
          </div>
        ) : payment.status === "paid" ? (
          <StatusPanel
            icon={CheckCircle2}
            tone="done"
            title="Cobrança já quitada"
            description="O pagamento desta cobrança já foi registrado pelo recebedor. Nenhum pagamento adicional é necessário."
          />
        ) : payment.status === "cancelled" ? (
          <StatusPanel
            icon={Ban}
            tone="warn"
            title="Cobrança cancelada"
            description="A venda relacionada a este link foi cancelada. Não realize pagamentos por este endereço e fale com o recebedor."
          />
        ) : (
          <StatusPanel
            icon={Link2Off}
            tone="muted"
            title="Cobrança indisponível"
            description="Este link não existe, expirou ou a venda não possui mais saldo em aberto. Solicite um novo link a quem enviou a cobrança."
          />
        )}
      </div>
    </article>
  )
}
