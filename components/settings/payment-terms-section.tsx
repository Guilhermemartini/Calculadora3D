"use client"

import { savePaymentTermsSettings } from "@/app/actions/payment-terms"
import type { PaymentTermsSettings } from "@/lib/payment-terms"
import { NumberInput, Switch } from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import { CalendarClock, CheckCircle2, Info, Loader2, Save } from "lucide-react"
import { useState } from "react"

export function PaymentTermsSection({ initialSettings }: { initialSettings: PaymentTermsSettings }) {
  const [saved, setSaved] = useState(initialSettings)
  const [enabled, setEnabled] = useState(initialSettings.enabled)
  const [days, setDays] = useState(initialSettings.days)
  const [allowIndividualChange, setAllowIndividualChange] = useState(initialSettings.allowIndividualChange)
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle")
  const [message, setMessage] = useState("")

  function reset() {
    setEnabled(saved.enabled)
    setDays(saved.days)
    setAllowIndividualChange(saved.allowIndividualChange)
    setStatus("idle")
    setMessage("")
  }

  async function handleSubmit() {
    setStatus("saving")
    setMessage("")
    try {
      const result = await savePaymentTermsSettings({ enabled, days, allowIndividualChange })
      setSaved(result)
      setStatus("saved")
      setMessage("Configurações de prazo salvas.")
    } catch (error) {
      setStatus("error")
      setMessage(error instanceof Error ? error.message : "Não foi possível salvar as configurações de prazo.")
    }
  }

  return (
    <section aria-labelledby="payment-terms-title" className="rounded-2xl border border-border bg-card p-5 text-card-foreground">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="payment-terms-title" className="flex items-center gap-2 text-base font-semibold">
            <CalendarClock className="size-4 text-primary" />
            Prazo de recebimento
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Configure um prazo padrão para o recebimento após a conclusão do agendamento.
          </p>
        </div>
        <label className="flex items-center gap-2.5 text-sm font-medium">
          <span>Ativar prazo padrão</span>
          <Switch
            checked={enabled}
            onChange={(value) => {
              setEnabled(value)
              setStatus("idle")
            }}
            aria-label="Ativar prazo padrão"
          />
        </label>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_280px]">
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border border-border bg-background p-4">
            <div className="flex flex-col gap-1.5 sm:max-w-xs">
              <label htmlFor="payment-terms-days" className="text-sm font-medium text-foreground/90">
                Prazo padrão
              </label>
              <NumberInput
                id="payment-terms-days"
                value={days}
                onChange={(value) => {
                  setDays(Math.round(value))
                  setStatus("idle")
                }}
                min={0}
                max={365}
                step={1}
                suffix="dias"
                disabled={!enabled}
                allowEmpty
                placeholder="Quantidade de dias"
              />
            </div>
            <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                O vencimento é calculado a partir da data de conclusão do agendamento vinculado, somente quando houver saldo
                pendente. Vendas avulsas não recebem vencimento automático.
              </span>
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background px-4 py-3">
            <div>
              <p className="text-sm font-medium">Permitir alteração individual</p>
              <p className="text-xs text-muted-foreground">Permite ajustar a data de vencimento no detalhamento da venda.</p>
            </div>
            <Switch
              checked={allowIndividualChange}
              onChange={(value) => {
                setAllowIndividualChange(value)
                setStatus("idle")
              }}
              aria-label="Permitir alteração individual do vencimento"
            />
          </div>
        </div>

        <aside className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-4">
          <h3 className="text-sm font-semibold">Resumo da configuração</h3>
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">Prazo padrão</dt>
              <dd>
                <span className="inline-flex items-center rounded-md border border-primary/40 bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">
                  {days > 0 ? `${days} ${days === 1 ? "dia" : "dias"}` : "Não definido"}
                </span>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">Prazo automático</dt>
              <dd>
                <span
                  className={
                    enabled
                      ? "inline-flex items-center rounded-md border border-status-done/30 bg-status-done/15 px-2 py-0.5 text-xs font-medium text-status-done"
                      : "inline-flex items-center rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
                  }
                >
                  {enabled ? "Ativado" : "Desativado"}
                </span>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">Alteração individual</dt>
              <dd>
                <span
                  className={
                    allowIndividualChange
                      ? "inline-flex items-center rounded-md border border-status-done/30 bg-status-done/15 px-2 py-0.5 text-xs font-medium text-status-done"
                      : "inline-flex items-center rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
                  }
                >
                  {allowIndividualChange ? "Permitida" : "Bloqueada"}
                </span>
              </dd>
            </div>
          </dl>

          <div className="mt-auto flex flex-col gap-2 pt-2">
            <Button type="button" size="lg" onClick={() => void handleSubmit()} disabled={status === "saving"}>
              {status === "saving" ? <Loader2 className="animate-spin" /> : <Save />}
              {status === "saving" ? "Salvando..." : "Salvar configurações"}
            </Button>
            <Button type="button" variant="outline" size="lg" onClick={reset} disabled={status === "saving"}>
              Cancelar
            </Button>
          </div>
          {message ? (
            <p
              role={status === "error" ? "alert" : "status"}
              className={
                status === "error"
                  ? "flex items-start gap-2 text-xs text-destructive"
                  : "flex items-start gap-2 text-xs text-muted-foreground"
              }
            >
              {status === "error" ? null : <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-status-done" />}
              {message}
            </p>
          ) : null}
        </aside>
      </div>
    </section>
  )
}
