"use client"

import { saveSupplier } from "@/app/actions/suppliers"
import { Field, Select, TextArea, TextInput } from "@/components/form-controls"
import { DialogShell } from "@/components/stock/dialog-shell"
import { PhoneInput } from "@/components/phone-input"
import { Button } from "@/components/ui/button"
import { formatTaxId } from "@/lib/company"
import {
  SUPPLIER_CATEGORIES,
  SUPPLIER_CATEGORY_LABELS,
  type StockStatus,
  type Supplier,
  type SupplierCategory,
} from "@/lib/stock"
import { cn } from "@/lib/utils"
import { Loader2, Save, Truck } from "lucide-react"
import { type FormEvent, useState } from "react"

export function SupplierFormDialog({
  supplier,
  onClose,
  onSaved,
}: {
  supplier: Supplier | null
  onClose: () => void
  onSaved: (saved: Supplier) => void
}) {
  const [name, setName] = useState(supplier?.name ?? "")
  const [legalName, setLegalName] = useState(supplier?.legalName ?? "")
  const [taxId, setTaxId] = useState(supplier?.taxId ?? "")
  const [phone, setPhone] = useState(supplier?.phone ?? "")
  const [whatsapp, setWhatsapp] = useState(supplier?.whatsapp ?? "")
  const [email, setEmail] = useState(supplier?.email ?? "")
  const [website, setWebsite] = useState(supplier?.website ?? "")
  const [categories, setCategories] = useState<SupplierCategory[]>(supplier?.categories ?? [])
  const [status, setStatus] = useState<StockStatus>(supplier?.status ?? "active")
  const [notes, setNotes] = useState(supplier?.notes ?? "")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  function toggleCategory(category: SupplierCategory) {
    setCategories((current) =>
      current.includes(category) ? current.filter((item) => item !== category) : [...current, category],
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    if (!name.trim()) return setError("Informe o nome do fornecedor.")
    if (!categories.length) return setError("Selecione ao menos uma categoria de fornecimento.")
    setSaving(true)
    try {
      const saved = await saveSupplier({
        id: supplier?.id ?? null, name, legalName, taxId, phone, whatsapp, email, website, categories, status, notes,
      })
      onSaved(saved)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar o fornecedor.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <DialogShell
      title={supplier ? "Editar fornecedor" : "Cadastrar fornecedor"}
      icon={Truck}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="outline" size="lg" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" form="supplier-form" size="lg" disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : <Save />}
            {saving ? "Salvando..." : "Salvar fornecedor"}
          </Button>
        </>
      }
    >
      <form id="supplier-form" onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <section className="rounded-2xl border border-border bg-card p-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Nome do fornecedor *" htmlFor="supplier-name" className="sm:col-span-2">
              <TextInput id="supplier-name" value={name} onChange={setName} />
            </Field>
            <Field label="Razão social" htmlFor="supplier-legal-name">
              <TextInput id="supplier-legal-name" value={legalName} onChange={setLegalName} />
            </Field>
            <Field label="CPF ou CNPJ" htmlFor="supplier-tax-id">
              <TextInput id="supplier-tax-id" value={taxId} onChange={(value) => setTaxId(formatTaxId(value))} />
            </Field>
            <Field label="Telefone" htmlFor="supplier-phone">
              <PhoneInput id="supplier-phone" value={phone} onValueChange={setPhone} />
            </Field>
            <Field label="WhatsApp" htmlFor="supplier-whatsapp">
              <PhoneInput id="supplier-whatsapp" value={whatsapp} onValueChange={setWhatsapp} />
            </Field>
            <Field label="E-mail" htmlFor="supplier-email">
              <TextInput id="supplier-email" type="email" value={email} onChange={setEmail} />
            </Field>
            <Field label="Site ou link da loja" htmlFor="supplier-website">
              <TextInput id="supplier-website" value={website} onChange={setWebsite} />
            </Field>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-4">
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-foreground/90">Categoria de fornecimento *</legend>
            <div className="flex flex-wrap gap-2">
              {SUPPLIER_CATEGORIES.map((category) => {
                const active = categories.includes(category)
                return (
                  <label
                    key={category}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors",
                      active ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:bg-muted",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="accent-[var(--primary)]"
                      checked={active}
                      onChange={() => toggleCategory(category)}
                    />
                    {SUPPLIER_CATEGORY_LABELS[category]}
                  </label>
                )
              })}
            </div>
          </fieldset>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Status *" htmlFor="supplier-status">
              <Select
                id="supplier-status"
                value={status}
                onChange={(value) => setStatus(value as StockStatus)}
                options={[
                  { value: "active", label: "Ativo" },
                  { value: "inactive", label: "Inativo" },
                ]}
              />
            </Field>
            <Field label="Observações" htmlFor="supplier-notes" className="sm:col-span-2">
              <TextArea id="supplier-notes" value={notes} onChange={setNotes} maxLength={600} />
            </Field>
          </div>
        </section>

        {error ? (
          <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </form>
    </DialogShell>
  )
}
