import { formatBRL } from "@/lib/calc"

export const CATALOG_AVAILABILITIES = ["ready", "preorder"] as const
export type CatalogAvailability = (typeof CATALOG_AVAILABILITIES)[number]
export const CATALOG_AVAILABILITY_LABELS: Record<CatalogAvailability, string> = {
  ready: "Pronta entrega",
  preorder: "Sob encomenda",
}

export const CATALOG_DAY_TYPES = ["business", "calendar"] as const
export type CatalogDayType = (typeof CATALOG_DAY_TYPES)[number]
export const CATALOG_DAY_TYPE_LABELS: Record<CatalogDayType, string> = {
  business: "dias úteis",
  calendar: "dias corridos",
}

export const CATALOG_VISIBILITIES = ["public", "private"] as const
export type CatalogVisibility = (typeof CATALOG_VISIBILITIES)[number]
export const CATALOG_VISIBILITY_LABELS: Record<CatalogVisibility, string> = {
  public: "Público",
  private: "Privado",
}

export const CATALOG_STATUSES = ["active", "inactive"] as const
export type CatalogStatus = (typeof CATALOG_STATUSES)[number]
export const CATALOG_STATUS_LABELS: Record<CatalogStatus, string> = {
  active: "Ativo",
  inactive: "Inativo",
}

export const CATALOG_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"]
export const CATALOG_IMAGE_MAX_BYTES = 5 * 1024 * 1024

// Segmentos usados pelas rotas administrativas e pelo sistema: não podem virar identificador público.
export const CATALOG_RESERVED_SLUGS = [
  "produtos",
  "categorias",
  "configuracoes",
  "api",
  "login",
  "cadastro",
  "catalogo",
  "acessos",
  "estoque",
  "agenda",
  "orcamentos",
  "notas",
  "atalhos",
]

export const CATALOG_DEFAULT_COLOR = "#f97316"
export const CATALOG_COLOR_PRESETS = ["#f97316", "#2563eb", "#0f766e", "#16a34a", "#be123c", "#7c3aed", "#334155"]

export const CATALOG_ICON_OPTIONS = [
  { value: "box", label: "Caixa" },
  { value: "lamp", label: "Luminária" },
  { value: "toy", label: "Brinquedo" },
  { value: "gamepad", label: "Games" },
  { value: "wrench", label: "Utilitário" },
  { value: "heart", label: "Decoração" },
  { value: "sparkles", label: "Personalizado" },
  { value: "gift", label: "Presente" },
  { value: "package", label: "Diversos" },
  { value: "car", label: "Automotivo" },
  { value: "home", label: "Casa" },
  { value: "smartphone", label: "Acessórios" },
] as const

export type CatalogProductImage = {
  id: string
  pathname: string
  position: number
  isPrimary: boolean
}

export type CatalogProduct = {
  id: string
  name: string
  sku: string
  slug: string
  categoryId: string
  categoryName: string
  categoryStatus: CatalogStatus
  description: string
  productionCost: number | null
  salePrice: number | null
  consultPrice: boolean
  availability: CatalogAvailability
  stockQuantity: number
  productionDays: number | null
  productionDaysType: CatalogDayType
  customizable: boolean
  featured: boolean
  visibility: CatalogVisibility
  status: CatalogStatus
  images: CatalogProductImage[]
  createdAt: string
}

export type CatalogCategory = {
  id: string
  name: string
  description: string
  slug: string
  icon: string | null
  imagePath: string | null
  sortOrder: number
  status: CatalogStatus
  productCount: number
  publishedProductCount: number
  createdAt: string
}

export type CatalogSettings = {
  slug: string
  published: boolean
  primaryColor: string
  bannerImagePath: string | null
  bannerTitle: string
  bannerDescription: string
  showCategories: boolean
  showFeatured: boolean
  showContact: boolean
  logoPath: string | null
  companyDescription: string
}

export type CatalogCompanyIdentity = {
  displayName: string
  companyName: string
  legalName: string
  whatsapp: string
  instagram: string
  email: string
  website: string
  logoData: string | null
}

export type CatalogAdminSettings = {
  settings: CatalogSettings
  company: CatalogCompanyIdentity
}

// Estado exibido no catálogo público, derivado de disponibilidade e quantidade.
export type ProductAvailabilityState = "available" | "preorder" | "unavailable"

export function productAvailabilityState(
  product: Pick<CatalogProduct, "availability" | "stockQuantity">,
): ProductAvailabilityState {
  if (product.availability === "preorder") return "preorder"
  return product.stockQuantity > 0 ? "available" : "unavailable"
}

export const AVAILABILITY_STATE_LABELS: Record<ProductAvailabilityState, string> = {
  available: "Pronta entrega",
  preorder: "Sob encomenda",
  unavailable: "Indisponível",
}

export function productionLeadLabel(days: number | null, type: CatalogDayType): string {
  if (days === null || !Number.isFinite(days) || days < 0) return ""
  if (days === 0) return "Produção imediata"
  // Os rótulos de tipo já incluem a palavra "dias"; aqui usamos só o qualificador para não repetir.
  const qualifier = type === "business" ? "úteis" : "corridos"
  return `${days} ${days === 1 ? "dia" : "dias"} ${qualifier}`
}

export function slugifyCatalogText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "")
}

export function catalogImageUrl(pathname: string | null | undefined): string | null {
  if (!pathname) return null
  return `/api/catalog-images?pathname=${encodeURIComponent(pathname)}`
}

// Caminho de imagem do catálogo: catalog/{userId}/{uuid}.{ext}
export function catalogImageId(pathname: string | null | undefined): string | null {
  if (!pathname) return null
  const match = /^catalog\/[^/]+\/([a-f0-9-]{36})\.(png|jpg|webp)$/i.exec(pathname)
  return match ? match[1] : null
}

export function emptyCatalogSettings(): CatalogSettings {
  return {
    slug: "",
    published: false,
    primaryColor: CATALOG_DEFAULT_COLOR,
    bannerImagePath: null,
    bannerTitle: "",
    bannerDescription: "",
    showCategories: true,
    showFeatured: true,
    showContact: true,
    logoPath: null,
    companyDescription: "",
  }
}

// Descrição rica: o editor salva HTML simples. Mantemos apenas tags de formatação básica
// e links http(s), descartando qualquer atributo ou conteúdo executável.
const ALLOWED_DESCRIPTION_TAGS = new Set(["p", "br", "strong", "em", "u", "s", "ul", "ol", "li", "a"])

function safeDescriptionHref(raw: string): string | null {
  const value = raw.trim()
  if (!value) return null
  const candidate = /^(https?:|mailto:)/i.test(value) ? value : `https://${value}`
  try {
    const url = new URL(candidate)
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? candidate : null
  } catch {
    return null
  }
}

export function sanitizeCatalogDescription(input: string): string {
  let html = input.slice(0, 20_000)
  html = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|iframe|object|embed|template|svg|math|form|input|button)[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<\/?(script|style|iframe|object|embed|template|svg|math|form|input|button)[^>]*>/gi, "")
  html = html.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (match, rawTag: string, attrs: string) => {
    const tag = rawTag.toLowerCase()
    if (!ALLOWED_DESCRIPTION_TAGS.has(tag)) return ""
    if (tag !== "a") return match.startsWith("</") ? `</${tag}>` : `<${tag}>`
    if (match.startsWith("</")) return "</a>"
    const hrefMatch = /href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs)
    const rawHref = (hrefMatch?.[2] ?? hrefMatch?.[3] ?? hrefMatch?.[4] ?? "").replace(/&amp;/g, "&")
    const href = safeDescriptionHref(rawHref)
    if (!href) return "<a>"
    return `<a href="${href.replace(/"/g, "&quot;")}" target="_blank" rel="noopener noreferrer nofollow">`
  })
  return html.trim()
}

export function catalogDescriptionText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|li|ul|ol)>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim()
}

export function catalogSummary(html: string, maxLength = 110): string {
  const text = catalogDescriptionText(html)
  if (text.length <= maxLength) return text
  return `${text.slice(0, maxLength).replace(/\s+\S*$/, "")}…`
}

export function catalogPriceLabel(product: Pick<CatalogProduct, "consultPrice" | "salePrice">): string {
  if (product.consultPrice) return "Consultar preço"
  if (product.salePrice === null || !Number.isFinite(product.salePrice)) return "Consultar preço"
  return formatBRL(product.salePrice)
}

export function primaryProductImage(images: Pick<CatalogProductImage, "pathname" | "isPrimary" | "position">[]): string | null {
  if (images.length === 0) return null
  const ordered = [...images].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.position - b.position)
  return ordered[0].pathname
}

export function productIsPubliclyVisible(
  product: Pick<CatalogProduct, "visibility" | "status" | "categoryStatus">,
): boolean {
  return product.visibility === "public" && product.status === "active" && product.categoryStatus === "active"
}

export function catalogPublicPath(catalogSlug: string): string {
  return `/catalogo/${catalogSlug}`
}

export function catalogCategoryPath(catalogSlug: string, categorySlug: string): string {
  return `/catalogo/${catalogSlug}/categoria/${categorySlug}`
}

export function catalogProductPath(catalogSlug: string, productSlug: string): string {
  return `/catalogo/${catalogSlug}/produto/${productSlug}`
}

export function catalogWhatsAppHref(whatsapp: string, message: string): string | null {
  const digits = whatsapp.replace(/\D/g, "")
  const national = digits.length > 11 && digits.startsWith("55") ? digits.slice(2) : digits
  if (national.length !== 10 && national.length !== 11) return null
  if (national.startsWith("0")) return null
  return `https://wa.me/55${national}?text=${encodeURIComponent(message)}`
}

export function catalogProductWhatsAppMessage(input: {
  productName: string
  priceLabel: string
  link: string
}): string {
  const lines = ["Olá! Encontrei este produto no seu catálogo e gostaria de saber mais.", "", `Produto: ${input.productName}`]
  if (input.priceLabel && input.priceLabel !== "Consultar preço") lines.push(`Preço: ${input.priceLabel}`)
  lines.push(`Link: ${input.link}`)
  return lines.join("\n")
}
