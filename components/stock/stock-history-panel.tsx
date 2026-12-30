"use client"

import { DialogShell } from "@/components/stock/dialog-shell"
import { Button } from "@/components/ui/button"
import { formatBRL } from "@/lib/calc"
import {
  formatQuantity,
  STOCK_CATEGORY_LABELS,
  STOCK_MOVEMENT_LABELS,
  STOCK_MOVEMENT_TYPES,
  stockImageUrl,
  type StockMovement,
  type StockMovementType,
  type Supplier,
} from "@/lib/stock"
import { cn } from "@/lib/utils"
import { ArrowDownToLine, ArrowUpFromLine, Boxes, Eye, History, Package, SlidersHorizontal } from "lucide-react"
import { useMemo, useState } from "react"

const PAGE_SIZE = 10
const INPUT_CLASS =
  "h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none transition-colors focus:ring-3 focus:ring-ring/40"
const BADGE_BASE = "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap"
const MOVEMENT_BADGES: Record<StockMovementType, string> = {
  initial: `${BADGE_BASE} border-primary/40 bg-primary/15 text-primary`,
  in: `${BADGE_BASE} border-status-done/30 bg-status-done/15 text-status-done`,
  out: `${BADGE_BASE} border-destructive/40 bg-destructive/15 text-destructive`,
  adjustment: `${BADGE_BASE} border-status-today/30 bg-status-today/15 text-status-today`,
}
const CATEGORY_LABELS: Record<StockMovement["category"], string> = {
  packaging: STOCK_CATEGORY_LABELS.packaging,
  accessory: STOCK_CATEGORY_LABELS.accessory,
  filament: "Filamento",
}
const ICON_BUTTON =
  "flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"

function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
}

function formatDateOnly(iso: string): string {
  const parts = iso.slice(0, 10).split("-")
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso
}

function SummaryCard({ label, value, icon: Icon, tone }: { label: string; value: string; icon: typeof Boxes; tone: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3">
      <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", tone)}>
        <Icon className="size-4" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-lg font-semibold leading-tight">{value}</p>
      </div>
    </div>
  )
}

function MovementDetailsDialog({ movement, onClose }: { movement: StockMovement; onClose: () => void }) {
  const rows: [string, string][] = [
    ["Data e horário", formatDateTime(movement.occurredAt)],
    ["Material", movement.itemName],
    ["Categoria", CATEGORY_LABELS[movement.category]],
    ["Tipo de movimentação", STOCK_MOVEMENT_LABELS[movement.type]],
    ["Quantidade movimentada", `${movement.type === "adjustment" && movement.quantity > 0 ? "+" : ""}${formatQuantity(movement.quantity)}`],
    ["Saldo anterior", movement.previousBalance === null ? "—" : formatQuantity(movement.previousBalance)],
    ["Saldo atualizado", movement.newBalance === null ? "—" : formatQuantity(movement.newBalance)],
    ["Fornecedor", movement.supplierName ?? "—"],
    ["Custo unitário da compra", movement.unitCost === null ? "—" : formatBRL(movement.unitCost)],
    ["Valor total da compra", movement.totalCost === null ? "—" : formatBRL(movement.totalCost)],
    ["Motivo", movement.reason || "—"],
    ["Responsável", movement.createdByName || movement.createdByEmail || "—"],
    ["Data da movimentação", formatDateOnly(movement.movementDate)],
  ]
  return (
    <DialogShell title="Detalhes da movimentação" icon={History} onClose={onClose}>
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 rounded-xl bg-card px-3 py-2 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      {movement.notes ? (
        <div className="mt-3 rounded-xl bg-card px-3 py-2 text-sm">
          <p className="mb-1 text-xs text-muted-foreground">Observações</p>
          <p className="whitespace-pre-line leading-relaxed">{movement.notes}</p>
        </div>
      ) : null}
    </DialogShell>
  )
}

export function StockHistoryPanel({ movements, suppliers }: { movements: StockMovement[]; suppliers: Supplier[] }) {
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [nameFilter, setNameFilter] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [typeFilter, setTypeFilter] = useState("all")
  const [supplierFilter, setSupplierFilter] = useState("all")
  const [page, setPage] = useState(1)
  const [detail, setDetail] = useState<StockMovement | null>(null)

  const filtered = useMemo(() => {
    const term = nameFilter.trim().toLowerCase()
    return movements.filter((movement) => {
      if (dateFrom && movement.movementDate < dateFrom) return false
      if (dateTo && movement.movementDate > dateTo) return false
      if (term && !movement.itemName.toLowerCase().includes(term)) return false
      if (categoryFilter !== "all" && movement.category !== categoryFilter) return false
      if (typeFilter !== "all" && movement.type !== typeFilter) return false
      if (supplierFilter !== "all" && movement.supplierId !== supplierFilter) return false
      return true
    })
  }, [movements, dateFrom, dateTo, nameFilter, categoryFilter, typeFilter, supplierFilter])

  const summary = useMemo(
    () => ({
      total: filtered.length,
      in: filtered.filter((movement) => movement.type === "in" || movement.type === "initial").length,
      out: filtered.filter((movement) => movement.type === "out").length,
      adjust: filtered.filter((movement) => movement.type === "adjustment").length,
    }),
    [filtered],
  )

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const hasFilters =
    Boolean(dateFrom || dateTo || nameFilter) || categoryFilter !== "all" || typeFilter !== "all" || supplierFilter !== "all"

  function clearFilters() {
    setDateFrom("")
    setDateTo("")
    setNameFilter("")
    setCategoryFilter("all")
    setTypeFilter("all")
    setSupplierFilter("all")
    setPage(1)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Total de movimentações" value={formatQuantity(summary.total)} icon={Boxes} tone="bg-primary/15 text-primary" />
        <SummaryCard label="Entradas realizadas" value={formatQuantity(summary.in)} icon={ArrowDownToLine} tone="bg-status-done/15 text-status-done" />
        <SummaryCard label="Saídas realizadas" value={formatQuantity(summary.out)} icon={ArrowUpFromLine} tone="bg-destructive/15 text-destructive" />
        <SummaryCard label="Ajustes realizados" value={formatQuantity(summary.adjust)} icon={SlidersHorizontal} tone="bg-status-today/15 text-status-today" />
      </div>

      <section className="rounded-2xl border border-border bg-card text-card-foreground">
        <header className="border-b border-border px-5 py-4">
          <h2 className="text-base font-semibold">Histórico de movimentações</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Consulte entradas, saídas e ajustes. Movimentações não podem ser editadas ou excluídas; correções são feitas por novas movimentações.
          </p>
        </header>

        <div className="flex flex-col gap-3 border-b border-border px-5 py-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-6">
            <div className="flex flex-col gap-1">
              <label htmlFor="history-from" className="text-xs text-muted-foreground">Período — de</label>
              <input id="history-from" type="date" value={dateFrom} onChange={(event) => { setDateFrom(event.target.value); setPage(1) }} className={INPUT_CLASS} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="history-to" className="text-xs text-muted-foreground">Período — até</label>
              <input id="history-to" type="date" value={dateTo} onChange={(event) => { setDateTo(event.target.value); setPage(1) }} className={INPUT_CLASS} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="history-name" className="text-xs text-muted-foreground">Nome do material</label>
              <input id="history-name" value={nameFilter} onChange={(event) => { setNameFilter(event.target.value); setPage(1) }} className={INPUT_CLASS} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="history-category" className="text-xs text-muted-foreground">Categoria</label>
              <select id="history-category" value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(1) }} className={INPUT_CLASS}>
                <option value="all">Todas</option>
                <option value="packaging">Embalagem</option>
                <option value="accessory">Acessório</option>
                <option value="filament">Filamento</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="history-type" className="text-xs text-muted-foreground">Tipo de movimentação</label>
              <select id="history-type" value={typeFilter} onChange={(event) => { setTypeFilter(event.target.value); setPage(1) }} className={INPUT_CLASS}>
                <option value="all">Todos</option>
                {STOCK_MOVEMENT_TYPES.map((type) => (
                  <option key={type} value={type}>{STOCK_MOVEMENT_LABELS[type]}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="history-supplier" className="text-xs text-muted-foreground">Fornecedor</label>
              <select id="history-supplier" value={supplierFilter} onChange={(event) => { setSupplierFilter(event.target.value); setPage(1) }} className={INPUT_CLASS}>
                <option value="all">Todos</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
                ))}
              </select>
            </div>
          </div>
          {hasFilters ? (
            <div>
              <Button type="button" variant="outline" size="sm" onClick={clearFilters}>Limpar filtros</Button>
            </div>
          ) : null}
        </div>

        {filtered.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <History className="mx-auto size-6 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">
              {movements.length === 0 ? "Nenhuma movimentação registrada." : "Nenhuma movimentação encontrada com os filtros aplicados."}
            </p>
            {movements.length > 0 && hasFilters ? (
              <Button type="button" variant="outline" size="sm" className="mt-3" onClick={clearFilters}>Limpar filtros</Button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="px-5 py-2.5 font-medium">Data e horário</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Material</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Categoria</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Tipo</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Qtd. movimentada</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Saldo anterior</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Saldo atualizado</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Motivo</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Responsável</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((movement) => {
                  const imageUrl = stockImageUrl(movement.itemImagePath)
                  return (
                    <tr key={movement.id} className="border-b border-border last:border-b-0">
                      <td className="px-5 py-3 whitespace-nowrap text-muted-foreground">{formatDateTime(movement.occurredAt)}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          {imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- miniatura privada servida com autenticação
                            <img src={imageUrl} alt="" className="size-8 shrink-0 rounded-lg bg-muted object-cover" />
                          ) : (
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                              <Package className="size-3.5" />
                            </span>
                          )}
                          <span className="font-medium">{movement.itemName}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">{CATEGORY_LABELS[movement.category]}</td>
                      <td className="px-3 py-3">
                        <span className={MOVEMENT_BADGES[movement.type]}>{STOCK_MOVEMENT_LABELS[movement.type]}</span>
                      </td>
                      <td className="px-3 py-3">
                        {movement.type === "adjustment" && movement.quantity > 0 ? "+" : ""}
                        {formatQuantity(movement.quantity)}
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">{movement.previousBalance === null ? "—" : formatQuantity(movement.previousBalance)}</td>
                      <td className="px-3 py-3">{movement.newBalance === null ? "—" : formatQuantity(movement.newBalance)}</td>
                      <td className="max-w-[220px] truncate px-3 py-3 text-muted-foreground" title={movement.reason}>{movement.reason || "—"}</td>
                      <td className="px-3 py-3 text-muted-foreground">{movement.createdByName || movement.createdByEmail || "—"}</td>
                      <td className="px-5 py-3 text-right">
                        <button type="button" className={ICON_BUTTON} title="Ver detalhes" aria-label="Ver detalhes da movimentação" onClick={() => setDetail(movement)}>
                          <Eye className="size-4" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {filtered.length > 0 ? (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 text-xs text-muted-foreground">
            <span>Mostrando {pageItems.length} de {filtered.length} {filtered.length === 1 ? "movimentação" : "movimentações"}</span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Anterior</Button>
              <span>Página {currentPage} de {pageCount}</span>
              <Button type="button" variant="outline" size="sm" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>Próxima</Button>
            </div>
          </footer>
        ) : null}
      </section>

      {detail ? <MovementDetailsDialog movement={detail} onClose={() => setDetail(null)} /> : null}
    </div>
  )
}
