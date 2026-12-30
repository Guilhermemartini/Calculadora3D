"use client"

import { savePaymentMethod } from "@/app/actions/payment-methods"
import { NumberInput, Switch, TextArea } from "@/components/form-controls"
import { ImageUploadField } from "@/components/image-upload-field"
import { Button } from "@/components/ui/button"
import {
  EMPTY_PAYMENT_CONFIG,
  PAYMENT_TYPES,
  PAYMENT_TYPE_LABELS,
  PIX_KEY_TYPES,
  PIX_KEY_TYPE_LABELS,
  TRANSFER_ACCOUNT_TYPES,
  TRANSFER_ACCOUNT_TYPE_LABELS,
  type PaymentMethod,
  type PaymentMethodConfig,
  type PaymentType,
} from "@/lib/payment-methods"
import { ChevronDown, Loader2, Save, X } from "lucide-react"
import { type FormEvent, useEffect, useState } from "react"

const INPUT_CLASS =
  "h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none transition-colors focus:ring-3 focus:ring-ring/40"
const SELECT_CLASS = `${INPUT_CLASS} cursor-pointer appearance-none pr-9`
const QR_CODE_TYPES = ["image/png", "image/jpeg", "image/webp"]
const QR_CODE_MAX_BYTES = 1024 * 1024

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-medium text-foreground/90">
      {children}
    </label>
  )
}

function SelectField({
  id,
  value,
  onChange,
  options,
  disabled,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  disabled?: boolean
}) {
  return (
    <div className="relative flex items-center">
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className={`${SELECT_CLASS} disabled:cursor-not-allowed disabled:opacity-60`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted-foreground" />
    </div>
  )
}

function ConfigSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </section>
  )
}

export function PaymentMethodDialog({
  method,
  onClose,
  onSaved,
}: {
  method: PaymentMethod | null
  onClose: () => void
  onSaved: (saved: PaymentMethod) => void
}) {
  const [name, setName] = useState(method?.name ?? "")
  const [type, setType] = useState<PaymentType>(method?.type ?? "pix")
  const [config, setConfig] = useState<PaymentMethodConfig>(method?.config ?? EMPTY_PAYMENT_CONFIG)
  const [isActive, setIsActive] = useState(method?.isActive ?? true)
  const [isDefault, setIsDefault] = useState(method?.isDefault ?? false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [onClose])

  function update<K extends keyof PaymentMethodConfig>(key: K, value: PaymentMethodConfig[K]) {
    setConfig((current) => ({ ...current, [key]: value }))
  }

  function changeType(next: PaymentType) {
    setType(next)
    setConfig(EMPTY_PAYMENT_CONFIG)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    if (!name.trim()) {
      setError("Informe o nome de identificação.")
      return
    }
    if (type === "credit" && config.creditAllowInstallments && !config.creditMaxInstallments) {
      setError("Informe o número máximo de parcelas.")
      return
    }
    setSaving(true)
    try {
      const saved = await savePaymentMethod({
        id: method?.id ?? null,
        name,
        type,
        config,
        isActive,
        isDefault: isDefault && isActive,
      })
      onSaved(saved)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar a forma de pagamento.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:p-6">
      <button type="button" aria-label="Fechar formulário" className="fixed inset-0 -z-10 cursor-default" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-method-dialog-title"
        className="my-auto w-full max-w-2xl rounded-2xl border border-border bg-background shadow-xl"
      >
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 id="payment-method-dialog-title" className="text-base font-semibold">
            {method ? "Editar forma de pagamento" : "Cadastrar forma de pagamento"}
          </h2>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            <X className="size-4" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex max-h-[calc(100vh-8rem)] flex-col gap-4 overflow-y-auto p-5" noValidate>
          <ConfigSection title="Informações gerais">
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor="payment-name">Nome de identificação</FieldLabel>
              <input
                id="payment-name"
                className={INPUT_CLASS}
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                autoFocus
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor="payment-type">Tipo de pagamento</FieldLabel>
              <SelectField
                id="payment-type"
                value={type}
                onChange={(value) => changeType(value as PaymentType)}
                disabled={Boolean(method)}
                options={PAYMENT_TYPES.map((value) => ({ value, label: PAYMENT_TYPE_LABELS[value] }))}
              />
              {method ? <p className="text-xs text-muted-foreground">O tipo não pode ser alterado após o cadastro.</p> : null}
            </div>
          </ConfigSection>

          {type === "pix" ? (
            <ConfigSection title="Configuração do PIX">
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="pix-beneficiary">Beneficiário</FieldLabel>
                <input
                  id="pix-beneficiary"
                  className={INPUT_CLASS}
                  value={config.pixBeneficiary}
                  onChange={(event) => update("pixBeneficiary", event.target.value)}
                  maxLength={120}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="pix-key-type">Tipo de chave</FieldLabel>
                <SelectField
                  id="pix-key-type"
                  value={config.pixKeyType}
                  onChange={(value) => update("pixKeyType", value as PaymentMethodConfig["pixKeyType"])}
                  options={PIX_KEY_TYPES.map((value) => ({ value, label: PIX_KEY_TYPE_LABELS[value] }))}
                />
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <FieldLabel htmlFor="pix-key">Chave PIX</FieldLabel>
                <input
                  id="pix-key"
                  className={INPUT_CLASS}
                  value={config.pixKey}
                  onChange={(event) => update("pixKey", event.target.value)}
                  maxLength={200}
                />
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="text-sm font-medium text-foreground/90">QR Code</span>
                <ImageUploadField
                  value={config.pixQrCodeData}
                  onChange={(value) => update("pixQrCodeData", value)}
                  accept={QR_CODE_TYPES}
                  maxBytes={QR_CODE_MAX_BYTES}
                  title="Enviar QR Code"
                  hint="PNG, JPEG ou WebP, até 1 MB. Opcional."
                  previewAlt="QR Code PIX cadastrado"
                  previewClassName="bg-white p-1"
                />
              </div>
            </ConfigSection>
          ) : null}

          {type === "debit" ? (
            <ConfigSection title="Configuração do cartão de débito">
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="debit-operator">Operadora / maquininha</FieldLabel>
                <input
                  id="debit-operator"
                  className={INPUT_CLASS}
                  value={config.debitOperator}
                  onChange={(event) => update("debitOperator", event.target.value)}
                  maxLength={80}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="debit-fee">Taxa administrativa</FieldLabel>
                <NumberInput
                  id="debit-fee"
                  value={config.debitFee ?? 0}
                  onChange={(value) => update("debitFee", value > 0 ? value : null)}
                  prefix="R$"
                  allowEmpty
                  placeholder="Opcional"
                />
              </div>
            </ConfigSection>
          ) : null}

          {type === "credit" ? (
            <ConfigSection title="Configuração do cartão de crédito">
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="credit-operator">Operadora / maquininha</FieldLabel>
                <input
                  id="credit-operator"
                  className={INPUT_CLASS}
                  value={config.creditOperator}
                  onChange={(event) => update("creditOperator", event.target.value)}
                  maxLength={80}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="credit-fee">Taxa administrativa</FieldLabel>
                <NumberInput
                  id="credit-fee"
                  value={config.creditFee ?? 0}
                  onChange={(value) => update("creditFee", value > 0 ? value : null)}
                  prefix="R$"
                  allowEmpty
                  placeholder="Opcional"
                />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2.5 sm:col-span-2">
                <div>
                  <p className="text-sm font-medium">Permitir parcelamento</p>
                  <p className="text-xs text-muted-foreground">Habilita a escolha de parcelas no registro do pagamento.</p>
                </div>
                <Switch
                  checked={config.creditAllowInstallments}
                  onChange={(value) => {
                    update("creditAllowInstallments", value)
                    if (!value) update("creditMaxInstallments", null)
                  }}
                  aria-label="Permitir parcelamento"
                />
              </div>
              {config.creditAllowInstallments ? (
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <FieldLabel htmlFor="credit-max-installments">Máximo de parcelas</FieldLabel>
                  <NumberInput
                    id="credit-max-installments"
                    value={config.creditMaxInstallments ?? 0}
                    onChange={(value) => update("creditMaxInstallments", value > 0 ? Math.round(value) : null)}
                    min={1}
                    max={48}
                    step={1}
                    suffix="x"
                  />
                </div>
              ) : null}
            </ConfigSection>
          ) : null}

          {type === "boleto" ? (
            <ConfigSection title="Configuração do boleto">
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="boleto-issuer">Instituição emissora</FieldLabel>
                <input
                  id="boleto-issuer"
                  className={INPUT_CLASS}
                  value={config.boletoIssuer}
                  onChange={(event) => update("boletoIssuer", event.target.value)}
                  maxLength={120}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="boleto-due-days">Prazo padrão de vencimento</FieldLabel>
                <NumberInput
                  id="boleto-due-days"
                  value={config.boletoDueDays ?? 0}
                  onChange={(value) => update("boletoDueDays", value > 0 ? Math.round(value) : null)}
                  min={1}
                  max={365}
                  step={1}
                  suffix="dias"
                  allowEmpty
                  placeholder="Opcional"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="boleto-fee">Taxa de emissão</FieldLabel>
                <NumberInput
                  id="boleto-fee"
                  value={config.boletoFee ?? 0}
                  onChange={(value) => update("boletoFee", value > 0 ? value : null)}
                  prefix="R$"
                  allowEmpty
                  placeholder="Opcional"
                />
              </div>
            </ConfigSection>
          ) : null}

          {type === "transfer" ? (
            <ConfigSection title="Configuração da transferência">
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="transfer-holder">Titular</FieldLabel>
                <input
                  id="transfer-holder"
                  className={INPUT_CLASS}
                  value={config.transferHolder}
                  onChange={(event) => update("transferHolder", event.target.value)}
                  maxLength={120}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="transfer-document">CPF ou CNPJ</FieldLabel>
                <input
                  id="transfer-document"
                  className={INPUT_CLASS}
                  value={config.transferDocument}
                  onChange={(event) => update("transferDocument", event.target.value)}
                  maxLength={20}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="transfer-bank">Banco</FieldLabel>
                <input
                  id="transfer-bank"
                  className={INPUT_CLASS}
                  value={config.transferBank}
                  onChange={(event) => update("transferBank", event.target.value)}
                  maxLength={80}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="transfer-account-type">Tipo de conta</FieldLabel>
                <SelectField
                  id="transfer-account-type"
                  value={config.transferAccountType}
                  onChange={(value) => update("transferAccountType", value as PaymentMethodConfig["transferAccountType"])}
                  options={TRANSFER_ACCOUNT_TYPES.map((value) => ({ value, label: TRANSFER_ACCOUNT_TYPE_LABELS[value] }))}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="transfer-agency">Agência</FieldLabel>
                <input
                  id="transfer-agency"
                  className={INPUT_CLASS}
                  value={config.transferAgency}
                  onChange={(event) => update("transferAgency", event.target.value)}
                  maxLength={20}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="transfer-account">Conta</FieldLabel>
                <input
                  id="transfer-account"
                  className={INPUT_CLASS}
                  value={config.transferAccount}
                  onChange={(event) => update("transferAccount", event.target.value)}
                  maxLength={30}
                />
              </div>
            </ConfigSection>
          ) : null}

          {type === "other" ? (
            <ConfigSection title="Configuração de outros">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <FieldLabel htmlFor="other-description">Descrição</FieldLabel>
                <input
                  id="other-description"
                  className={INPUT_CLASS}
                  value={config.otherDescription}
                  onChange={(event) => update("otherDescription", event.target.value)}
                  maxLength={200}
                />
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="text-sm font-medium text-foreground/90">Instruções</span>
                <TextArea
                  id="other-instructions"
                  value={config.otherInstructions}
                  onChange={(value) => update("otherInstructions", value)}
                  maxLength={600}
                  placeholder="Instruções opcionais para recebimento"
                />
              </div>
            </ConfigSection>
          ) : null}

          <ConfigSection title="Disponibilidade">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2.5">
              <div>
                <p className="text-sm font-medium">Ativo</p>
                <p className="text-xs text-muted-foreground">Disponível para novos recebimentos.</p>
              </div>
              <Switch
                checked={isActive}
                onChange={(value) => {
                  setIsActive(value)
                  if (!value) setIsDefault(false)
                }}
                aria-label="Forma de pagamento ativa"
              />
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2.5">
              <div>
                <p className="text-sm font-medium">Definir como padrão</p>
                <p className="text-xs text-muted-foreground">Sugerida primeiro para este tipo de pagamento.</p>
              </div>
              <Switch checked={isDefault && isActive} onChange={setIsDefault} disabled={!isActive} aria-label="Definir como padrão" />
            </div>
          </ConfigSection>

          {error ? (
            <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
            <Button type="button" variant="outline" size="lg" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" size="lg" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />}
              {saving ? "Salvando..." : "Salvar forma de pagamento"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
