import type { Metadata } from "next"
import { getCatalogDefaults, listCatalogCategories, listCatalogProducts } from "@/app/actions/catalog"
import { AppShell } from "@/components/app-shell"
import { CatalogAdminFrame } from "@/components/catalog/catalog-admin-frame"
import { CategoriesPanel } from "@/components/catalog/categories-panel"
import { requireApprovedPageAccess } from "@/lib/authz"

export const metadata: Metadata = {
  title: "Categorias do catálogo — Precificação 3D",
  description: "Organize as categorias que agrupam os produtos do catálogo digital.",
}

export default async function CatalogoCategoriasPage() {
  await requireApprovedPageAccess("/catalogo/categorias")
  const [categories, products, settings] = await Promise.all([
    listCatalogCategories(),
    listCatalogProducts(),
    getCatalogDefaults(),
  ])

  return (
    <AppShell>
      <main className="min-h-svh px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto max-w-7xl">
          <CatalogAdminFrame title="Catálogo digital" description="Produtos, categorias e aparência da vitrine pública compartilhada pelo link do catálogo.">
            <CategoriesPanel
              initialCategories={categories}
              products={products}
              catalog={{ slug: settings.slug, published: settings.published }}
            />
          </CatalogAdminFrame>
        </div>
      </main>
    </AppShell>
  )
}
