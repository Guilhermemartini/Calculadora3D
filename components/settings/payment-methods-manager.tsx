"use client"

import { setDefaultPaymentMethod, setPaymentMethodActive } from "@/app/actions/payment-methods"
import { PaymentMethodDialog } from "@/components/settings/payment-method-dialog"
import { PaymentTermsSection } from "@/components/settings/payment-terms-section"
import type { PaymentTermsSettings } from "@/lib/payment-terms"
import {
  formatOptionalCurrency,
  PAYMENT_TYPES,
  PAYMENT_TYPE_LABELS,
  PIX_KEY_TYPE_LABELS,
  type PaymentMethod,
  type PaymentType,
} from "@/lib/payment-methods"
import { cn } from "@/lib/utils"
import { Banknote, CreditCard, FileText, MoreHorizontal, Pencil, Plus, Power, QrCode, Star, Wallet, ArrowLeftRight } from "lucide-react"
import { useState } from "react"

const TYPE_ICONS: Record<PaymentType, typeof QrCode> = {
  pix: QrCode,
  cash: Banknote,
  debit: CreditCard,
  credit: CreditCard,
  boleto: FileText,
  transfer: ArrowLeftRight,
  other: MoreHorizontal,
}

const TYPE_COLUMNS: Record<PaymentType, string[]> = {
  pix: ["Beneficiário", "Tipo de chave", "Chave PIX", "QR Code"],
  cash: [],
  debit: ["Operadora", "Taxa administrativa"],
  credit: ["Operadora", "Parcelamento", "Taxa administrativa"],
  boleto: ["Instituição emissora", "Prazo de vencimento", "Taxa de emissão"],
  transfer: ["Banco", "Agência / Conta"],
  other: ["Descrição"],
}

function cellValues(method: PaymentMethod): string[] {
  const config = method.config
  switch (method.type) {
    case "pix":
      return [
        config.pixBeneficiary || "—",
        PIX_KEY_TYPE_LABELS[config.pixKeyType],
        config.pixKey || "—",
        config.pixQrCodeData ? "Cadastrado" : "Não cadastrado",
      ]
    case "debit":
      return [config.debitOperator || "—", config.debitFee !== null ? formatOptionalCurrency(config.debitFee) : "—"]
    case "credit":
      return [
        config.creditOperator || "—",
        config.creditAllowInstallments
          ? config.creditMaxInstallments
            ? `Até ${config.creditMaxInstallments}x`
            : "Permitido"
          : "Não permitido",
        config.creditFee !== null ? formatOptionalCurrency(config.creditFee) : "—",
      ]
    case "boleto":
      return [
        config.boletoIssuer || "—",
        config.boletoDueDays ? `${config.boletoDueDays} ${config.boletoDueDays === 1 ? "dia" : "dias"}` : "—",
        config.boletoFee !== null ? formatOptionalCurrency(config.boletoFee) : "—",
      ]
    case "transfer": {
      const account = [config.transferAgency, config.transferAccount].filter(Boolean).join(" / ")
      return [config.transferBank || "—", account || "—"]
    }
    case "other":
      return [config.otherDescription || "—"]
    default:
      return []
  }
}

const BADGE_BASE = "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium"
const BADGE_ACTIVE = `${BADGE_BASE} border-status-done/30 bg-status-done/15 text-status-done`
const BADGE_NEUTRAL = `${BADGE_BASE} border-border bg-muted text-muted-foreground`
const BADGE_DEFAULT = `${BADGE_BASE} border-primary/40 bg-primary/15 text-primary`
const ICON_BUTTON =
  "flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50"

export function PaymentsManager({
  initialMethods,
  initialTerms,
}: {
  initialMethods: PaymentMethod[]
  initialTerms: PaymentTermsSettings
}) {
  const [methods, setMethods] = useState(initialMethods)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<PaymentMethod | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState("")

  const groups = PAYMENT_TYPES.map((type) => ({ type, items: methods.filter((method) => method.type === type) })).filter(
    (group) => group.items.length > 0,
  )

  function openCreate() {
    setEditing(null)
    setDialogOpen(true)
  }

  function handleSaved(saved: PaymentMethod) {
    setMethods((current) => {
      const exists = current.some((method) => method.id === saved.id)
      const next = exists ? current.map((method) => (method.id === saved.id ? saved : method)) : [...current, saved]
      if (!saved.isDefault) return next
      return next.map((method) =>
        method.id === saved.id || method.type !== saved.type ? method : { ...method, isDefault: false },
      )
    })
    setDialogOpen(false)
    setEditing(null)
  }

  async function toggleActive(method: PaymentMethod) {
    setBusyId(method.id)
    setError("")
    try {
      const nextActive = !method.isActive
      await setPaymentMethodActive(method.id, nextActive)
      setMethods((current) =>
        current.map((item) =>
          item.id === method.id ? { ...item, isActive: nextActive, isDefault: nextActive ? item.isDefault : false } : item,
        ),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível atualizar a forma de pagamento.")
    } finally {
      setBusyId(null)
    }
  }

  async function makeDefault(method: PaymentMethod) {
    setBusyId(method.id)
    setError("")
    try {
      await setDefaultPaymentMethod(method.id)
      setMethods((current) =>
        current.map((item) => (item.type === method.type ? { ...item, isDefault: item.id === method.id } : item)),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível definir a forma padrão.")
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Wallet className="size-5 text-primary" />
            Formas de pagamento
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Cadastre e gerencie as formas de pagamento usadas nos recebimentos da sua empresa.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          <Plus className="size-4" />
          Cadastrar forma de pagamento
        </button>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-10 text-center">
          <Wallet className="mx-auto size-6 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">Nenhuma forma de pagamento cadastrada.</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Cadastre uma forma de pagamento para utilizá-la nos recebimentos das vendas.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map(({ type, items }) => {
            const Icon = TYPE_ICONS[type]
            const columns = TYPE_COLUMNS[type]
            return (
              <section key={type} className="rounded-2xl border border-border bg-card text-card-foreground">
                <header className="flex items-center gap-2.5 border-b border-border px-5 py-4">
                  <Icon className="size-4 text-primary" />
                  <h3 className="text-base font-semibold">{PAYMENT_TYPE_LABELS[type]}</h3>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {items.length} {items.length === 1 ? "cadastro" : "cadastros"}
                  </span>
                </header>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[660px] text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th scope="col" className="px-4 py-2.5 font-medium">Nome de identificação</th>
                        {columns.map((label) => (
                          <th key={label} scope="col" className="px-3 py-2.5 font-medium">{label}</th>
                        ))}
                        <th scope="col" className="px-3 py-2.5 font-medium">Padrão</th>
                        <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                        <th scope="col" className="px-4 py-2.5 text-right font-medium">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((method) => (
                        <tr key={method.id} className="border-b border-border last:border-b-0">
                          <td className="px-4 py-3 font-medium">{method.name}</td>
                          {cellValues(method).map((value, index) => (
                            <td key={index} className="px-3 py-3 text-muted-foreground">{value}</td>
                          ))}
                          <td className="px-3 py-3">
                            <span className={method.isDefault ? BADGE_DEFAULT : BADGE_NEUTRAL}>
                              {method.isDefault ? "Sim" : "Não"}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <span className={method.isActive ? BADGE_ACTIVE : BADGE_NEUTRAL}>
                              {method.isActive ? "Ativo" : "Inativo"}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1">
                              {method.isActive && !method.isDefault ? (
                                <button
                                  type="button"
                                  className={ICON_BUTTON}
                                  disabled={busyId === method.id}
                                  onClick={() => void makeDefault(method)}
                                  aria-label={`Definir ${method.name} como padrão`}
                                  title="Definir como padrão"
                                >
                                  <Star className="size-4" />
                                </button>
                              ) : null}
                              <button
                                type="button"
                                className={cn(ICON_BUTTON, method.isActive && "hover:text-primary")}
                                disabled={busyId === method.id}
                                onClick={() => void toggleActive(method)}
                                aria-label={method.isActive ? `Inativar ${method.name}` : `Ativar ${method.name}`}
                                title={method.isActive ? "Inativar" : "Ativar"}
                              >
                                <Power className="size-4" />
                              </button>
                              <button
                                type="button"
                                className={ICON_BUTTON}
                                onClick={() => {
                                  setEditing(method)
                                  setDialogOpen(true)
                                }}
                                aria-label={`Editar ${method.name}`}
                                title="Editar"
                              >
                                <Pencil className="size-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )
          })}
        </div>
      )}

      <PaymentTermsSection initialSettings={initialTerms} />

      {dialogOpen ? (
        <PaymentMethodDialog method={editing} onClose={() => setDialogOpen(false)} onSaved={handleSaved} />
      ) : null}
    </div>
  )
}
