import type { CSSProperties } from "react"
import type { Metadata } from "next"
import { Storefront } from "@/components/catalog-public/storefront"
import { CatalogUnavailable } from "@/components/catalog-public/unavailable"
import { loadPublicCatalog } from "@/lib/catalog-public"

export const dynamic = "force-dynamic"

type PageParams = { slug: string }

function decodeSlug(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export async function generateMetadata({ params }: { params: Promise<PageParams> }): Promise<Metadata> {
  const { slug } = await params
  const result = await loadPublicCatalog({ catalogSlug: decodeSlug(slug) })
  if (result.status !== "ok") {
    return { title: "Conteúdo não disponível", robots: { index: false, follow: false } }
  }
  const { catalog } = result
  const description =
    catalog.description.trim() || catalog.banner.description.trim() || `Catálogo digital de ${catalog.name}.`
  return {
    title: `${catalog.name} — Catálogo digital`,
    description,
    robots: catalog.published ? undefined : { index: false, follow: false },
    alternates: { canonical: catalog.url },
    openGraph: {
      title: `${catalog.name} — Catálogo digital`,
      description,
      type: "website",
      url: catalog.url,
      images: catalog.banner.imageUrl ? [{ url: catalog.banner.imageUrl }] : undefined,
    },
  }
}

export default async function CatalogoPublicoPage({
  params,
  searchParams,
}: {
  params: Promise<PageParams>
  searchParams: Promise<{ q?: string | string[] }>
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams])
  const result = await loadPublicCatalog({ catalogSlug: decodeSlug(slug) })
  if (result.status !== "ok") return <CatalogUnavailable />

  const rawQuery = Array.isArray(query.q) ? query.q[0] : query.q
  const initialQuery = typeof rawQuery === "string" ? rawQuery.slice(0, 80) : ""

  return (
    <div
      className="catalog-store min-h-svh"
      style={{ "--store-primary": result.catalog.primaryColor } as CSSProperties}
    >
      <Storefront catalog={result.catalog} initialQuery={initialQuery} />
    </div>
  )
}
