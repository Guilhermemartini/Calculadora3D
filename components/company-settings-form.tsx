"use client"

import { saveCompanySettings } from "@/app/actions/company-settings"
import { Button } from "@/components/ui/button"
import type { CompanyInfo } from "@/lib/quote-details"
import { ImagePlus, Save } from "lucide-react"
import { type ChangeEvent, type FormEvent, useState } from "react"

const MAX_LOGO_BYTES = 300_000
const ACCEPTED_LOGO_TYPES = ["image/png", "image/jpeg"]
const INPUT_CLASS = "h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-3 focus:ring-ring/40"

export function CompanySettingsForm({ initialSettings }: { initialSettings: CompanyInfo }) {
  const [settings, setSettings] = useState(initialSettings)
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle")
  const [message, setMessage] = useState("")

  function update<K extends keyof CompanyInfo>(key: K, value: CompanyInfo[K]) {
    setSettings((current) => ({ ...current, [key]: value }))
    setStatus("idle")
  }

  function handleLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!ACCEPTED_LOGO_TYPES.includes(file.type)) {
      setMessage("Envie uma imagem PNG ou JPEG.")
      event.target.value = ""
      return
    }
    if (file.size > MAX_LOGO_BYTES) {
      setMessage("A logo deve ter no máximo 300 KB.")
      event.target.value = ""
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === "string") update("logoData", reader.result)
    }
    reader.readAsDataURL(file)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatus("saving")
    setMessage("")
    try {
      await saveCompanySettings(settings)
      setStatus("saved")
      setMessage("Dados da empresa salvos.")
    } catch (error) {
      setStatus("error")
      setMessage(error instanceof Error ? error.message : "Não foi possível salvar os dados da empresa.")
    }
  }

  return (
    <section aria-labelledby="company-settings-title" className="mb-6 rounded-2xl border border-border bg-card px-5 py-5 text-card-foreground shadow-sm">
      <div className="mb-1 flex items-center gap-2.5">
        <ImagePlus className="size-4 text-primary" />
        <h2 id="company-settings-title" className="text-base font-semibold">Dados da empresa no PDF</h2>
      </div>
      <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
        Estas informações aparecem no cabeçalho e no rodapé dos orçamentos em PDF. Campos vazios não são exibidos.
      </p>
      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="text-sm font-medium">Nome da empresa</span>
          <input className={INPUT_CLASS} value={settings.companyName} onChange={(event) => update("companyName", event.target.value)} maxLength={120} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">WhatsApp</span>
          <input type="tel" className={INPUT_CLASS} value={settings.whatsapp} onChange={(event) => update("whatsapp", event.target.value)} maxLength={30} placeholder="(00) 00000-0000" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Instagram</span>
          <input className={INPUT_CLASS} value={settings.instagram} onChange={(event) => update("instagram", event.target.value)} maxLength={60} placeholder="@seuperfil" />
        </label>
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="text-sm font-medium">E-mail</span>
          <input type="email" className={INPUT_CLASS} value={settings.email} onChange={(event) => update("email", event.target.value)} maxLength={120} />
        </label>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor="company-logo" className="text-sm font-medium">Logo (PNG ou JPEG, até 300 KB)</label>
          <div className="flex flex-wrap items-center gap-4">
            {settings.logoData ? (
              // eslint-disable-next-line @next/next/no-img-element -- logo é um data URL salvo pelo usuário
              <img src={settings.logoData} alt="Logo atual da empresa" className="h-14 max-w-[160px] rounded-lg border border-border bg-background object-contain p-1" />
            ) : (
              <span className="text-xs text-muted-foreground">Nenhuma logo cadastrada.</span>
            )}
            <input id="company-logo" type="file" accept="image/png,image/jpeg" onChange={handleLogo} className="h-10 w-full max-w-sm cursor-pointer rounded-xl border border-input bg-background px-3 py-2 text-sm sm:w-auto" />
            {settings.logoData ? <Button type="button" variant="ghost" size="sm" onClick={() => update("logoData", null)}>Remover logo</Button> : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={status === "saving"}>
            <Save />
            {status === "saving" ? "Salvando..." : "Salvar dados da empresa"}
          </Button>
          {message ? <p role={status === "error" ? "alert" : "status"} className={status === "error" ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{message}</p> : null}
        </div>
      </form>
    </section>
  )
}
