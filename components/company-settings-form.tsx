"use client"

import { saveCompanySettings } from "@/app/actions/company-settings"
import { ImageUploadField } from "@/components/image-upload-field"
import { PhoneInput } from "@/components/phone-input"
import { Button } from "@/components/ui/button"
import { BRAZILIAN_STATES, digitsOnly, formatCep, formatTaxId, isValidTaxId } from "@/lib/company"
import type { CompanyInfo } from "@/lib/quote-details"
import { Building2, ChevronDown, Loader2, MapPin, Phone, Save } from "lucide-react"
import { type FormEvent, useState } from "react"

const INPUT_CLASS =
  "h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none transition-colors focus:ring-3 focus:ring-ring/40"
const SELECT_CLASS = `${INPUT_CLASS} cursor-pointer appearance-none pr-9`

const LOGO_MAX_BYTES = 300 * 1024
const LOGO_TYPES = ["image/png", "image/jpeg"]

function Label({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-medium text-foreground/90">
      {children}
    </label>
  )
}

function BlockCard({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Building2
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 text-card-foreground">
      <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
        <Icon className="size-4 text-primary" />
        {title}
      </h2>
      {children}
    </section>
  )
}

export function CompanySettingsForm({ initialSettings }: { initialSettings: CompanyInfo }) {
  const [saved, setSaved] = useState<CompanyInfo>(initialSettings)
  const [settings, setSettings] = useState<CompanyInfo>(initialSettings)
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle")
  const [message, setMessage] = useState("")
  const [cepStatus, setCepStatus] = useState<"idle" | "loading" | "error">("idle")

  function update<K extends keyof CompanyInfo>(key: K, value: CompanyInfo[K]) {
    setSettings((current) => ({ ...current, [key]: value }))
    setStatus("idle")
    setMessage("")
  }

  async function lookupCep(value: string) {
    const formatted = formatCep(value)
    update("postalCode", formatted)
    const digits = digitsOnly(formatted)
    if (digits.length !== 8) {
      setCepStatus("idle")
      return
    }
    setCepStatus("loading")
    try {
      const response = await fetch(`/api/cep/${digits}`)
      if (!response.ok) {
        setCepStatus("error")
        return
      }
      const data = (await response.json()) as { street?: string; neighborhood?: string; city?: string; state?: string }
      setSettings((current) => ({
        ...current,
        street: data.street || current.street,
        neighborhood: data.neighborhood || current.neighborhood,
        city: data.city || current.city,
        state: data.state || current.state,
      }))
      setCepStatus("idle")
    } catch {
      setCepStatus("error")
    }
  }

  function handleCancel() {
    setSettings(saved)
    setStatus("idle")
    setMessage("")
    setCepStatus("idle")
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (digitsOnly(settings.taxId) && !isValidTaxId(settings.taxId)) {
      setStatus("error")
      setMessage("Informe um CPF ou CNPJ válido.")
      return
    }
    setStatus("saving")
    setMessage("")
    try {
      await saveCompanySettings(settings)
      setSaved(settings)
      setStatus("saved")
      setMessage("Configurações da empresa salvas.")
    } catch (error) {
      setStatus("error")
      setMessage(error instanceof Error ? error.message : "Não foi possível salvar os dados da empresa.")
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <BlockCard icon={Building2} title="Informações básicas">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[240px_1fr]">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-foreground/90">Logotipo</span>
            <ImageUploadField
              value={settings.logoData}
              onChange={(value) => update("logoData", value)}
              accept={LOGO_TYPES}
              maxBytes={LOGO_MAX_BYTES}
              title="Selecionar logotipo"
              hint="PNG ou JPEG, até 300 KB"
              previewAlt="Logotipo da empresa"
              previewClassName="w-full max-w-[180px] p-1"
              className="[&>label]:min-h-[128px]"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="companyName">Nome fantasia</Label>
              <input
                id="companyName"
                className={INPUT_CLASS}
                value={settings.companyName}
                onChange={(event) => update("companyName", event.target.value)}
                maxLength={120}
                placeholder="Como sua empresa é conhecida"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="legalName">Razão social</Label>
              <input
                id="legalName"
                className={INPUT_CLASS}
                value={settings.legalName}
                onChange={(event) => update("legalName", event.target.value)}
                maxLength={160}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="taxId">CPF ou CNPJ</Label>
              <input
                id="taxId"
                className={INPUT_CLASS}
                value={settings.taxId}
                onChange={(event) => update("taxId", formatTaxId(event.target.value))}
                inputMode="numeric"
                placeholder="Opcional"
              />
            </div>
          </div>
        </div>
      </BlockCard>

      <BlockCard icon={Phone} title="Contato">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="phone">Telefone</Label>
            <PhoneInput id="phone" value={settings.phone} onValueChange={(value) => update("phone", value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="whatsapp">WhatsApp</Label>
            <PhoneInput id="whatsapp" value={settings.whatsapp} onValueChange={(value) => update("whatsapp", value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">E-mail comercial</Label>
            <input
              id="email"
              type="email"
              className={INPUT_CLASS}
              value={settings.email}
              onChange={(event) => update("email", event.target.value)}
              maxLength={120}
              autoComplete="email"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="instagram">Instagram</Label>
            <input
              id="instagram"
              className={INPUT_CLASS}
              value={settings.instagram}
              onChange={(event) => update("instagram", event.target.value)}
              maxLength={60}
              placeholder="@perfil"
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="website">Site</Label>
            <input
              id="website"
              className={INPUT_CLASS}
              value={settings.website}
              onChange={(event) => update("website", event.target.value)}
              maxLength={200}
              placeholder="www.suaempresa.com.br"
            />
          </div>
        </div>
      </BlockCard>

      <BlockCard icon={MapPin} title="Endereço">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="postalCode">CEP</Label>
            <input
              id="postalCode"
              className={INPUT_CLASS}
              value={settings.postalCode}
              onChange={(event) => void lookupCep(event.target.value)}
              inputMode="numeric"
              placeholder="00000-000"
              autoComplete="postal-code"
            />
            {cepStatus === "loading" ? <p className="text-xs text-muted-foreground">Buscando endereço...</p> : null}
            {cepStatus === "error" ? (
              <p className="text-xs text-muted-foreground">Não foi possível localizar o CEP. Preencha manualmente.</p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-4">
            <Label htmlFor="street">Rua</Label>
            <input
              id="street"
              className={INPUT_CLASS}
              value={settings.street}
              onChange={(event) => update("street", event.target.value)}
              maxLength={160}
              autoComplete="address-line1"
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-1">
            <Label htmlFor="streetNumber">Número</Label>
            <input
              id="streetNumber"
              className={INPUT_CLASS}
              value={settings.streetNumber}
              onChange={(event) => update("streetNumber", event.target.value)}
              maxLength={20}
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="neighborhood">Bairro</Label>
            <input
              id="neighborhood"
              className={INPUT_CLASS}
              value={settings.neighborhood}
              onChange={(event) => update("neighborhood", event.target.value)}
              maxLength={100}
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="city">Cidade</Label>
            <input
              id="city"
              className={INPUT_CLASS}
              value={settings.city}
              onChange={(event) => update("city", event.target.value)}
              maxLength={100}
              autoComplete="address-level2"
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-1">
            <Label htmlFor="state">Estado</Label>
            <div className="relative flex items-center">
              <select
                id="state"
                className={SELECT_CLASS}
                value={settings.state}
                onChange={(event) => update("state", event.target.value)}
              >
                <option value="">Selecione</option>
                {BRAZILIAN_STATES.map((state) => (
                  <option key={state.value} value={state.value}>
                    {state.value} — {state.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted-foreground" />
            </div>
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-6">
            <Label htmlFor="addressComplement">Complemento</Label>
            <input
              id="addressComplement"
              className={INPUT_CLASS}
              value={settings.addressComplement}
              onChange={(event) => update("addressComplement", event.target.value)}
              maxLength={120}
            />
          </div>
        </div>
      </BlockCard>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card px-5 py-4">
        <Button type="button" variant="outline" size="lg" onClick={handleCancel} disabled={status === "saving"}>
          Cancelar
        </Button>
        <Button type="submit" size="lg" disabled={status === "saving"} className="min-w-[180px]">
          {status === "saving" ? <Loader2 className="animate-spin" /> : <Save />}
          {status === "saving" ? "Salvando..." : "Salvar configurações"}
        </Button>
        {message ? (
          <p
            role={status === "error" ? "alert" : "status"}
            className={status === "error" ? "text-sm text-destructive" : "text-sm text-muted-foreground"}
          >
            {message}
          </p>
        ) : null}
      </div>
    </form>
  )
}
