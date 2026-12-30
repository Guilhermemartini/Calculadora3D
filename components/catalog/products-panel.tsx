"use client"

import {
  duplicateCatalogProduct,
  setCatalogProductFeatured,
  setCatalogProductStatus,
  setCatalogProductVisibility,
} from "@/app/actions/catalog"
import { Button } from "@/components/ui/button"
import {
  AVAILABILITY_STATE_LABELS,
  CATALOG_STATUS_LABELS,
  CATALOG_VISIBILITY_LABELS,
  catalogImageUrl,
  catalogPriceLabel,
  catalogProductPath,
  catalogSummary,
  primaryProductImage,
  productAvailabilityState,
  productIsPubliclyVisible,
  productionLeadLabel,
  type CatalogCategory,
  type CatalogProduct,
} from "@/lib/catalog"
import { cn } from "@/lib/utils"
import {
  Boxes,
  CheckCircle2,
  CircleSlash,
  Copy,
  Ellipsis,
  ExternalLink,
  Eye,
  Globe2,
  Link2,
  Lock,
  Pencil,
  Plus,
  Power,
  Search,
  Share2,
  Star,
  X,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState, useTransition } from "react"

const INPUT_CLASS =
  "h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none transition-colors focus:ring-3 focus:ring-ring/40"
const BADGE_BASE = "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap"
const BADGE = {
  active: `${BADGE_BASE} border-status-done/30 bg-status-done/15 text-status-done`,
  inactive: `${BADGE_BASE} border-border bg-muted text-muted-foreground`,
  public: `${BADGE_BASE} border-primary/30 bg-primary/15 text-primary`,
  private: `${BADGE_BASE} border-border bg-muted text-muted-foreground`,
  available: `${BADGE_BASE} border-status-done/30 bg-status-done/15 text-status-done`,
  preorder: `${BADGE_BASE} border-status-total/30 bg-status-total/15 text-status-total`,
  unavailable: `${BADGE_BASE} border-destructive/30 bg-destructive/15 text-destructive`,
}
const ICON_BUTTON =
  "flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-40"

function availabilityBadge(product: CatalogProduct): { label: string; detail: string; className: string } {
  const state = productAvailabilityState(product)
  const detail =
    state === "available"
      ? `${product.stockQuantity} un.`
      : state === "preorder"
        ? productionLeadLabel(product.productionDays, product.productionDaysType)
        : ""
  return { label: AVAILABILITY_STATE_LABELS[state], detail, className: BADGE[state] }
}

function StatCard({ icon: Icon, label, value, tone }: { icon: typeof Boxes; label: string; value: number; tone?: string }) {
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

function ProductDetailsDialog({ product, onClose }: { product: CatalogProduct; onClose: () => void }) {
  const primary = catalogImageUrl(primaryProductImage(product.images))
  const state = productAvailabilityState(product)
  const rows: [string, string][] = [
    ["Código (SKU)", product.sku],
    ["Categoria", product.categoryName],
    ["Preço de venda", catalogPriceLabel(product)],
    ["Custo de produção (interno)", product.productionCost !== null ? `R$ ${product.productionCost.toFixed(2).replace(".", ",")}` : "—"],
    ["Disponibilidade", `${AVAILABILITY_STATE_LABELS[state]}${state === "available" ? ` · ${product.stockQuantity} un.` : state === "preorder" ? ` · ${productionLeadLabel(product.productionDays, product.productionDaysType)}` : ""}`],
    ["Visibilidade", CATALOG_VISIBILITY_LABELS[product.visibility]],
    ["Status", CATALOG_STATUS_LABELS[product.status]],
    ["Permitir personalização", product.customizable ? "Sim" : "Não"],
    ["Produto em destaque", product.featured ? "Sim" : "Não"],
    ["Imagens cadastradas", String(product.images.length)],
  ]
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/50 p-4 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="product-details-title">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="size-14 shrink-0 overflow-hidden rounded-xl bg-muted">
              {primary ? (
                // eslint-disable-next-line @next/next/no-img-element -- imagem privada do catálogo
                <img src={primary} alt={`Imagem principal de ${product.name}`} className="size-full object-cover" />
              ) : null}
            </div>
            <div className="min-w-0">
              <h2 id="product-details-title" className="truncate text-base font-semibold">{product.name}</h2>
              <p className="text-xs text-muted-foreground">{product.sku}</p>
            </div>
          </div>
          <button type="button" aria-label="Fechar" onClick={onClose} className={ICON_BUTTON}>
            <X className="size-4" />
          </button>
        </div>
        <dl className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 rounded-xl bg-background px-3 py-2 text-sm">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-3 rounded-xl bg-background px-3 py-3">
          <p className="mb-2 text-xs text-muted-foreground">Descrição</p>
          <div
            className="text-sm leading-relaxed [&_a]:text-primary [&_a]:underline [&_em]:italic [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_strong]:font-semibold [&_ul]:list-disc [&_ul]:pl-5"
            dangerouslySetInnerHTML={{ __html: product.description }}
          />
        </div>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Fechar</Button>
          <Button render={<Link href={`/catalogo/produtos/${product.id}/editar`} />} nativeButton={false}>
            <Pencil /> Editar produto
          </Button>
        </div>
      </div>
    </div>
  )
}

function RowMenu({
  product,
  publicReady,
  catalogPublished,
  catalogSlug,
  onView,
  onAction,
  busy,
  disabledReason,
}: {
  product: CatalogProduct
  publicReady: boolean
  catalogPublished: boolean
  catalogSlug: string
  onView: () => void
  onAction: (action: "duplicate" | "toggle-status" | "toggle-visibility" | "toggle-featured", product: CatalogProduct) => void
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
  const publicUrl = `${window.location.origin}${catalogProductPath(catalogSlug, product.slug)}`

  async function copyLink() {
    if (!canShare) return
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopied("Link do produto copiado com sucesso!")
      window.setTimeout(() => setCopied(""), 3000)
    } catch {
      setCopied("Não foi possível copiar o link.")
    }
  }

  function shareWhatsApp() {
    if (!canShare) return
    const message = `${product.name} — ${catalogPriceLabel(product)}\n${publicUrl}`
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer")
  }

  const items: { label: string; icon: typeof Eye; onClick: () => void; disabled?: boolean; title?: string }[] = [
    { label: "Visualizar", icon: Eye, onClick: onView },
    { label: "Editar", icon: Pencil, onClick: () => (window.location.href = `/catalogo/produtos/${product.id}/editar`) },
    { label: "Duplicar", icon: Copy, onClick: () => onAction("duplicate", product) },
    {
      label: product.status === "active" ? "Inativar" : "Ativar",
      icon: Power,
      onClick: () => onAction("toggle-status", product),
    },
    {
      label: product.visibility === "public" ? "Tornar privado" : "Tornar público",
      icon: product.visibility === "public" ? Lock : Globe2,
      onClick: () => onAction("toggle-visibility", product),
    },
    {
      label: product.featured ? "Remover dos destaques" : "Adicionar aos destaques",
      icon: Star,
      onClick: () => onAction("toggle-featured", product),
    },
    { label: "Copiar link do produto", icon: Link2, onClick: () => void copyLink(), disabled: !canShare, title: canShare ? undefined : disabledReason },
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
        aria-label={`Ações de ${product.name}`}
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

export function ProductsPanel({
  initialProducts,
  categories,
  catalog,
  saved,
}: {
  initialProducts: CatalogProduct[]
  categories: CatalogCategory[]
  catalog: { slug: string; published: boolean }
  saved?: string | null
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [products, setProducts] = useState(initialProducts)
  useEffect(() => setProducts(initialProducts), [initialProducts])

  const [search, setSearch] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [availabilityFilter, setAvailabilityFilter] = useState("all")
  const [visibilityFilter, setVisibilityFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [perPage, setPerPage] = useState(10)
  const [page, setPage] = useState(1)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState(
    saved === "criado"
      ? "Produto cadastrado com sucesso."
      : saved === "atualizado"
        ? "Produto atualizado com sucesso."
        : "",
  )
  const [detail, setDetail] = useState<CatalogProduct | null>(null)

  const indicators = useMemo(
    () => ({
      total: products.length,
      active: products.filter((product) => product.status === "active").length,
      inactive: products.filter((product) => product.status === "inactive").length,
      featured: products.filter((product) => product.featured).length,
    }),
    [products],
  )

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return products.filter((product) => {
      if (term && !product.name.toLowerCase().includes(term) && !product.sku.toLowerCase().includes(term)) return false
      if (categoryFilter !== "all" && product.categoryId !== categoryFilter) return false
      if (availabilityFilter !== "all" && productAvailabilityState(product) !== availabilityFilter) return false
      if (visibilityFilter !== "all" && product.visibility !== visibilityFilter) return false
      if (statusFilter !== "all" && product.status !== statusFilter) return false
      return true
    })
  }, [products, search, categoryFilter, availabilityFilter, visibilityFilter, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage))
  const currentPage = Math.min(page, totalPages)
  const pageItems = filtered.slice((currentPage - 1) * perPage, currentPage * perPage)
  const hasFilters = Boolean(search) || categoryFilter !== "all" || availabilityFilter !== "all" || visibilityFilter !== "all" || statusFilter !== "all"

  function clearFilters() {
    setSearch("")
    setCategoryFilter("all")
    setAvailabilityFilter("all")
    setVisibilityFilter("all")
    setStatusFilter("all")
    setPage(1)
  }

  async function runAction(action: "duplicate" | "toggle-status" | "toggle-visibility" | "toggle-featured", product: CatalogProduct) {
    setBusyId(product.id)
    setError("")
    try {
      if (action === "duplicate") {
        await duplicateCatalogProduct(product.id)
        setNotice("Produto duplicado com novo código e visibilidade privada.")
      } else if (action === "toggle-status") {
        await setCatalogProductStatus(product.id, product.status === "active" ? "inactive" : "active")
        setNotice(product.status === "active" ? "Produto inativado." : "Produto ativado.")
      } else if (action === "toggle-visibility") {
        await setCatalogProductVisibility(product.id, product.visibility === "public" ? "private" : "public")
        setNotice(product.visibility === "public" ? "Produto agora é privado." : "Produto agora é público.")
      } else {
        await setCatalogProductFeatured(product.id, !product.featured)
        setNotice(product.featured ? "Produto removido dos destaques." : "Produto adicionado aos destaques.")
      }
      startTransition(() => router.refresh())
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível concluir a ação.")
    } finally {
      setBusyId(null)
    }
  }

  const disabledReason = !catalog.published
    ? "Publique o catálogo em Configurações do catálogo para compartilhar links públicos."
    : "O produto precisa estar público, ativo e em categoria ativa para ser compartilhado."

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

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Boxes} label="Total de produtos" value={indicators.total} />
        <StatCard icon={CheckCircle2} label="Produtos ativos" value={indicators.active} tone="text-status-done" />
        <StatCard icon={CircleSlash} label="Produtos inativos" value={indicators.inactive} tone="text-muted-foreground" />
        <StatCard icon={Star} label="Produtos em destaque" value={indicators.featured} tone="text-status-today" />
      </div>

      <section className="rounded-2xl border border-border bg-card text-card-foreground">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">Produtos</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Gerencie os produtos do seu catálogo. Esta tela é exclusiva para uso administrativo.</p>
          </div>
          <Button render={<Link href="/catalogo/produtos/novo" />} nativeButton={false} className="h-10 px-4">
            <Plus /> Cadastrar produto
          </Button>
        </header>

        <div className="flex flex-col gap-3 border-b border-border px-5 py-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
            <div className="relative flex items-center xl:col-span-1">
              <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
              <input
                aria-label="Buscar por nome ou código do produto"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPage(1)
                }}
                placeholder="Buscar por nome ou código..."
                className={cn(INPUT_CLASS, "pl-9")}
              />
            </div>
            <select aria-label="Filtrar por categoria" value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(1) }} className={INPUT_CLASS}>
              <option value="all">Todas as categorias</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
            <select aria-label="Filtrar por disponibilidade" value={availabilityFilter} onChange={(event) => { setAvailabilityFilter(event.target.value); setPage(1) }} className={INPUT_CLASS}>
              <option value="all">Todas as disponibilidades</option>
              <option value="available">Pronta entrega</option>
              <option value="preorder">Sob encomenda</option>
              <option value="unavailable">Indisponível</option>
            </select>
            <select aria-label="Filtrar por visibilidade" value={visibilityFilter} onChange={(event) => { setVisibilityFilter(event.target.value); setPage(1) }} className={INPUT_CLASS}>
              <option value="all">Todas as visibilidades</option>
              <option value="public">Público</option>
              <option value="private">Privado</option>
            </select>
            <select aria-label="Filtrar por status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1) }} className={INPUT_CLASS}>
              <option value="all">Todos os status</option>
              <option value="active">Ativo</option>
              <option value="inactive">Inativo</option>
            </select>
          </div>
          {hasFilters ? (
            <div>
              <Button type="button" variant="outline" size="sm" onClick={clearFilters}>Limpar filtros</Button>
            </div>
          ) : null}
        </div>

        {products.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <Boxes className="mx-auto size-6 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">Nenhum produto cadastrado.</p>
            <p className="mt-1 text-xs text-muted-foreground">Cadastre o primeiro produto para montar a vitrine do seu catálogo.</p>
            <Button render={<Link href="/catalogo/produtos/novo" />} nativeButton={false} size="lg" className="mt-4 h-10 px-4">
              <Plus /> Cadastrar produto
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium">Nenhum produto encontrado com os filtros aplicados.</p>
            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={clearFilters}>Limpar filtros</Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="px-5 py-2.5 font-medium">Produto</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Categoria</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Preço de venda</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Disponibilidade</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Visibilidade</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((product) => {
                  const badge = availabilityBadge(product)
                  const thumb = catalogImageUrl(primaryProductImage(product.images))
                  const busy = busyId === product.id || isPending
                  return (
                    <tr key={product.id} className="border-b border-border last:border-b-0">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="size-11 shrink-0 overflow-hidden rounded-lg bg-muted">
                            {thumb ? (
                              // eslint-disable-next-line @next/next/no-img-element -- imagem privada do catálogo
                              <img src={thumb} alt="" className="size-full object-cover" />
                            ) : null}
                          </div>
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 truncate font-medium">
                              {product.name}
                              {product.featured ? <Star className="size-3.5 shrink-0 fill-status-today text-status-today" aria-label="Em destaque" /> : null}
                            </p>
                            <p className="text-xs text-muted-foreground">{product.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">
                        {product.categoryName}
                        {product.categoryStatus !== "active" ? <span className="block text-[11px] text-destructive">Categoria inativa</span> : null}
                      </td>
                      <td className="px-3 py-3 font-medium">{catalogPriceLabel(product)}</td>
                      <td className="px-3 py-3">
                        <span className={badge.className}>{badge.label}</span>
                        {badge.detail ? <span className="mt-1 block text-[11px] text-muted-foreground">{badge.detail}</span> : null}
                      </td>
                      <td className="px-3 py-3">
                        <span className={product.visibility === "public" ? BADGE.public : BADGE.private}>
                          {CATALOG_VISIBILITY_LABELS[product.visibility]}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className={product.status === "active" ? BADGE.active : BADGE.inactive}>
                          {CATALOG_STATUS_LABELS[product.status]}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button type="button" className={ICON_BUTTON} title="Visualizar" aria-label={`Visualizar ${product.name}`} onClick={() => setDetail(product)}>
                            <Eye className="size-4" />
                          </button>
                          <Link href={`/catalogo/produtos/${product.id}/editar`} className={ICON_BUTTON} title="Editar" aria-label={`Editar ${product.name}`}>
                            <Pencil className="size-4" />
                          </Link>
                          <RowMenu
                            product={product}
                            publicReady={productIsPubliclyVisible(product)}
                            catalogPublished={catalog.published}
                            catalogSlug={catalog.slug}
                            onView={() => setDetail(product)}
                            onAction={(action, item) => void runAction(action, item)}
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

        {filtered.length > 0 ? (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 text-xs text-muted-foreground">
            <p>
              Exibindo {(currentPage - 1) * perPage + 1} a {Math.min(currentPage * perPage, filtered.length)} de {filtered.length} produtos
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2">
                Itens por página
                <select
                  aria-label="Itens por página"
                  value={perPage}
                  onChange={(event) => {
                    setPerPage(Number(event.target.value))
                    setPage(1)
                  }}
                  className="h-8 rounded-lg border border-input bg-background px-2 text-xs outline-none focus:ring-3 focus:ring-ring/40"
                >
                  {[5, 10, 20, 50].map((size) => (
                    <option key={size} value={size}>{size}</option>
                  ))}
                </select>
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Página anterior"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                  className="h-8 rounded-lg border border-border px-2.5 transition-colors hover:bg-muted disabled:opacity-40"
                >
                  Anterior
                </button>
                {Array.from({ length: totalPages }, (_, index) => index + 1).slice(0, 7).map((number) => (
                  <button
                    key={number}
                    type="button"
                    aria-current={number === currentPage ? "page" : undefined}
                    onClick={() => setPage(number)}
                    className={cn(
                      "size-8 rounded-lg border text-xs font-medium transition-colors",
                      number === currentPage ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted",
                    )}
                  >
                    {number}
                  </button>
                ))}
                <button
                  type="button"
                  aria-label="Próxima página"
                  disabled={currentPage === totalPages}
                  onClick={() => setPage(currentPage + 1)}
                  className="h-8 rounded-lg border border-border px-2.5 transition-colors hover:bg-muted disabled:opacity-40"
                >
                  Próxima
                </button>
              </div>
            </div>
          </footer>
        ) : null}
      </section>

      {detail ? <ProductDetailsDialog product={detail} onClose={() => setDetail(null)} /> : null}
    </div>
  )
}
