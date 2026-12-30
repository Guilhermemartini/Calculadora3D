import type { CSSProperties } from "react"
import type { Metadata } from "next"
import { Storefront } from "@/components/catalog-public/storefront"
import { CatalogUnavailable } from "@/components/catalog-public/unavailable"
import { loadPublicCatalog } from "@/lib/catalog-public"

export const dynamic = "force-dynamic"

type PageParams = { slug: string; categorySlug: string }

function decodeSlug(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export async function generateMetadata({ params }: { params: Promise<PageParams> }): Promise<Metadata> {
  const { slug, categorySlug } = await params
  const result = await loadPublicCatalog({
    catalogSlug: decodeSlug(slug),
    categorySlug: decodeSlug(categorySlug),
  })
  if (result.status !== "ok" || !result.category) {
    return { title: "Conteúdo não disponível", robots: { index: false, follow: false } }
  }
  const { catalog, category } = result
  const description =
    category.description.trim() || `Categoria ${category.name} do catálogo digital de ${catalog.name}.`
  return {
    title: `${category.name} — ${catalog.name}`,
    description,
    robots: catalog.published ? undefined : { index: false, follow: false },
    alternates: { canonical: category.url },
    openGraph: {
      title: `${category.name} — ${catalog.name}`,
      description,
      type: "website",
      url: category.url,
      images: category.imageUrl ? [{ url: category.imageUrl }] : undefined,
    },
  }
}

export default async function CategoriaPublicaPage({
  params,
  searchParams,
}: {
  params: Promise<PageParams>
  searchParams: Promise<{ q?: string | string[] }>
}) {
  const [{ slug, categorySlug }, query] = await Promise.all([params, searchParams])
  const result = await loadPublicCatalog({
    catalogSlug: decodeSlug(slug),
    categorySlug: decodeSlug(categorySlug),
  })
  if (result.status !== "ok" || !result.category) return <CatalogUnavailable />

  const rawQuery = Array.isArray(query.q) ? query.q[0] : query.q
  const initialQuery = typeof rawQuery === "string" ? rawQuery.slice(0, 80) : ""

  return (
    <div
      className="catalog-store min-h-svh"
      style={{ "--store-primary": result.catalog.primaryColor } as CSSProperties}
    >
      <Storefront catalog={result.catalog} category={result.category} initialQuery={initialQuery} />
    </div>
  )
}
