import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getCatalogProduct, listCatalogCategories } from "@/app/actions/catalog"
import { AppShell } from "@/components/app-shell"
import { CatalogAdminFrame } from "@/components/catalog/catalog-admin-frame"
import { ProductForm } from "@/components/catalog/product-form"
import { requireApprovedPageAccess } from "@/lib/authz"

export const metadata: Metadata = {
  title: "Editar produto — Catálogo | Precificação 3D",
  description: "Atualize as informações de um produto do catálogo digital.",
}

export default async function EditarProdutoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  await requireApprovedPageAccess(`/catalogo/produtos/${encodeURIComponent(id)}/editar`)
  const [product, categories] = await Promise.all([getCatalogProduct(id), listCatalogCategories()])
  if (!product) notFound()

  return (
    <AppShell>
      <main className="min-h-svh px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto max-w-5xl">
          <CatalogAdminFrame
            title="Catálogo digital"
            description="Produtos, categorias e aparência da vitrine pública compartilhada pelo link do catálogo."
          >
            <ProductForm product={product} initialCategories={categories} />
          </CatalogAdminFrame>
        </div>
      </main>
    </AppShell>
  )
}
