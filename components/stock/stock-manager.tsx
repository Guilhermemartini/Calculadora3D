"use client"

import { listLegacyCostProposals, listStockItems, listStockMovements } from "@/app/actions/stock"
import { listSuppliers } from "@/app/actions/suppliers"
import { FilamentStock } from "@/components/filament-stock"
import { StockHistoryPanel } from "@/components/stock/stock-history-panel"
import { StockItemsPanel } from "@/components/stock/stock-items-panel"
import { SuppliersPanel } from "@/components/stock/suppliers-panel"
import type { LegacyCostProposal, StockItem, StockMovement, Supplier } from "@/lib/stock"
import { cn } from "@/lib/utils"
import { History, Layers, Package, Puzzle, Truck } from "lucide-react"
import { useCallback, useState } from "react"

export type StockTab = "filamentos" | "embalagens" | "acessorios" | "historico" | "fornecedores"

const TABS: { id: StockTab; label: string; icon: typeof Layers }[] = [
  { id: "filamentos", label: "Filamentos", icon: Layers },
  { id: "embalagens", label: "Embalagens", icon: Package },
  { id: "acessorios", label: "Acessórios", icon: Puzzle },
  { id: "historico", label: "Histórico de movimentações", icon: History },
  { id: "fornecedores", label: "Fornecedores", icon: Truck },
]

function isStockTab(value: string | undefined): value is StockTab {
  return Boolean(value) && TABS.some((tab) => tab.id === value)
}

export function StockManager({
  initialTab,
  initialItems,
  initialSuppliers,
  initialMovements,
  initialProposals,
}: {
  initialTab?: string
  initialItems: StockItem[]
  initialSuppliers: Supplier[]
  initialMovements: StockMovement[]
  initialProposals: LegacyCostProposal[]
}) {
  const [tab, setTab] = useState<StockTab>(isStockTab(initialTab) ? initialTab : "filamentos")
  const [items, setItems] = useState(initialItems)
  const [suppliers, setSuppliers] = useState(initialSuppliers)
  const [movements, setMovements] = useState(initialMovements)
  const [proposals, setProposals] = useState(initialProposals)

  const refresh = useCallback(async () => {
    const [nextItems, nextSuppliers, nextMovements, nextProposals] = await Promise.all([
      listStockItems(),
      listSuppliers(),
      listStockMovements(),
      listLegacyCostProposals(),
    ])
    setItems(nextItems)
    setSuppliers(nextSuppliers)
    setMovements(nextMovements)
    setProposals(nextProposals)
  }, [])

  const handleSupplierCreated = useCallback((supplier: Supplier) => {
    setSuppliers((current) => (current.some((item) => item.id === supplier.id) ? current : [...current, supplier]))
  }, [])

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="Seções do estoque" className="flex flex-wrap gap-2">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`stock-tab-${id}`}
              aria-selected={active}
              aria-controls={`stock-panel-${id}`}
              onClick={() => setTab(id)}
              className={cn(
                "inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          )
        })}
      </div>

      <div role="tabpanel" id={`stock-panel-${tab}`} aria-labelledby={`stock-tab-${tab}`}>
        {tab === "filamentos" ? <FilamentStock /> : null}
        {tab === "embalagens" ? (
          <StockItemsPanel
            category="packaging"
            items={items}
            suppliers={suppliers}
            movements={movements}
            proposals={proposals}
            onRefresh={refresh}
            onSupplierCreated={handleSupplierCreated}
          />
        ) : null}
        {tab === "acessorios" ? (
          <StockItemsPanel
            category="accessory"
            items={items}
            suppliers={suppliers}
            movements={movements}
            proposals={proposals}
            onRefresh={refresh}
            onSupplierCreated={handleSupplierCreated}
          />
        ) : null}
        {tab === "historico" ? <StockHistoryPanel movements={movements} suppliers={suppliers} /> : null}
        {tab === "fornecedores" ? <SuppliersPanel suppliers={suppliers} items={items} onRefresh={refresh} /> : null}
      </div>
    </div>
  )
}
