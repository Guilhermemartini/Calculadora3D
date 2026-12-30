"use client"

import { migrateLegacyCost, setStockItemStatus } from "@/app/actions/stock"
import { NumberInput, TextInput } from "@/components/form-controls"
import { DialogShell } from "@/components/stock/dialog-shell"
import { ItemFormDialog } from "@/components/stock/item-form-dialog"
import { StockMovementDialog } from "@/components/stock/stock-movement-dialog"
import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { formatBRL } from "@/lib/calc"
import {
  formatQuantity,
  roundMoney,
  STOCK_CATEGORY_LABELS,
  STOCK_CATEGORY_PLURALS,
  STOCK_MOVEMENT_LABELS,
  STOCK_SITUATION_LABELS,
  stockImageUrl,
  stockSituation,
  type LegacyCostProposal,
  type StockCategory,
  type StockItem,
  type StockMovement,
  type Supplier,
} from "@/lib/stock"
import { cn } from "@/lib/utils"
import {
  Archive,
  AlertTriangle,
  Boxes,
  Eye,
  History,
  Loader2,
  Package,
  PackageMinus,
  PackagePlus,
  Pencil,
  Plus,
  Power,
  Search,
  SlidersHorizontal,
  TrendingDown,
  Wallet,
} from "lucide-react"

const BADGE_BASE = "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap"
const SITUATION_BADGES: Record<string, string> = {
  normal: `${BADGE_BASE} border-status-done/30 bg-status-done/15 text-status-done`,
  low: `${BADGE_BASE} border-status-today/30 bg-status-today/15 text-status-today`,
  out: `${BADGE_BASE} border-destructive/40 bg-destructive/15 text-destructive`,
}
const STATUS_BADGES: Record<string, string> = {
  active: `${BADGE_BASE} border-status-done/30 bg-status-done/15 text-status-done`,
  inactive: `${BADGE_BASE} border-border bg-muted text-muted-foreground`,
}
const MOVEMENT_BADGES: Record<string, string> = {
  initial: `${BADGE_BASE} border-primary/40 bg-primary/15 text-primary`,
  in: `${BADGE_BASE} border-status-done/30 bg-status-done/15 text-status-done`,
  out: `${BADGE_BASE} border-destructive/40 bg-destructive/15 text-destructive`,
  adjustment: `${BADGE_BASE} border-status-today/30 bg-status-today/15 text-status-today`,
}
const ICON_BUTTON =
  "flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50"
const INPUT_CLASS =
  "h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none transition-colors focus:ring-3 focus:ring-ring/40"

function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
}

function formatDateOnly(iso: string): string {
  const parts = iso.slice(0, 10).split("-")
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso
}

function ItemThumb({ item }: { item: StockItem }) {
  const src = stockImageUrl(item.imagePath)
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- miniatura privada servida com autenticação
    return <img src={src} alt={`Imagem de ${item.name}`} className="size-10 shrink-0 rounded-lg bg-muted object-cover" />
  }
  return (
    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
      <Package className="size-4" />
    </div>
  )
}

type DialogState =
  | { kind: "form"; item: StockItem | null }
  | { kind: "view"; item: StockItem }
  | { kind: "movement"; mode: "in" | "out" | "adjust"; item: StockItem }
  | { kind: "history"; item: StockItem }
  | null

function SummaryCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string
  value: string
  icon: typeof Boxes
  tone: string
}) {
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

function ItemDetailsDialog({ item, onClose }: { item: StockItem; onClose: () => void }) {
  const rows: [string, string][] = [
    ["Tipo", STOCK_CATEGORY_LABELS[item.category]],
    ["Fornecedor", item.supplierName ?? "Sem fornecedor"],
    ["Data da compra", formatDateOnly(item.purchaseDate)],
    ["Quantidade adquirida", formatQuantity(item.quantityAcquired)],
    ["Valor total da compra", formatBRL(item.totalPurchase)],
    ["Custo unitário", formatBRL(roundMoney(item.unitCost))],
    ["Quantidade disponível", formatQuantity(item.quantityAvailable)],
    ["Quantidade mínima", formatQuantity(item.minQuantity)],
    ["Situação do estoque", STOCK_SITUATION_LABELS[stockSituation(item)]],
    ["Status", item.status === "active" ? "Ativo" : "Inativo"],
  ]
  return (
    <DialogShell title={item.name} description="Detalhes do item de estoque" icon={Package} onClose={onClose}>
      <div className="flex flex-col gap-4">
        {stockImageUrl(item.imagePath) ? (
          // eslint-disable-next-line @next/next/no-img-element -- imagem privada servida com autenticação
          <img src={stockImageUrl(item.imagePath) as string} alt={`Imagem de ${item.name}`} className="max-h-56 w-full rounded-xl bg-muted object-contain" />
        ) : null}
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 rounded-xl bg-card px-3 py-2 text-sm">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        {item.description ? (
          <div className="rounded-xl bg-card px-3 py-2 text-sm">
            <p className="mb-1 text-xs text-muted-foreground">Descrição</p>
            <p className="whitespace-pre-line leading-relaxed">{item.description}</p>
          </div>
        ) : null}
        {item.notes ? (
          <div className="rounded-xl bg-card px-3 py-2 text-sm">
            <p className="mb-1 text-xs text-muted-foreground">Observações</p>
            <p className="whitespace-pre-line leading-relaxed">{item.notes}</p>
          </div>
        ) : null}
      </div>
    </DialogShell>
  )
}

function ItemHistoryDialog({
  item,
  movements,
  onClose,
}: {
  item: StockItem
  movements: StockMovement[]
  onClose: () => void
}) {
  const itemMovements = movements.filter((movement) => movement.itemId === item.id)
  return (
    <DialogShell title="Movimentações do material" description={item.name} icon={History} onClose={onClose} size="lg">
      {itemMovements.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma movimentação registrada para este material.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {itemMovements.map((movement) => (
            <li key={movement.id} className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={MOVEMENT_BADGES[movement.type]}>{STOCK_MOVEMENT_LABELS[movement.type]}</span>
                <span className="text-xs text-muted-foreground">{formatDateTime(movement.occurredAt)}</span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <span>
                  <span className="block text-muted-foreground">Quantidade</span>
                  {movement.type === "adjustment" && movement.quantity > 0 ? "+" : ""}
                  {formatQuantity(movement.quantity)}
                </span>
                <span>
                  <span className="block text-muted-foreground">Saldo anterior</span>
                  {movement.previousBalance === null ? "—" : formatQuantity(movement.previousBalance)}
                </span>
                <span>
                  <span className="block text-muted-foreground">Saldo atualizado</span>
                  {movement.newBalance === null ? "—" : formatQuantity(movement.newBalance)}
                </span>
                <span>
                  <span className="block text-muted-foreground">Responsável</span>
                  {movement.createdByName || movement.createdByEmail || "—"}
                </span>
              </div>
              {movement.reason ? <p className="mt-2 text-xs text-muted-foreground">Motivo: {movement.reason}</p> : null}
              {movement.notes ? <p className="mt-1 text-xs text-muted-foreground">Observações: {movement.notes}</p> : null}
            </li>
          ))}
        </ul>
      )}
    </DialogShell>
  )
}

function MigrationCard({
  proposal,
  category,
  onDone,
}: {
  proposal: LegacyCostProposal
  category: StockCategory
  onDone: () => Promise<void> | void
}) {
  const [name, setName] = useState(STOCK_CATEGORY_PLURALS[category])
  const [initialBalance, setInitialBalance] = useState(proposal.quantityAcquired)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [dismissed, setDismissed] = useState(false)

  if (dismissed) return null

  async function handleMigrate() {
    setError("")
    setSaving(true)
    try {
      await migrateLegacyCost({ category, name, initialBalance })
      await onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível migrar os custos.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="rounded-2xl border border-primary/40 bg-primary/5 p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <Archive className="size-4 text-primary" />
        Migrar custos dos Parâmetros avançados
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        Encontramos {formatQuantity(proposal.quantityAcquired)} unidades de {STOCK_CATEGORY_PLURALS[category].toLowerCase()} por{" "}
        {formatBRL(proposal.totalPurchase)} nos Parâmetros avançados da calculadora (custo unitário {formatBRL(proposal.unitCost)}).
        Confirme o saldo inicial disponível hoje para concluir a migração. Os dados antigos serão preservados.
      </p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_200px_auto] sm:items-end">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="migration-name" className="text-xs font-medium text-foreground/90">Nome do item</label>
          <TextInput id="migration-name" value={name} onChange={setName} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="migration-balance" className="text-xs font-medium text-foreground/90">Saldo inicial confirmado</label>
          <NumberInput id="migration-balance" value={initialBalance} onChange={setInitialBalance} min={0} step="any" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="lg" onClick={() => void handleMigrate()} disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : <Archive />}
            Confirmar migração
          </Button>
          <Button type="button" variant="outline" size="lg" onClick={() => setDismissed(true)} disabled={saving}>
            Agora não
          </Button>
        </div>
      </div>
      {error ? <p role="alert" className="mt-2 text-xs text-destructive">{error}</p> : null}
    </section>
  )
}

export function StockItemsPanel({
  category,
  items,
  suppliers,
  movements,
  proposals,
  onRefresh,
  onSupplierCreated,
}: {
  category: StockCategory
  items: StockItem[]
  suppliers: Supplier[]
  movements: StockMovement[]
  proposals: LegacyCostProposal[]
  onRefresh: () => Promise<void>
  onSupplierCreated: (supplier: Supplier) => void
}) {
  const [search, setSearch] = useState("")
  const [supplierFilter, setSupplierFilter] = useState("all")
  const [situationFilter, setSituationFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [page, setPage] = useState(1)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState("")
  const PAGE_SIZE = 10

  const categoryItems = useMemo(() => items.filter((item) => item.category === category), [items, category])
  const proposal = proposals.find((item) => item.category === category) ?? null

  const summary = useMemo(() => {
    let low = 0
    let out = 0
    let value = 0
    for (const item of categoryItems) {
      const situation = stockSituation(item)
      if (situation === "low") low += 1
      if (situation === "out") out += 1
      value += item.quantityAvailable * item.unitCost
    }
    return { total: categoryItems.length, low, out, value: roundMoney(value) }
  }, [categoryItems])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return categoryItems.filter((item) => {
      if (term && !item.name.toLowerCase().includes(term)) return false
      if (supplierFilter === "none" && item.supplierId) return false
      if (supplierFilter !== "all" && supplierFilter !== "none" && item.supplierId !== supplierFilter) return false
      if (situationFilter !== "all" && stockSituation(item) !== situationFilter) return false
      if (statusFilter !== "all" && item.status !== statusFilter) return false
      return true
    })
  }, [categoryItems, search, supplierFilter, situationFilter, statusFilter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const hasFilters = Boolean(search) || supplierFilter !== "all" || situationFilter !== "all" || statusFilter !== "all"

  function clearFilters() {
    setSearch("")
    setSupplierFilter("all")
    setSituationFilter("all")
    setStatusFilter("all")
    setPage(1)
  }

  async function toggleStatus(item: StockItem) {
    setBusyId(item.id)
    setActionError("")
    try {
      const nextStatus = item.status === "active" ? "inactive" : "active"
      await setStockItemStatus(item.id, nextStatus)
      await onRefresh()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Não foi possível atualizar o status do item.")
    } finally {
      setBusyId(null)
    }
  }

  async function handleChanged() {
    setDialog(null)
    await onRefresh()
  }

  return (
    <div className="flex flex-col gap-4">
      {proposal ? <MigrationCard proposal={proposal} category={category} onDone={onRefresh} /> : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label={`Total de materiais — ${STOCK_CATEGORY_PLURALS[category]}`} value={formatQuantity(summary.total)} icon={Boxes} tone="bg-primary/15 text-primary" />
        <SummaryCard label="Materiais com estoque baixo" value={formatQuantity(summary.low)} icon={TrendingDown} tone="bg-status-today/15 text-status-today" />
        <SummaryCard label="Materiais sem estoque" value={formatQuantity(summary.out)} icon={AlertTriangle} tone="bg-destructive/15 text-destructive" />
        <SummaryCard label="Valor estimado do estoque" value={formatBRL(summary.value)} icon={Wallet} tone="bg-status-done/15 text-status-done" />
      </div>

      <section className="rounded-2xl border border-border bg-card text-card-foreground">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">{STOCK_CATEGORY_PLURALS[category]} em estoque</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Indicadores e listagem referentes a {STOCK_CATEGORY_PLURALS[category].toLowerCase()}.</p>
          </div>
          <button
            type="button"
            onClick={() => setDialog({ kind: "form", item: null })}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            <Plus className="size-4" />
            Cadastrar item
          </button>
        </header>

        <div className="flex flex-col gap-3 border-b border-border px-5 py-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
              <input
                aria-label="Buscar por nome do item"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPage(1)
                }}
                placeholder="Buscar por nome do item"
                className={`${INPUT_CLASS} pl-9`}
              />
            </div>
            <select
              aria-label="Filtrar por fornecedor"
              value={supplierFilter}
              onChange={(event) => {
                setSupplierFilter(event.target.value)
                setPage(1)
              }}
              className={INPUT_CLASS}
            >
              <option value="all">Todos os fornecedores</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
              ))}
              <option value="none">Sem fornecedor</option>
            </select>
            <select
              aria-label="Filtrar por situação do estoque"
              value={situationFilter}
              onChange={(event) => {
                setSituationFilter(event.target.value)
                setPage(1)
              }}
              className={INPUT_CLASS}
            >
              <option value="all">Todas as situações</option>
              <option value="normal">Estoque normal</option>
              <option value="low">Estoque baixo</option>
              <option value="out">Sem estoque</option>
            </select>
            <select
              aria-label="Filtrar por status do cadastro"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value)
                setPage(1)
              }}
              className={INPUT_CLASS}
            >
              <option value="all">Todos os status</option>
              <option value="active">Ativo</option>
              <option value="inactive">Inativo</option>
            </select>
          </div>
          {hasFilters ? (
            <div>
              <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
                Limpar filtros
              </Button>
            </div>
          ) : null}
        </div>

        {actionError ? (
          <p role="alert" className="mx-5 mt-3 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {actionError}
          </p>
        ) : null}

        {categoryItems.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <Package className="mx-auto size-6 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">Nenhum item cadastrado em {STOCK_CATEGORY_PLURALS[category].toLowerCase()}.</p>
            <p className="mt-1 text-xs text-muted-foreground">Cadastre o primeiro item para controlar saldo, custo unitário e movimentações.</p>
            <Button type="button" size="lg" className="mt-4" onClick={() => setDialog({ kind: "form", item: null })}>
              <Plus />
              Cadastrar item de estoque
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium">Nenhum item encontrado com os filtros aplicados.</p>
            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={clearFilters}>
              Limpar filtros
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1020px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="px-5 py-2.5 font-medium">Item</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Fornecedor</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Custo unitário</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Qtd. disponível</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Qtd. mínima</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Situação</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((item) => {
                  const situation = stockSituation(item)
                  return (
                    <tr key={item.id} className="border-b border-border last:border-b-0">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <ItemThumb item={item} />
                          <div className="min-w-0">
                            <p className="truncate font-medium">{item.name}</p>
                            {item.status === "inactive" ? (
                              <p className="text-xs text-muted-foreground">Indisponível para novas seleções</p>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">{item.supplierName ?? "—"}</td>
                      <td className="px-3 py-3">{formatBRL(roundMoney(item.unitCost))}</td>
                      <td className="px-3 py-3">{formatQuantity(item.quantityAvailable)}</td>
                      <td className="px-3 py-3 text-muted-foreground">{formatQuantity(item.minQuantity)}</td>
                      <td className="px-3 py-3">
                        <span className={SITUATION_BADGES[situation]}>{STOCK_SITUATION_LABELS[situation]}</span>
                      </td>
                      <td className="px-3 py-3">
                        <span className={STATUS_BADGES[item.status]}>{item.status === "active" ? "Ativo" : "Inativo"}</span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-0.5">
                          <button type="button" className={ICON_BUTTON} title="Visualizar" aria-label={`Visualizar ${item.name}`} onClick={() => setDialog({ kind: "view", item })}>
                            <Eye className="size-4" />
                          </button>
                          <button type="button" className={ICON_BUTTON} title="Editar" aria-label={`Editar ${item.name}`} onClick={() => setDialog({ kind: "form", item })}>
                            <Pencil className="size-4" />
                          </button>
                          <button type="button" className={ICON_BUTTON} title="Registrar entrada" aria-label={`Registrar entrada para ${item.name}`} onClick={() => setDialog({ kind: "movement", mode: "in", item })}>
                            <PackagePlus className="size-4" />
                          </button>
                          <button type="button" className={ICON_BUTTON} title="Registrar saída" aria-label={`Registrar saída de ${item.name}`} onClick={() => setDialog({ kind: "movement", mode: "out", item })}>
                            <PackageMinus className="size-4" />
                          </button>
                          <button type="button" className={ICON_BUTTON} title="Ajustar estoque" aria-label={`Ajustar estoque de ${item.name}`} onClick={() => setDialog({ kind: "movement", mode: "adjust", item })}>
                            <SlidersHorizontal className="size-4" />
                          </button>
                          <button type="button" className={ICON_BUTTON} title="Consultar movimentações" aria-label={`Consultar movimentações de ${item.name}`} onClick={() => setDialog({ kind: "history", item })}>
                            <History className="size-4" />
                          </button>
                          <button
                            type="button"
                            className={ICON_BUTTON}
                            title={item.status === "active" ? "Inativar" : "Ativar"}
                            aria-label={item.status === "active" ? `Inativar ${item.name}` : `Ativar ${item.name}`}
                            disabled={busyId === item.id}
                            onClick={() => void toggleStatus(item)}
                          >
                            <Power className="size-4" />
                          </button>
                        </div>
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
            <span>
              Mostrando {pageItems.length} de {filtered.length} {filtered.length === 1 ? "item" : "itens"}
            </span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
                Anterior
              </Button>
              <span>Página {currentPage} de {pageCount}</span>
              <Button type="button" variant="outline" size="sm" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>
                Próxima
              </Button>
            </div>
          </footer>
        ) : null}
      </section>

      {dialog?.kind === "form" ? (
        <ItemFormDialog
          category={category}
          item={dialog.item}
          suppliers={suppliers}
          onClose={() => setDialog(null)}
          onSaved={() => void handleChanged()}
          onSupplierCreated={onSupplierCreated}
        />
      ) : null}
      {dialog?.kind === "view" ? <ItemDetailsDialog item={dialog.item} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === "history" ? (
        <ItemHistoryDialog item={dialog.item} movements={movements} onClose={() => setDialog(null)} />
      ) : null}
      {dialog?.kind === "movement" ? (
        <StockMovementDialog
          mode={dialog.mode}
          item={dialog.item}
          suppliers={suppliers}
          onClose={() => setDialog(null)}
          onDone={() => void handleChanged()}
        />
      ) : null}
    </div>
  )
}
