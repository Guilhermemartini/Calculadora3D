"use client"

import { setSupplierStatus } from "@/app/actions/suppliers"
import { DialogShell } from "@/components/stock/dialog-shell"
import { SupplierFormDialog } from "@/components/stock/supplier-form-dialog"
import { Button } from "@/components/ui/button"
import {
  formatQuantity,
  STOCK_CATEGORY_LABELS,
  SUPPLIER_CATEGORIES,
  SUPPLIER_CATEGORY_LABELS,
  stockSituation,
  type StockItem,
  type Supplier,
} from "@/lib/stock"
import { Eye, PackageSearch, Pencil, Plus, Power, Search, Truck } from "lucide-react"
import { useMemo, useState } from "react"

const INPUT_CLASS =
  "h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none transition-colors focus:ring-3 focus:ring-ring/40"
const BADGE_BASE = "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap"
const STATUS_BADGES: Record<string, string> = {
  active: `${BADGE_BASE} border-status-done/30 bg-status-done/15 text-status-done`,
  inactive: `${BADGE_BASE} border-border bg-muted text-muted-foreground`,
}
const ICON_BUTTON =
  "flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50"

function SupplierDetailsDialog({ supplier, onClose }: { supplier: Supplier; onClose: () => void }) {
  const rows: [string, string][] = [
    ["Nome do fornecedor", supplier.name],
    ["Razão social", supplier.legalName || "—"],
    ["CPF ou CNPJ", supplier.taxId || "—"],
    ["Telefone", supplier.phone || "—"],
    ["WhatsApp", supplier.whatsapp || "—"],
    ["E-mail", supplier.email || "—"],
    ["Site", supplier.website || "—"],
    ["Categorias", supplier.categories.map((category) => SUPPLIER_CATEGORY_LABELS[category]).join(", ") || "—"],
    ["Status", supplier.status === "active" ? "Ativo" : "Inativo"],
    ["Materiais vinculados", formatQuantity(supplier.linkedItems)],
  ]
  return (
    <DialogShell title={supplier.name} description="Detalhes do fornecedor" icon={Truck} onClose={onClose}>
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 rounded-xl bg-card px-3 py-2 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      {supplier.notes ? (
        <div className="mt-3 rounded-xl bg-card px-3 py-2 text-sm">
          <p className="mb-1 text-xs text-muted-foreground">Observações</p>
          <p className="whitespace-pre-line leading-relaxed">{supplier.notes}</p>
        </div>
      ) : null}
    </DialogShell>
  )
}

function LinkedItemsDialog({ supplier, items, onClose }: { supplier: Supplier; items: StockItem[]; onClose: () => void }) {
  const linked = items.filter((item) => item.supplierId === supplier.id)
  return (
    <DialogShell title="Materiais vinculados" description={supplier.name} icon={PackageSearch} onClose={onClose}>
      {linked.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Nenhum material vinculado a este fornecedor.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {linked.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm">
              <div>
                <p className="font-medium">{item.name}</p>
                <p className="text-xs text-muted-foreground">{STOCK_CATEGORY_LABELS[item.category]}</p>
              </div>
              <div className="text-right text-xs">
                <p>Saldo: {formatQuantity(item.quantityAvailable)}</p>
                <p className="text-muted-foreground">{stockSituation(item) === "out" ? "Sem estoque" : item.status === "active" ? "Ativo" : "Inativo"}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </DialogShell>
  )
}

export function SuppliersPanel({
  suppliers,
  items,
  onRefresh,
}: {
  suppliers: Supplier[]
  items: StockItem[]
  onRefresh: () => Promise<void>
}) {
  const [search, setSearch] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [form, setForm] = useState<{ supplier: Supplier | null } | null>(null)
  const [detail, setDetail] = useState<Supplier | null>(null)
  const [linkedView, setLinkedView] = useState<Supplier | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState("")

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return suppliers.filter((supplier) => {
      if (term && !supplier.name.toLowerCase().includes(term)) return false
      if (categoryFilter !== "all" && !supplier.categories.includes(categoryFilter as Supplier["categories"][number])) return false
      if (statusFilter !== "all" && supplier.status !== statusFilter) return false
      return true
    })
  }, [suppliers, search, categoryFilter, statusFilter])

  const hasFilters = Boolean(search) || categoryFilter !== "all" || statusFilter !== "all"

  function clearFilters() {
    setSearch("")
    setCategoryFilter("all")
    setStatusFilter("all")
  }

  async function toggleStatus(supplier: Supplier) {
    setBusyId(supplier.id)
    setError("")
    try {
      const nextStatus = supplier.status === "active" ? "inactive" : "active"
      await setSupplierStatus(supplier.id, nextStatus)
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível atualizar o fornecedor.")
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-2xl border border-border bg-card text-card-foreground">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">Fornecedores</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Vincule fornecedores aos materiais e compras. Fornecedores inativados preservam os vínculos históricos.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setForm({ supplier: null })}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            <Plus className="size-4" />
            Cadastrar fornecedor
          </button>
        </header>

        <div className="flex flex-col gap-3 border-b border-border px-5 py-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
              <input
                aria-label="Buscar por nome do fornecedor"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar por nome"
                className={`${INPUT_CLASS} pl-9`}
              />
            </div>
            <select aria-label="Filtrar por categoria" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className={INPUT_CLASS}>
              <option value="all">Todas as categorias</option>
              {SUPPLIER_CATEGORIES.map((category) => (
                <option key={category} value={category}>{SUPPLIER_CATEGORY_LABELS[category]}</option>
              ))}
            </select>
            <select aria-label="Filtrar por status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={INPUT_CLASS}>
              <option value="all">Todos os status</option>
              <option value="active">Ativo</option>
              <option value="inactive">Inativo</option>
            </select>
          </div>
          {hasFilters ? (
            <div>
              <Button type="button" variant="outline" size="sm" onClick={clearFilters}>Limpar filtros</Button>
            </div>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="mx-5 mt-3 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
        ) : null}

        {suppliers.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <Truck className="mx-auto size-6 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">Nenhum fornecedor cadastrado.</p>
            <p className="mt-1 text-xs text-muted-foreground">Cadastre fornecedores para vinculá-los aos materiais e às compras.</p>
            <Button type="button" size="lg" className="mt-4" onClick={() => setForm({ supplier: null })}>
              <Plus />
              Cadastrar fornecedor
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium">Nenhum fornecedor encontrado com os filtros aplicados.</p>
            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={clearFilters}>Limpar filtros</Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="px-5 py-2.5 font-medium">Nome do fornecedor</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Categoria</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Telefone ou WhatsApp</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">E-mail</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Materiais vinculados</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((supplier) => (
                  <tr key={supplier.id} className="border-b border-border last:border-b-0">
                    <td className="px-5 py-3 font-medium">{supplier.name}</td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {supplier.categories.map((category) => SUPPLIER_CATEGORY_LABELS[category]).join(", ") || "—"}
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">{supplier.whatsapp || supplier.phone || "—"}</td>
                    <td className="px-3 py-3 text-muted-foreground">{supplier.email || "—"}</td>
                    <td className="px-3 py-3">{formatQuantity(supplier.linkedItems)}</td>
                    <td className="px-3 py-3">
                      <span className={STATUS_BADGES[supplier.status]}>{supplier.status === "active" ? "Ativo" : "Inativo"}</span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-0.5">
                        <button type="button" className={ICON_BUTTON} title="Visualizar" aria-label={`Visualizar ${supplier.name}`} onClick={() => setDetail(supplier)}>
                          <Eye className="size-4" />
                        </button>
                        <button type="button" className={ICON_BUTTON} title="Editar" aria-label={`Editar ${supplier.name}`} onClick={() => setForm({ supplier })}>
                          <Pencil className="size-4" />
                        </button>
                        <button type="button" className={ICON_BUTTON} title="Consultar materiais vinculados" aria-label={`Consultar materiais vinculados a ${supplier.name}`} onClick={() => setLinkedView(supplier)}>
                          <PackageSearch className="size-4" />
                        </button>
                        <button
                          type="button"
                          className={ICON_BUTTON}
                          title={supplier.status === "active" ? "Inativar" : "Ativar"}
                          aria-label={supplier.status === "active" ? `Inativar ${supplier.name}` : `Ativar ${supplier.name}`}
                          disabled={busyId === supplier.id}
                          onClick={() => void toggleStatus(supplier)}
                        >
                          <Power className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {form ? (
        <SupplierFormDialog
          supplier={form.supplier}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null)
            void onRefresh()
          }}
        />
      ) : null}
      {detail ? <SupplierDetailsDialog supplier={detail} onClose={() => setDetail(null)} /> : null}
      {linkedView ? <LinkedItemsDialog supplier={linkedView} items={items} onClose={() => setLinkedView(null)} /> : null}
    </div>
  )
}
