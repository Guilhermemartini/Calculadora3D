"use client"

import { moveCatalogCategory, setCatalogCategoryStatus } from "@/app/actions/catalog"
import { CategoryGlyph } from "@/components/catalog/catalog-icon"
import { CatalogModal } from "@/components/catalog/catalog-modal"
import { CategoryFormDialog } from "@/components/catalog/category-form-dialog"
import { Button } from "@/components/ui/button"
import {
  CATALOG_STATUS_LABELS,
  catalogCategoryPath,
  catalogImageUrl,
  catalogPriceLabel,
  catalogSummary,
  type CatalogCategory,
  type CatalogProduct,
} from "@/lib/catalog"
import { cn } from "@/lib/utils"
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  CircleSlash,
  Copy,
  Ellipsis,
  ExternalLink,
  Eye,
  Link2,
  Pencil,
  Plus,
  Power,
  Search,
  Share2,
  Tags,
  X,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState, useTransition } from "react"

const INPUT_CLASS =
  "h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none transition-colors focus:ring-3 focus:ring-ring/40"
const BADGE_BASE = "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap"
const STATUS_BADGE: Record<string, string> = {
  active: `${BADGE_BASE} border-status-done/30 bg-status-done/15 text-status-done`,
  inactive: `${BADGE_BASE} border-border bg-muted text-muted-foreground`,
}
const ICON_BUTTON =
  "flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-40"

function CategoryThumb({ category, size = "size-10" }: { category: CatalogCategory; size?: string }) {
  const image = catalogImageUrl(category.imagePath)
  return (
    <span className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-background text-primary", size)}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- imagem privada do catálogo
        <img src={image} alt="" className="size-full object-cover" />
      ) : (
        <CategoryGlyph icon={category.icon} className="size-5" />
      )}
    </span>
  )
}

function StatCard({ icon: Icon, label, value, tone }: { icon: typeof Tags; label: string; value: number; tone?: string }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-border bg-card px-4 py-4">
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl bg-background", tone ?? "text-primary")}>
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs text-muted-foreground">{label}</p>
        <p className="text-xl font-semibold leading-tight">{value}</p>
      </div>
    </div>
  )
}

function RowMenu({
  category,
  publicReady,
  catalogPublished,
  catalogSlug,
  onView,
  onEdit,
  onLinked,
  onToggleStatus,
  busy,
  disabledReason,
}: {
  category: CatalogCategory
  publicReady: boolean
  catalogPublished: boolean
  catalogSlug: string
  onView: () => void
  onEdit: () => void
  onLinked: () => void
  onToggleStatus: () => void
  busy: boolean
  disabledReason: string
}) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState("")
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handleClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false)
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", handleClick)
    document.addEventListener("keydown", handleKey)
    return () => {
      document.removeEventListener("mousedown", handleClick)
      document.removeEventListener("keydown", handleKey)
    }
  }, [open])

  const canShare = publicReady && catalogPublished
  const publicUrl = `${window.location.origin}${catalogCategoryPath(catalogSlug, category.slug)}`

  async function copyLink() {
    if (!canShare) return
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopied("Link da categoria copiado com sucesso!")
      window.setTimeout(() => setCopied(""), 3000)
    } catch {
      setCopied("Não foi possível copiar o link.")
    }
  }

  function shareWhatsApp() {
    if (!canShare) return
    window.open(`https://wa.me/?text=${encodeURIComponent(`${category.name} — ${publicUrl}`)}`, "_blank", "noopener,noreferrer")
  }

  const items: { label: string; icon: typeof Eye; onClick: () => void; disabled?: boolean; title?: string }[] = [
    { label: "Visualizar", icon: Eye, onClick: onView },
    { label: "Editar", icon: Pencil, onClick: onEdit },
    { label: category.status === "active" ? "Inativar" : "Ativar", icon: Power, onClick: onToggleStatus },
    { label: "Consultar produtos vinculados", icon: Tags, onClick: onLinked },
    { label: "Copiar link da categoria", icon: Link2, onClick: () => void copyLink(), disabled: !canShare, title: canShare ? undefined : disabledReason },
    { label: "Compartilhar pelo WhatsApp", icon: Share2, onClick: shareWhatsApp, disabled: !canShare, title: canShare ? undefined : disabledReason },
    {
      label: "Ver no catálogo público",
      icon: ExternalLink,
      onClick: () => window.open(publicUrl, "_blank", "noopener,noreferrer"),
      disabled: !canShare,
      title: canShare ? undefined : disabledReason,
    },
  ]

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        className={ICON_BUTTON}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Ações de ${category.name}`}
        disabled={busy}
        onClick={() => setOpen((value) => !value)}
      >
        <Ellipsis className="size-4" />
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 top-9 z-30 w-60 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              disabled={item.disabled || busy}
              title={item.title}
              onClick={() => {
                setOpen(false)
                item.onClick()
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
            >
              <item.icon className="size-4 shrink-0 text-muted-foreground" />
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
      {copied ? (
        <span role="status" className="absolute right-0 top-10 z-40 w-max max-w-64 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-lg">
          {copied}
        </span>
      ) : null}
    </div>
  )
}

export function CategoriesPanel({
  initialCategories,
  products,
  catalog,
}: {
  initialCategories: CatalogCategory[]
  products: CatalogProduct[]
  catalog: { slug: string; published: boolean }
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [categories, setCategories] = useState(initialCategories)
  useEffect(() => setCategories(initialCategories), [initialCategories])

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [form, setForm] = useState<{ category: CatalogCategory | null } | null>(null)
  const [detail, setDetail] = useState<CatalogCategory | null>(null)
  const [linkedView, setLinkedView] = useState<CatalogCategory | null>(null)

  const indicators = useMemo(
    () => ({
      total: categories.length,
      active: categories.filter((category) => category.status === "active").length,
      inactive: categories.filter((category) => category.status === "inactive").length,
    }),
    [categories],
  )

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return categories.filter((category) => {
      if (term && !category.name.toLowerCase().includes(term)) return false
      if (statusFilter !== "all" && category.status !== statusFilter) return false
      return true
    })
  }, [categories, search, statusFilter])

  const hasFilters = Boolean(search) || statusFilter !== "all"
  const nextOrder = useMemo(() => categories.reduce((max, category) => Math.max(max, category.sortOrder), 0) + 1, [categories])

  function refresh() {
    startTransition(() => router.refresh())
  }

  async function runToggleStatus(category: CatalogCategory) {
    setBusyId(category.id)
    setError("")
    try {
      const nextStatus = category.status === "active" ? "inactive" : "active"
      await setCatalogCategoryStatus(category.id, nextStatus)
      setNotice(nextStatus === "active" ? "Categoria ativada." : "Categoria inativada. Os vínculos existentes foram preservados.")
      refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível atualizar a categoria.")
    } finally {
      setBusyId(null)
    }
  }

  async function runMove(category: CatalogCategory, direction: "up" | "down") {
    setBusyId(category.id)
    setError("")
    try {
      await moveCatalogCategory(category.id, direction)
      refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível alterar a ordem.")
    } finally {
      setBusyId(null)
    }
  }

  const disabledReason = !catalog.published
    ? "Publique o catálogo em Configurações do catálogo para compartilhar links públicos."
    : "A categoria precisa estar ativa e possuir produtos publicados para ser compartilhada."

  return (
    <div className="flex flex-col gap-4">
      {notice ? (
        <div role="status" className="flex items-start justify-between gap-3 rounded-xl border border-status-done/30 bg-status-done/10 px-4 py-3 text-sm text-status-done">
          <span>{notice}</span>
          <button type="button" aria-label="Fechar aviso" onClick={() => setNotice("")} className="mt-0.5 rounded-md p-0.5 hover:bg-status-done/15">
            <X className="size-4" />
          </button>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>
      ) : null}

      <div className="grid grid-cols-3 gap-3">
        <StatCard icon={Tags} label="Total de categorias" value={indicators.total} />
        <StatCard icon={CheckCircle2} label="Categorias ativas" value={indicators.active} tone="text-status-done" />
        <StatCard icon={CircleSlash} label="Categorias inativas" value={indicators.inactive} tone="text-muted-foreground" />
      </div>

      <section className="rounded-2xl border border-border bg-card text-card-foreground">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">Categorias</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Organize e ordene as categorias exibidas no catálogo público.</p>
          </div>
          <Button type="button" className="h-10 px-4" onClick={() => setForm({ category: null })}>
            <Plus /> Cadastrar categoria
          </Button>
        </header>

        <div className="flex flex-col gap-3 border-b border-border px-5 py-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
              <input
                aria-label="Buscar por nome da categoria"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar por nome..."
                className={cn(INPUT_CLASS, "pl-9")}
              />
            </div>
            <select aria-label="Filtrar por status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={INPUT_CLASS}>
              <option value="all">Todos os status</option>
              <option value="active">Ativo</option>
              <option value="inactive">Inativo</option>
            </select>
          </div>
          {hasFilters ? (
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch("")
                  setStatusFilter("all")
                }}
              >
                Limpar filtros
              </Button>
            </div>
          ) : null}
        </div>

        {categories.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <Tags className="mx-auto size-6 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">Nenhuma categoria cadastrada.</p>
            <p className="mt-1 text-xs text-muted-foreground">Cadastre categorias para organizar os produtos do catálogo.</p>
            <Button type="button" size="lg" className="mt-4 h-10 px-4" onClick={() => setForm({ category: null })}>
              <Plus /> Cadastrar categoria
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium">Nenhuma categoria encontrada com os filtros aplicados.</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => {
                setSearch("")
                setStatusFilter("all")
              }}
            >
              Limpar filtros
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="px-5 py-2.5 font-medium">Ícone ou imagem</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Nome da categoria</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Produtos vinculados</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Produtos publicados</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Ordem</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((category, index) => {
                  const busy = busyId === category.id || isPending
                  return (
                    <tr key={category.id} className="border-b border-border last:border-b-0">
                      <td className="px-5 py-3">
                        <CategoryThumb category={category} />
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-medium">{category.name}</p>
                        <p className="text-xs text-muted-foreground">/catalogo/…/categoria/{category.slug}</p>
                      </td>
                      <td className="px-3 py-3">{category.productCount}</td>
                      <td className="px-3 py-3">{category.publishedProductCount}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="w-6 tabular-nums">{category.sortOrder}</span>
                          <button
                            type="button"
                            className={ICON_BUTTON}
                            title="Mover para cima"
                            aria-label={`Mover ${category.name} para cima`}
                            disabled={busy || index === 0}
                            onClick={() => void runMove(category, "up")}
                          >
                            <ArrowUp className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            className={ICON_BUTTON}
                            title="Mover para baixo"
                            aria-label={`Mover ${category.name} para baixo`}
                            disabled={busy || index === filtered.length - 1}
                            onClick={() => void runMove(category, "down")}
                          >
                            <ArrowDown className="size-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span className={STATUS_BADGE[category.status]}>{CATALOG_STATUS_LABELS[category.status]}</span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            className={ICON_BUTTON}
                            title="Editar"
                            aria-label={`Editar ${category.name}`}
                            onClick={() => setForm({ category })}
                          >
                            <Pencil className="size-4" />
                          </button>
                          <RowMenu
                            category={category}
                            publicReady={category.status === "active" && category.publishedProductCount > 0}
                            catalogPublished={catalog.published}
                            catalogSlug={catalog.slug}
                            onView={() => setDetail(category)}
                            onEdit={() => setForm({ category })}
                            onLinked={() => setLinkedView(category)}
                            onToggleStatus={() => void runToggleStatus(category)}
                            busy={busy}
                            disabledReason={disabledReason}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {form ? (
        <CategoryFormDialog
          category={form.category}
          nextOrder={nextOrder}
          onClose={() => setForm(null)}
          onSaved={(saved, created) => {
            setForm(null)
            setNotice(created ? "Categoria cadastrada com sucesso." : "Categoria atualizada com sucesso.")
            setCategories((current) => {
              const exists = current.some((category) => category.id === saved.id)
              const next = exists ? current.map((category) => (category.id === saved.id ? { ...category, ...saved, productCount: category.productCount, publishedProductCount: category.publishedProductCount } : category)) : [...current, saved]
              return next.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
            })
            refresh()
          }}
          onDeleted={(id) => {
            setForm(null)
            setNotice("Categoria excluída.")
            setCategories((current) => current.filter((category) => category.id !== id))
            refresh()
          }}
        />
      ) : null}

      {detail ? (
        <CatalogModal title={detail.name} description="Detalhes da categoria" onClose={() => setDetail(null)}>
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <CategoryThumb category={detail} size="size-14" />
              <div>
                <p className="font-medium">{detail.name}</p>
                <p className="text-xs text-muted-foreground">Identificador público: {detail.slug}</p>
              </div>
            </div>
            {detail.description ? <p className="text-sm leading-relaxed text-muted-foreground">{detail.description}</p> : null}
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {([
                ["Produtos vinculados", String(detail.productCount)],
                ["Produtos publicados", String(detail.publishedProductCount)],
                ["Ordem de apresentação", String(detail.sortOrder)],
                ["Status", CATALOG_STATUS_LABELS[detail.status]],
                ["Ícone", detail.icon ? detail.icon : "Nenhum"],
                ["Imagem", detail.imagePath ? "Imagem enviada" : "Nenhuma"],
              ] as [string, string][]).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3 rounded-xl bg-background px-3 py-2 text-sm">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-right font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDetail(null)}>Fechar</Button>
              <Button type="button" onClick={() => { setForm({ category: detail }); setDetail(null) }}>
                <Pencil /> Editar categoria
              </Button>
            </div>
          </div>
        </CatalogModal>
      ) : null}

      {linkedView ? (
        <CatalogModal
          title="Produtos vinculados"
          description={linkedView.name}
          onClose={() => setLinkedView(null)}
          widthClassName="max-w-xl"
        >
          {products.filter((product) => product.categoryId === linkedView.id).length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nenhum produto vinculado a esta categoria.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {products
                .filter((product) => product.categoryId === linkedView.id)
                .map((product) => {
                  const thumb = catalogImageUrl(
                    product.images.find((image) => image.isPrimary)?.pathname ?? product.images[0]?.pathname ?? null,
                  )
                  return (
                    <li key={product.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2.5 text-sm">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="size-10 shrink-0 overflow-hidden rounded-lg bg-muted">
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element -- imagem privada do catálogo
                            <img src={thumb} alt="" className="size-full object-cover" />
                          ) : null}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium">{product.name}</p>
                          <p className="text-xs text-muted-foreground">{product.sku}</p>
                        </div>
                      </div>
                      <div className="text-right text-xs">
                        <p className="font-medium">{catalogPriceLabel(product)}</p>
                        <p className="text-muted-foreground">
                          {product.status === "active" ? "Ativo" : "Inativo"} · {product.visibility === "public" ? "Público" : "Privado"}
                        </p>
                      </div>
                    </li>
                  )
                })}
            </ul>
          )}
        </CatalogModal>
      ) : null}
    </div>
  )
}
