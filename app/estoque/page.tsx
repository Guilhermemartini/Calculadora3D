import type { Metadata } from "next"
import { AppShell } from "@/components/app-shell"
import { StockManager } from "@/components/stock/stock-manager"
import { listLegacyCostProposals, listStockItems, listStockMovements } from "@/app/actions/stock"
import { listSuppliers } from "@/app/actions/suppliers"
import { Layers } from "lucide-react"
import { requireLegacyPageAccess } from "@/lib/authz"

export const metadata: Metadata = {
  title: "Estoque — Precificação 3D",
  description: "Filamentos, embalagens, acessórios, movimentações e fornecedores.",
}

export default async function EstoquePage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  await requireLegacyPageAccess("filaments", "/estoque")
  const [{ aba }, items, suppliers, movements, proposals] = await Promise.all([
    searchParams,
    listStockItems(),
    listSuppliers(),
    listStockMovements(),
    listLegacyCostProposals(),
  ])
  return (
    <AppShell>
      <main className="min-h-svh">
        <header className="border-b border-border bg-card/50">
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-5 sm:px-6">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Layers className="size-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight text-balance">Estoque</h1>
              <p className="text-sm text-muted-foreground leading-tight">
                Filamentos, embalagens, acessórios, movimentações e fornecedores
              </p>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
          <StockManager
            initialTab={aba}
            initialItems={items}
            initialSuppliers={suppliers}
            initialMovements={movements}
            initialProposals={proposals}
          />
        </div>
      </main>
    </AppShell>
  )
}
