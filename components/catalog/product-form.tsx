"use client"

import { saveCatalogCategory, saveCatalogProduct } from "@/app/actions/catalog"
import { CatalogImageField } from "@/components/catalog/catalog-image-field"
import { ProductImageManager, type ProductImageDraft } from "@/components/catalog/product-image-manager"
import { RichTextEditor } from "@/components/catalog/rich-text-editor"
import { Field, Select, Switch } from "@/components/form-controls"
import { Button } from "@/components/ui/button"
import {
  CATALOG_AVAILABILITIES,
  CATALOG_AVAILABILITY_LABELS,
  CATALOG_DAY_TYPES,
  CATALOG_DAY_TYPE_LABELS,
  CATALOG_STATUSES,
  CATALOG_STATUS_LABELS,
  CATALOG_VISIBILITIES,
  CATALOG_VISIBILITY_LABELS,
  catalogDescriptionText,
  type CatalogAvailability,
  type CatalogCategory,
  type CatalogDayType,
  type CatalogProduct,
  type CatalogStatus,
  type CatalogVisibility,
} from "@/lib/catalog"
import { cn } from "@/lib/utils"
import { ArrowLeft, CalendarClock, CircleDollarSign, Images, Info, Plus, Save, Settings2, X } from "lucide-react"
import { useRouter } from "next/navigation"
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react"

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50"

function Section({ icon, title, description, children }: { icon: ReactNode; title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card text-card-foreground">
      <header className="border-b border-border px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="text-primary">{icon}</span>
          <h2 className="text-base font-semibold">{title}</h2>
        </div>
        {description ? <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p> : null}
      </header>
      <div className="flex flex-col gap-4 px-5 py-5">{children}</div>
    </section>
  )
}

function parseMoneyText(raw: string): { value: number | null; invalid: boolean } {
  const trimmed = raw.trim()
  if (!trimmed) return { value: null, invalid: false }
  const normalized = trimmed.replace(",", ".")
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return { value: null, invalid: true }
  const parsed = Number(normalized)
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1_000_000_000) return { value: null, invalid: true }
  return { value: Math.round(parsed * 100) / 100, invalid: false }
}

function moneyToText(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return ""
  return value.toFixed(2).replace(".", ",")
}

function MoneyInput({
  id,
  value,
  onChange,
  placeholder = "R$ 0,00",
  disabled,
  ariaLabel,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  ariaLabel?: string
}) {
  return (
    <div className="relative flex items-center">
      <span className="pointer-events-none absolute left-3 text-sm text-muted-foreground">R$</span>
      <input
        id={id}
        aria-label={ariaLabel}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value.replace(/[^\d.,]/g, ""))}
        className={cn(INPUT_CLASS, "pl-9")}
      />
    </div>
  )
}

function QuickCategoryDialog({
  nextOrder,
  onClose,
  onCreated,
}: {
  nextOrder: number
  onClose: () => void
  onCreated: (category: CatalogCategory) => void
}) {
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  async function submit() {
    setError("")
    if (!name.trim()) {
      setError("Informe o nome da categoria.")
      return
    }
    setSaving(true)
    try {
      const created = await saveCatalogCategory({
        id: null,
        name: name.trim(),
        description,
        icon: null,
        imagePath: null,
        sortOrder: nextOrder,
        status: "active",
      })
      onCreated(created)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível criar a categoria.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/50 p-4 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="quick-category-title">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="quick-category-title" className="text-base font-semibold">Nova categoria</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">A categoria é criada sem perder o que você já preencheu no produto.</p>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-4 flex flex-col gap-3">
          <Field label="Nome da categoria *" htmlFor="quick-category-name">
            <input
              id="quick-category-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Decoração"
              className={INPUT_CLASS}
              maxLength={80}
              autoFocus
            />
          </Field>
          <Field label="Descrição" htmlFor="quick-category-description">
            <textarea
              id="quick-category-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              maxLength={400}
              className={cn(INPUT_CLASS, "h-auto min-h-16 resize-y py-2 leading-relaxed")}
            />
          </Field>
          {error ? <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="button" onClick={() => void submit()} disabled={saving}>{saving ? "Salvando..." : "Criar categoria"}</Button>
        </div>
      </div>
    </div>
  )
}

function ConfirmImportDialog({
  productionCost,
  salePrice,
  consultPrice,
  busy,
  onCancel,
  onConfirm,
}: {
  productionCost: number | null
  salePrice: number | null
  consultPrice: boolean
  busy: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/50 p-4 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="confirm-import-title">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-xl">
        <h2 id="confirm-import-title" className="text-base font-semibold">Confirmar cadastro do produto</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Os valores calculados serão salvos como valores do produto no catálogo. Nenhuma venda ou baixa de estoque é gerada.
        </p>
        <dl className="mt-4 flex flex-col gap-2 text-sm">
          <div className="flex justify-between gap-3 rounded-xl bg-background px-3 py-2">
            <dt className="text-muted-foreground">Custo de produção</dt>
            <dd className="font-medium">{productionCost !== null ? `R$ ${moneyToText(productionCost)}` : "Não informado"}</dd>
          </div>
          <div className="flex justify-between gap-3 rounded-xl bg-background px-3 py-2">
            <dt className="text-muted-foreground">Preço de venda</dt>
            <dd className="font-medium">{consultPrice ? "Consultar preço" : salePrice !== null ? `R$ ${moneyToText(salePrice)}` : "Não informado"}</dd>
          </div>
        </dl>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Revisar</Button>
          <Button type="button" onClick={onConfirm} disabled={busy}>
            <Save />
            {busy ? "Salvando..." : "Confirmar e salvar"}
          </Button>
        </div>
      </div>
    </div>
  )
}

export function ProductForm({
  product,
  initialCategories,
  initialCost = null,
  initialPrice = null,
  importedFromCalculator = false,
}: {
  product?: CatalogProduct
  initialCategories: CatalogCategory[]
  initialCost?: number | null
  initialPrice?: number | null
  importedFromCalculator?: boolean
}) {
  const router = useRouter()
  const isEditing = Boolean(product)
  const [categories, setCategories] = useState<CatalogCategory[]>(initialCategories)
  const [quickCategoryOpen, setQuickCategoryOpen] = useState(false)

  const [name, setName] = useState(product?.name ?? "")
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? "")
  const [description, setDescription] = useState(product?.description ?? "")
  const [productionCost, setProductionCost] = useState(
    product ? moneyToText(product.productionCost) : moneyToText(initialCost),
  )
  const [salePrice, setSalePrice] = useState(product ? moneyToText(product.salePrice) : moneyToText(initialPrice))
  const [consultPrice, setConsultPrice] = useState(product?.consultPrice ?? false)
  const [availability, setAvailability] = useState<CatalogAvailability>(product?.availability ?? "ready")
  const [stockQuantity, setStockQuantity] = useState(product ? String(product.stockQuantity) : "0")
  const [productionDays, setProductionDays] = useState(product?.productionDays != null ? String(product.productionDays) : "")
  const [productionDaysType, setProductionDaysType] = useState<CatalogDayType>(product?.productionDaysType ?? "business")
  const [customizable, setCustomizable] = useState(product?.customizable ?? false)
  const [featured, setFeatured] = useState(product?.featured ?? false)
  const [visibility, setVisibility] = useState<CatalogVisibility>(product?.visibility ?? "private")
  const [status, setStatus] = useState<CatalogStatus>(product?.status ?? "active")
  const [images, setImages] = useState<ProductImageDraft[]>(
    (product?.images ?? []).map((image) => ({ id: image.id, pathname: image.pathname, isPrimary: image.isPrimary })),
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [confirmOpen, setConfirmOpen] = useState(false)
  const savedRef = useRef(false)

  const snapshot = useMemo(
    () =>
      JSON.stringify({
        name, categoryId, description, productionCost, salePrice, consultPrice, availability, stockQuantity,
        productionDays, productionDaysType, customizable, featured, visibility, status,
        images: images.map((image) => ({ pathname: image.pathname, isPrimary: image.isPrimary })),
      }),
    [
      name, categoryId, description, productionCost, salePrice, consultPrice, availability, stockQuantity,
      productionDays, productionDaysType, customizable, featured, visibility, status, images,
    ],
  )
  const initialSnapshot = useRef(snapshot)
  const dirty = snapshot !== initialSnapshot.current

  useEffect(() => {
    if (!dirty || savedRef.current) return
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const anchor = (event.target as HTMLElement | null)?.closest("a[href]") as HTMLAnchorElement | null
      if (!anchor) return
      const href = anchor.getAttribute("href") ?? ""
      if (!href || href.startsWith("#") || anchor.target === "_blank") return
      if (!window.confirm("Você tem alterações não salvas neste produto. Deseja sair mesmo assim?")) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    document.addEventListener("click", handleClick, true)
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload)
      document.removeEventListener("click", handleClick, true)
    }
  }, [dirty])

  const nextOrder = useMemo(
    () => categories.reduce((max, category) => Math.max(max, category.sortOrder), 0) + 1,
    [categories],
  )

  const categoryOptions = useMemo(() => {
    const options = [{ value: "", label: "Selecione uma categoria" }]
    for (const category of categories) {
      const isCurrent = category.id === product?.categoryId
      if (category.status !== "active" && !isCurrent) continue
      options.push({ value: category.id, label: category.status === "active" ? category.name : `${category.name} (inativa)` })
    }
    return options
  }, [categories, product?.categoryId])

  const selectedCategory = categories.find((category) => category.id === categoryId)

  function goBack() {
    if (dirty && !savedRef.current && !window.confirm("Você tem alterações não salvas neste produto. Deseja descartar e sair?")) return
    savedRef.current = true
    router.push("/catalogo/produtos")
  }

  async function persist() {
    setError("")
    const cost = parseMoneyText(productionCost)
    const price = parseMoneyText(salePrice)
    if (!name.trim()) return fail("Informe o nome do produto.")
    if (!categoryId) return fail("Selecione uma categoria.")
    if (!catalogDescriptionText(description)) return fail("Informe a descrição do produto.")
    if (cost.invalid) return fail("Informe um custo de produção válido.")
    if (!consultPrice && (price.invalid || price.value === null || price.value <= 0)) {
      return fail("Informe um preço de venda válido ou habilite Consultar preço.")
    }
    if (consultPrice && price.invalid) return fail("Informe um preço de venda válido.")
    let stock = 0
    let days: number | null = null
    if (availability === "ready") {
      if (!/^\d+$/.test(stockQuantity.trim()) || Number(stockQuantity) > 1_000_000_000) {
        return fail("Informe uma quantidade disponível inteira, igual ou maior que zero.")
      }
      stock = Number(stockQuantity)
    } else {
      if (!/^\d+$/.test(productionDays.trim()) || Number(productionDays) < 1 || Number(productionDays) > 3_650) {
        return fail("Informe o prazo estimado de produção em dias.")
      }
      days = Number(productionDays)
    }
    if (visibility === "public" && images.length === 0) {
      return fail("Adicione uma imagem principal para publicar o produto.")
    }
    if (visibility === "public" && selectedCategory && selectedCategory.status !== "active") {
      return fail("Produtos de categorias inativas não podem ser publicados. Ative a categoria ou mantenha o produto privado.")
    }

    setSaving(true)
    try {
      const result = await saveCatalogProduct({
        id: product?.id ?? null,
        name: name.trim(),
        categoryId,
        description,
        productionCost: cost.value,
        salePrice: price.value,
        consultPrice,
        availability,
        stockQuantity: stock,
        productionDays: days,
        productionDaysType,
        customizable,
        featured,
        visibility,
        status,
        images: images.map((image) => ({ pathname: image.pathname, isPrimary: image.isPrimary })),
      })
      savedRef.current = true
      router.push(`/catalogo/produtos?salvo=${isEditing ? "atualizado" : "criado"}${isEditing ? `&id=${result.id}` : ""}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar o produto.")
      setConfirmOpen(false)
    } finally {
      setSaving(false)
    }
  }

  function fail(message: string) {
    setError(message)
    return undefined
  }

  async function handleSave() {
    if (saving) return
    setError("")
    if (importedFromCalculator && !confirmOpen) {
      setConfirmOpen(true)
      return
    }
    await persist()
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Images className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-balance">{isEditing ? "Editar produto" : "Cadastrar produto"}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {isEditing ? "Atualize as informações do produto do seu catálogo." : "Adicione um novo produto ao seu catálogo."}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={goBack}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          <ArrowLeft className="size-4" /> Voltar
        </button>
      </div>

      {importedFromCalculator ? (
        <p className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-foreground">
          Valores importados da calculadora: custo de produção e preço de venda foram pré-preenchidos. Revise as informações comerciais e confirme antes de salvar.
        </p>
      ) : null}

      <Section icon={<Info className="size-4" />} title="Informações básicas">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome do produto *" htmlFor="product-name">
            <input
              id="product-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Chaveiro personalizado"
              maxLength={120}
              className={INPUT_CLASS}
            />
          </Field>
          <Field label="Categoria *" htmlFor="product-category" hint="Somente categorias ativas podem ser selecionadas em novos cadastros.">
            <div className="flex gap-2">
              <div className="min-w-0 flex-1">
                <Select id="product-category" value={categoryId} onChange={setCategoryId} options={categoryOptions} />
              </div>
              <button
                type="button"
                onClick={() => setQuickCategoryOpen(true)}
                title="Nova categoria"
                aria-label="Cadastrar nova categoria"
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
              >
                <Plus className="size-4" />
                Nova
              </button>
            </div>
          </Field>
          <Field label="Código do produto (SKU)" htmlFor="product-sku" hint="Gerado automaticamente e único dentro da sua conta.">
            <input
              id="product-sku"
              value={product?.sku ?? "Gerado automaticamente"}
              readOnly
              className={cn(INPUT_CLASS, "cursor-default bg-muted/50 text-muted-foreground")}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Descrição *" htmlFor="product-description" hint="Use negrito, itálico, listas e links para destacar materiais, tamanhos e personalizações.">
              <RichTextEditor value={description} onChange={setDescription} ariaLabel="Descrição do produto" disabled={saving} />
            </Field>
          </div>
        </div>
      </Section>

      <Section icon={<Images className="size-4" />} title="Imagens do produto" description="Envie múltiplas imagens, defina a principal e altere a ordem de exibição na vitrine.">
        <ProductImageManager value={images} onChange={setImages} disabled={saving} />
      </Section>

      <Section icon={<CircleDollarSign className="size-4" />} title="Precificação" description="O custo de produção é opcional e destinado exclusivamente ao gerenciamento interno.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Custo de produção" htmlFor="product-cost" hint="Nunca é apresentado ao cliente.">
            <MoneyInput id="product-cost" value={productionCost} onChange={setProductionCost} ariaLabel="Custo de produção" />
          </Field>
          <Field label={consultPrice ? "Preço de venda (opcional)" : "Preço de venda *"} htmlFor="product-price">
            <MoneyInput id="product-price" value={salePrice} onChange={setSalePrice} ariaLabel="Preço de venda" />
          </Field>
          <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background px-4 py-3 sm:col-span-2">
            <div>
              <p className="text-sm font-medium">Consultar preço</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                Exibe &quot;Consultar preço&quot; no catálogo público, dispensa o preço de venda e permite o contato pelo WhatsApp.
              </p>
            </div>
            <Switch checked={consultPrice} onChange={setConsultPrice} aria-label="Consultar preço" />
          </div>
        </div>
      </Section>

      <Section icon={<CalendarClock className="size-4" />} title="Disponibilidade">
        <fieldset className="flex flex-col gap-3">
          <legend className="sr-only">Disponibilidade</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {CATALOG_AVAILABILITIES.map((option) => (
              <label
                key={option}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium transition-colors",
                  availability === option ? "border-primary bg-primary/10" : "border-border bg-background hover:bg-muted",
                )}
              >
                <input
                  type="radio"
                  name="product-availability"
                  value={option}
                  checked={availability === option}
                  onChange={() => setAvailability(option)}
                  className="size-4 accent-primary"
                />
                {CATALOG_AVAILABILITY_LABELS[option]}
              </label>
            ))}
          </div>
        </fieldset>
        {availability === "ready" ? (
          <Field label="Quantidade disponível *" htmlFor="product-stock" hint="Somente números inteiros iguais ou superiores a zero. Com quantidade zero o produto fica Indisponível no catálogo público.">
            <input
              id="product-stock"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={stockQuantity}
              onChange={(event) => setStockQuantity(event.target.value.replace(/\D/g, "").slice(0, 9))}
              className={INPUT_CLASS}
            />
          </Field>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Prazo estimado de produção *" htmlFor="product-days">
              <input
                id="product-days"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={productionDays}
                onChange={(event) => setProductionDays(event.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="Ex.: 7"
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Contagem do prazo" htmlFor="product-days-type">
              <Select
                id="product-days-type"
                value={productionDaysType}
                onChange={setProductionDaysType}
                options={CATALOG_DAY_TYPES.map((type) => ({ value: type, label: CATALOG_DAY_TYPE_LABELS[type] }))}
              />
            </Field>
          </div>
        )}
      </Section>

      <Section icon={<Settings2 className="size-4" />} title="Configurações do produto">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background px-4 py-3">
            <div>
              <p className="text-sm font-medium">Permitir personalização</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Informa ao cliente que o produto pode ser personalizado.</p>
            </div>
            <Switch checked={customizable} onChange={setCustomizable} aria-label="Permitir personalização" />
          </div>
          <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background px-4 py-3">
            <div>
              <p className="text-sm font-medium">Produto em destaque</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Exibe o produto na seção de destaques do catálogo público.</p>
            </div>
            <Switch checked={featured} onChange={setFeatured} aria-label="Produto em destaque" />
          </div>
          <Field label="Visibilidade" htmlFor="product-visibility" hint="Produtos privados ficam disponíveis somente na área administrativa.">
            <Select
              id="product-visibility"
              value={visibility}
              onChange={setVisibility}
              options={CATALOG_VISIBILITIES.map((option) => ({ value: option, label: CATALOG_VISIBILITY_LABELS[option] }))}
            />
          </Field>
          <Field label="Status" htmlFor="product-status" hint="Produtos inativos não são apresentados publicamente.">
            <Select
              id="product-status"
              value={status}
              onChange={setStatus}
              options={CATALOG_STATUSES.map((option) => ({ value: option, label: CATALOG_STATUS_LABELS[option] }))}
            />
          </Field>
        </div>
        {visibility === "public" ? (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Para aparecer no catálogo público o produto precisa estar público, ativo, vinculado a uma categoria ativa, com imagem principal e o catálogo publicado.
          </p>
        ) : null}
      </Section>

      {error ? (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-background/95 py-3 backdrop-blur">
        <Button type="button" variant="outline" size="lg" className="h-10 px-4" onClick={goBack} disabled={saving}>
          Cancelar
        </Button>
        <Button type="button" size="lg" className="h-10 px-4" onClick={() => void handleSave()} disabled={saving}>
          <Save />
          {saving ? "Salvando..." : "Salvar produto"}
        </Button>
      </div>

      {quickCategoryOpen ? (
        <QuickCategoryDialog
          nextOrder={nextOrder}
          onClose={() => setQuickCategoryOpen(false)}
          onCreated={(created) => {
            setCategories((current) => [...current, created].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)))
            setCategoryId(created.id)
            setQuickCategoryOpen(false)
          }}
        />
      ) : null}

      {confirmOpen ? (
        <ConfirmImportDialog
          productionCost={parseMoneyText(productionCost).value}
          salePrice={parseMoneyText(salePrice).value}
          consultPrice={consultPrice}
          busy={saving}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => void persist()}
        />
      ) : null}
    </div>
  )
}
