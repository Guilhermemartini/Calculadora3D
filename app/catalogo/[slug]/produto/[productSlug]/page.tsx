import type { CSSProperties } from "react"
import type { Metadata } from "next"
import { ProductDetail } from "@/components/catalog-public/product-detail"
import { CatalogUnavailable } from "@/components/catalog-public/unavailable"
import { getRequestOrigin, loadPublicCatalog } from "@/lib/catalog-public"

export const dynamic = "force-dynamic"

type PageParams = { slug: string; productSlug: string }

function decodeSlug(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export async function generateMetadata({ params }: { params: Promise<PageParams> }): Promise<Metadata> {
  const { slug, productSlug } = await params
  const result = await loadPublicCatalog({
    catalogSlug: decodeSlug(slug),
    productSlug: decodeSlug(productSlug),
  })
  if (result.status !== "ok" || !result.product) {
    return { title: "Conteúdo não disponível", robots: { index: false, follow: false } }
  }
  const { catalog, product } = result
  const description =
    product.summary.trim() || `${product.name} no catálogo digital de ${catalog.name}.`
  const origin = await getRequestOrigin()
  const imageUrl = product.primaryImage ? `${origin}${product.primaryImage}` : null
  return {
    title: `${product.name} — ${catalog.name}`,
    description,
    robots: catalog.published ? undefined : { index: false, follow: false },
    alternates: { canonical: product.url },
    openGraph: {
      title: `${product.name} — ${catalog.name}`,
      description,
      type: "website",
      url: product.url,
      images: imageUrl ? [{ url: imageUrl, alt: product.name }] : undefined,
    },
  }
}

export default async function ProdutoPublicoPage({ params }: { params: Promise<PageParams> }) {
  const { slug, productSlug } = await params
  const result = await loadPublicCatalog({
    catalogSlug: decodeSlug(slug),
    productSlug: decodeSlug(productSlug),
  })
  if (result.status !== "ok" || !result.product) return <CatalogUnavailable />

  return (
    <div
      className="catalog-store min-h-svh"
      style={{ "--store-primary": result.catalog.primaryColor } as CSSProperties}
    >
      <ProductDetail catalog={result.catalog} product={result.product} />
    </div>
  )
}
