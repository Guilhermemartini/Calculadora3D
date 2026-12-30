import type { Metadata } from "next"
import { listCatalogCategories } from "@/app/actions/catalog"
import { AppShell } from "@/components/app-shell"
import { CatalogAdminFrame } from "@/components/catalog/catalog-admin-frame"
import { ProductForm } from "@/components/catalog/product-form"
import { requireApprovedPageAccess } from "@/lib/authz"

export const metadata: Metadata = {
  title: "Novo produto — Catálogo | Precificação 3D",
  description: "Cadastre um novo produto no catálogo digital.",
}

function parseAmount(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value
  if (!raw) return null
  const normalized = raw.replace(",", ".").trim()
  const parsed = Number(normalized)
  if (!Number.isFinite(parsed) || parsed < 0) return null
  return Math.round(parsed * 100) / 100
}

export default async function NovoProdutoPage({
  searchParams,
}: {
  searchParams: Promise<{ custo?: string; preco?: string }>
}) {
  await requireApprovedPageAccess("/catalogo/produtos/novo")
  const [query, categories] = await Promise.all([searchParams, listCatalogCategories()])
  const initialCost = parseAmount(query.custo)
  const initialPrice = parseAmount(query.preco)
  const importedFromCalculator = initialCost !== null || initialPrice !== null

  return (
    <AppShell>
      <main className="min-h-svh px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto max-w-5xl">
          <CatalogAdminFrame
            title="Catálogo digital"
            description="Produtos, categorias e aparência da vitrine pública compartilhada pelo link do catálogo."
          >
            <ProductForm
              initialCategories={categories}
              initialCost={initialCost}
              initialPrice={initialPrice}
              importedFromCalculator={importedFromCalculator}
            />
          </CatalogAdminFrame>
        </div>
      </main>
    </AppShell>
  )
}
