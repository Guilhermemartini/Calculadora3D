"use client"

import { deleteCatalogCategory, saveCatalogCategory } from "@/app/actions/catalog"
import { CatalogImageField } from "@/components/catalog/catalog-image-field"
import { CategoryGlyph } from "@/components/catalog/catalog-icon"
import { CatalogModal } from "@/components/catalog/catalog-modal"
import { Field, Select } from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import {
  CATALOG_ICON_OPTIONS,
  CATALOG_STATUSES,
  CATALOG_STATUS_LABELS,
  type CatalogCategory,
  type CatalogStatus,
} from "@/lib/catalog"
import { cn } from "@/lib/utils"
import { Trash2 } from "lucide-react"
import { useState } from "react"

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50"

export function CategoryFormDialog({
  category,
  nextOrder,
  onClose,
  onSaved,
  onDeleted,
}: {
  category: CatalogCategory | null
  nextOrder: number
  onClose: () => void
  onSaved: (saved: CatalogCategory, created: boolean) => void
  onDeleted: (id: string) => void
}) {
  const [name, setName] = useState(category?.name ?? "")
  const [description, setDescription] = useState(category?.description ?? "")
  const [icon, setIcon] = useState(category?.icon ?? "")
  const [imagePath, setImagePath] = useState<string | null>(category?.imagePath ?? null)
  const [sortOrder, setSortOrder] = useState(String(category?.sortOrder ?? nextOrder))
  const [status, setStatus] = useState<CatalogStatus>(category?.status ?? "active")
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")

  async function submit() {
    if (saving) return
    setError("")
    if (!name.trim()) {
      setError("Informe o nome da categoria.")
      return
    }
    if (!/^\d+$/.test(sortOrder.trim())) {
      setError("Informe uma ordem de apresentação válida.")
      return
    }
    setSaving(true)
    try {
      const saved = await saveCatalogCategory({
        id: category?.id ?? null,
        name: name.trim(),
        description,
        icon: icon || null,
        imagePath,
        sortOrder: Number(sortOrder),
        status,
      })
      onSaved(saved, !category)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar a categoria.")
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!category || deleting) return
    if (!window.confirm(`Excluir a categoria "${category.name}"? Esta ação não pode ser desfeita.`)) return
    setDeleting(true)
    setError("")
    try {
      await deleteCatalogCategory(category.id)
      onDeleted(category.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível excluir a categoria.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <CatalogModal
      title={category ? "Editar categoria" : "Cadastrar categoria"}
      description="Organize os produtos do catálogo em categorias com ícone ou imagem e ordem de apresentação."
      onClose={onClose}
      widthClassName="max-w-xl"
    >
      <div className="flex flex-col gap-4">
        <Field label="Nome da categoria *" htmlFor="category-name">
          <input
            id="category-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            placeholder="Ex.: Decoração"
            className={INPUT_CLASS}
            autoFocus
          />
        </Field>
        <Field label="Descrição" htmlFor="category-description">
          <textarea
            id="category-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={400}
            rows={2}
            placeholder="Opcional · exibida na página da categoria no catálogo público"
            className={cn(INPUT_CLASS, "h-auto min-h-16 resize-y py-2 leading-relaxed")}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ícone" htmlFor="category-icon" hint="Escolha um ícone ou envie uma imagem ao lado.">
            <div className="flex items-center gap-2">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-primary">
                <CategoryGlyph icon={icon || null} className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <Select
                  id="category-icon"
                  value={icon}
                  onChange={setIcon}
                  options={[{ value: "", label: "Sem ícone" }, ...CATALOG_ICON_OPTIONS.map((option) => ({ value: option.value, label: option.label }))]}
                />
              </div>
            </div>
          </Field>
          <Field label="Imagem da categoria" htmlFor="category-image" hint="Opcional · JPG, PNG ou WebP até 5 MB.">
            <CatalogImageField
              value={imagePath}
              onChange={setImagePath}
              alt="Imagem da categoria"
              previewClassName="size-16"
              emptyLabel="Selecionar imagem"
              helper="JPG, PNG ou WebP até 5 MB"
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Ordem de apresentação *" htmlFor="category-order" hint="Menor valor aparece primeiro.">
            <input
              id="category-order"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value.replace(/\D/g, "").slice(0, 6))}
              className={INPUT_CLASS}
            />
          </Field>
          <Field label="Status *" htmlFor="category-status">
            <Select
              id="category-status"
              value={status}
              onChange={setStatus}
              options={CATALOG_STATUSES.map((option) => ({ value: option, label: CATALOG_STATUS_LABELS[option] }))}
            />
          </Field>
          <Field label="Identificador público" htmlFor="category-slug" hint={category ? "Preservado para manter os links funcionando." : "Gerado automaticamente."}>
            <input
              id="category-slug"
              value={category?.slug ?? "Gerado automaticamente"}
              readOnly
              className={cn(INPUT_CLASS, "cursor-default bg-muted/50 text-muted-foreground")}
            />
          </Field>
        </div>

        {category ? (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Categorias inativas e seus produtos ficam ocultos no catálogo público, mas os vínculos existentes são preservados.
          </p>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {category && category.productCount === 0 ? (
            <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => void remove()} disabled={saving || deleting}>
              <Trash2 /> {deleting ? "Excluindo..." : "Excluir categoria"}
            </Button>
          ) : category ? (
            <p className="text-xs text-muted-foreground">Categoria vinculada a produtos: preserve os vínculos antes de excluir.</p>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving || deleting}>Cancelar</Button>
            <Button type="button" onClick={() => void submit()} disabled={saving || deleting}>
              {saving ? "Salvando..." : "Salvar categoria"}
            </Button>
          </div>
        </div>
      </div>
    </CatalogModal>
  )
}
