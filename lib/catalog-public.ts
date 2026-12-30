import { headers } from "next/headers"
import { pool } from "@/lib/db"
import { authorizeApprovedRequest } from "@/lib/authz"
import { formatPhoneForDisplay } from "@/lib/phone"
import {
  AVAILABILITY_STATE_LABELS,
  CATALOG_DEFAULT_COLOR,
  catalogCategoryPath,
  catalogImageUrl,
  catalogPriceLabel,
  catalogProductPath,
  catalogProductWhatsAppMessage,
  catalogSummary,
  catalogWhatsAppHref,
  primaryProductImage,
  productAvailabilityState,
  productionLeadLabel,
  type CatalogAvailability,
  type CatalogDayType,
  type ProductAvailabilityState,
} from "@/lib/catalog"

export type PublicProduct = {
  id: string
  name: string
  slug: string
  descriptionHtml: string
  summary: string
  priceLabel: string
  consultPrice: boolean
  availabilityState: ProductAvailabilityState
  availabilityLabel: string
  productionDays: number | null
  productionDaysType: CatalogDayType
  leadLabel: string
  customizable: boolean
  featured: boolean
  categoryId: string
  categoryName: string
  categorySlug: string
  images: string[]
  primaryImage: string | null
  url: string
  whatsappUrl: string | null
}

export type PublicCategory = {
  id: string
  name: string
  slug: string
  description: string
  icon: string | null
  imageUrl: string | null
  productCount: number
  url: string
  whatsappUrl: string | null
}

export type PublicCatalog = {
  slug: string
  isPreview: boolean
  published: boolean
  name: string
  description: string
  logoUrl: string | null
  primaryColor: string
  banner: { imageUrl: string | null; title: string; description: string }
  showCategories: boolean
  showFeatured: boolean
  showContact: boolean
  contact: {
    whatsappUrl: string | null
    whatsappDisplay: string
    instagramUrl: string | null
    instagramDisplay: string
    email: string
    websiteUrl: string | null
    websiteDisplay: string
  }
  categories: PublicCategory[]
  featured: PublicProduct[]
  products: PublicProduct[]
  url: string
}

export type PublicCatalogResult =
  | { status: "unavailable" }
  | { status: "ok"; catalog: PublicCatalog; product?: PublicProduct; category?: PublicCategory }

export async function getRequestOrigin(): Promise<string> {
  const list = await headers()
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost:3000"
  const proto = list.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https")
  return `${proto}://${host}`
}

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function normalizeWebsite(value: string): { url: string | null; display: string } {
  const trimmed = value.trim()
  if (!trimmed) return { url: null, display: "" }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(candidate)
    if (!["http:", "https:"].includes(url.protocol)) return { url: null, display: trimmed }
    return { url: url.toString(), display: trimmed }
  } catch {
    return { url: null, display: trimmed }
  }
}

function instagramUrl(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  const handle = trimmed.replace(/^@/, "").replace(/[^a-zA-Z0-9._]/g, "")
  return handle ? `https://instagram.com/${handle}` : null
}

export async function loadPublicCatalog(input: {
  catalogSlug: string
  categorySlug?: string
  productSlug?: string
}): Promise<PublicCatalogResult> {
  const catalogSlug = input.catalogSlug.trim().toLowerCase()
  if (!catalogSlug) return { status: "unavailable" }

  const settingsResult = await pool.query('SELECT * FROM catalog_settings WHERE slug = $1 LIMIT 1', [catalogSlug])
  const settings = settingsResult.rows[0] as Record<string, unknown> | undefined
  if (!settings) return { status: "unavailable" }

  const ownerId = String(settings.user_id)
  const published = settings.published === true

  // Catálogos despublicados só podem ser consultados pelo proprietário autenticado (pré-visualização).
  let isPreview = false
  if (!published) {
    const access = await authorizeApprovedRequest(await headers())
    if (!access.ok || access.user.id !== ownerId) return { status: "unavailable" }
    isPreview = true
  }

  const origin = await getRequestOrigin()
  const catalogUrl = `${origin}${catalogCategoryPathRoot(catalogSlug)}`

  const [companyResult, categoriesResult, productsResult, imagesResult] = await Promise.all([
    pool.query(
      `SELECT company_name, legal_name, whatsapp, instagram, email, website, logo_data
       FROM company_settings WHERE user_id = $1 LIMIT 1`,
      [ownerId],
    ),
    pool.query(
      `SELECT c.id, c.name, c.slug, c.description, c.icon, c.image_path,
              (SELECT COUNT(*) FROM catalog_products p
                WHERE p.category_id = c.id AND p.user_id = $1
                  AND p.status = 'active' AND p.visibility = 'public')::int AS published_count
       FROM catalog_categories c
       WHERE c.user_id = $1 AND c.status = 'active'
       ORDER BY c.sort_order ASC, c.name ASC`,
      [ownerId],
    ),
    pool.query(
      `SELECT p.id, p.name, p.slug, p.description, p.sale_price, p.consult_price, p.availability, p.stock_quantity,
              p.production_days, p.production_days_type, p.customizable, p.featured,
              c.id AS category_id, c.name AS category_name, c.slug AS category_slug
       FROM catalog_products p
       JOIN catalog_categories c ON c.id = p.category_id AND c.user_id = p.user_id
       WHERE p.user_id = $1 AND p.status = 'active' AND p.visibility = 'public' AND c.status = 'active'
       ORDER BY p.created_at DESC`,
      [ownerId],
    ),
    pool.query(
      `SELECT product_id, pathname, is_primary, position
       FROM catalog_product_images WHERE user_id = $1 ORDER BY position ASC, created_at ASC`,
      [ownerId],
    ),
  ])

  const company = (companyResult.rows[0] ?? {}) as Record<string, unknown>
  const displayName = String(company.company_name ?? "").trim() || String(company.legal_name ?? "").trim() || "Catálogo"
  const whatsappRaw = String(company.whatsapp ?? "")
  const whatsappGeneral = catalogWhatsAppHref(whatsappRaw, `Olá! Vi o catálogo ${displayName} e gostaria de saber mais.`)
  const website = normalizeWebsite(String(company.website ?? ""))
  const instagram = String(company.instagram ?? "").trim()
  const email = String(company.email ?? "").trim()

  const imagesByProduct = new Map<string, { pathname: string; isPrimary: boolean; position: number }[]>()
  for (const row of imagesResult.rows) {
    const productId = String(row.product_id)
    const list = imagesByProduct.get(productId) ?? []
    list.push({
      pathname: String(row.pathname),
      isPrimary: row.is_primary === true,
      position: Number(row.position ?? 0),
    })
    imagesByProduct.set(productId, list)
  }

  const categoriesAll: PublicCategory[] = categoriesResult.rows
    .map((row) => ({
      id: String(row.id),
      name: String(row.name),
      slug: String(row.slug),
      description: String(row.description ?? ""),
      icon: row.icon ? String(row.icon) : null,
      imageUrl: catalogImageUrl(row.image_path ? String(row.image_path) : null),
      productCount: Number(row.published_count ?? 0),
      url: `${origin}/catalogo/${catalogSlug}/categoria/${String(row.slug)}`,
      whatsappUrl: null as string | null,
    }))
    .filter((category) => category.productCount > 0)
    .map((category) => ({
      ...category,
      whatsappUrl: catalogWhatsAppHref(
        whatsappRaw,
        `Olá! Gostaria de saber mais sobre os produtos da categoria ${category.name} do catálogo ${displayName}.\n\nLink: ${category.url}`,
      ),
    }))

  const categoriesBySlug = new Map(categoriesAll.map((category) => [category.slug, category]))

  const productsAll: PublicProduct[] = productsResult.rows.map((row) => {
    const productId = String(row.id)
    const rawImages = imagesByProduct.get(productId) ?? []
    const primaryPath = primaryProductImage(rawImages)
    const ordered = [...rawImages].sort(
      (a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.position - b.position,
    )
    const imageUrls = ordered.map((image) => catalogImageUrl(image.pathname)).filter((url): url is string => Boolean(url))
    const availability = (String(row.availability) as CatalogAvailability) || "ready"
    const stockQuantity = Number(row.stock_quantity ?? 0)
    const availabilityState = productAvailabilityState({ availability, stockQuantity })
    const productionDays = numberOrNull(row.production_days)
    const productionDaysType = (String(row.production_days_type) as CatalogDayType) || "business"
    const consultPrice = row.consult_price === true
    const salePrice = numberOrNull(row.sale_price)
    const priceLabel = catalogPriceLabel({ consultPrice, salePrice })
    const descriptionHtml = String(row.description ?? "")
    const slug = String(row.slug)
    const url = `${origin}${catalogProductPath(catalogSlug, slug)}`
    const whatsappUrl =
      availabilityState === "unavailable"
        ? null
        : catalogWhatsAppHref(
            whatsappRaw,
            catalogProductWhatsAppMessage({ productName: String(row.name), priceLabel, link: url }),
          )
    const summary = catalogSummary(descriptionHtml, 120)

    return {
      id: productId,
      name: String(row.name),
      slug,
      descriptionHtml,
      summary,
      priceLabel,
      consultPrice,
      availabilityState,
      availabilityLabel: AVAILABILITY_STATE_LABELS[availabilityState],
      productionDays,
      productionDaysType,
      leadLabel: productionLeadLabel(productionDays, productionDaysType),
      customizable: row.customizable === true,
      featured: row.featured === true,
      categoryId: String(row.category_id),
      categoryName: String(row.category_name),
      categorySlug: String(row.category_slug),
      images: imageUrls,
      primaryImage: catalogImageUrl(primaryPath),
      url,
      whatsappUrl,
    }
  })

  const catalogBase: PublicCatalog = {
    slug: catalogSlug,
    isPreview,
    published,
    name: displayName,
    description: String(settings.company_description ?? ""),
    logoUrl: settings.logo_path
      ? catalogImageUrl(String(settings.logo_path))
      : company.logo_data
        ? String(company.logo_data)
        : null,
    primaryColor: settings.primary_color ? String(settings.primary_color) : CATALOG_DEFAULT_COLOR,
    banner: {
      imageUrl: catalogImageUrl(settings.banner_image_path ? String(settings.banner_image_path) : null),
      title: String(settings.banner_title ?? ""),
      description: String(settings.banner_description ?? ""),
    },
    showCategories: settings.show_categories !== false,
    showFeatured: settings.show_featured !== false,
    showContact: settings.show_contact !== false,
    contact: {
      whatsappUrl: whatsappGeneral,
      whatsappDisplay: whatsappRaw ? formatPhoneForDisplay(whatsappRaw) : "",
      instagramUrl: instagramUrl(instagram),
      instagramDisplay: instagram,
      email,
      websiteUrl: website.url,
      websiteDisplay: website.display,
    },
    categories: categoriesAll,
    featured: productsAll.filter((product) => product.featured),
    products: productsAll,
    url: catalogUrl,
  }

  if (input.categorySlug) {
    const category = categoriesBySlug.get(input.categorySlug.trim().toLowerCase())
    if (!category) return { status: "unavailable" }
    return {
      status: "ok",
      catalog: {
        ...catalogBase,
        products: productsAll.filter((product) => product.categoryId === category.id),
        featured: catalogBase.featured.filter((product) => product.categoryId === category.id),
      },
      category,
    }
  }

  if (input.productSlug) {
    const productSlug = input.productSlug.trim().toLowerCase()
    const product = productsAll.find((item) => item.slug === productSlug)
    if (!product) return { status: "unavailable" }
    return { status: "ok", catalog: catalogBase, product }
  }

  return { status: "ok", catalog: catalogBase }
}

function catalogCategoryPathRoot(slug: string): string {
  return `/catalogo/${slug}`
}

export function publicCategoryPageUrl(catalog: PublicCatalog, category: PublicCategory): string {
  return catalogCategoryPath(catalog.slug, category.slug)
}
