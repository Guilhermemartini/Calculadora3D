import type { Metadata } from "next"
import { getCatalogDefaults, listCatalogCategories, listCatalogProducts } from "@/app/actions/catalog"
import { AppShell } from "@/components/app-shell"
import { CatalogAdminFrame } from "@/components/catalog/catalog-admin-frame"
import { ProductsPanel } from "@/components/catalog/products-panel"
import { requireApprovedPageAccess } from "@/lib/authz"

export const metadata: Metadata = {
  title: "Produtos do catálogo — Precificação 3D",
  description: "Cadastre, organize e publique os produtos do catálogo digital.",
}

export default async function CatalogoProdutosPage({
  searchParams,
}: {
  searchParams: Promise<{ salvo?: string }>
}) {
  await requireApprovedPageAccess("/catalogo/produtos")
  const [{ salvo }, products, categories, settings] = await Promise.all([
    searchParams,
    listCatalogProducts(),
    listCatalogCategories(),
    getCatalogDefaults(),
  ])

  return (
    <AppShell>
      <main className="min-h-svh px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto max-w-7xl">
          <CatalogAdminFrame
            title="Catálogo digital"
            description="Produtos, categorias e aparência da vitrine pública compartilhada pelo link do catálogo."
          >
            <ProductsPanel
              initialProducts={products}
              categories={categories}
              catalog={{ slug: settings.slug, published: settings.published }}
              saved={salvo ?? null}
            />
          </CatalogAdminFrame>
        </div>
      </main>
    </AppShell>
  )
}
