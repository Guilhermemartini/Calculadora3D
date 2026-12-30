"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import {
  ArrowRight,
  Banknote,
  Ban,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Eye,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Undo2,
} from "lucide-react"
import { listSales, type SaleListResult, type SaleListRow } from "@/app/actions/sales"
import { formatBRL } from "@/lib/calc"
import { formatDateBR, SALE_SOURCE_LABELS } from "@/lib/sales-finance"
import { Button, buttonVariants } from "@/components/ui/button"
import { Field, Select, TextInput } from "@/components/form-controls"
import { SaleDeliveryStatusBadge, SaleStatusBadge } from "@/components/sales/sale-badges"
import { cn } from "@/lib/utils"

type FilterState = {
  from: string
  to: string
  source: string
  paymentStatus: string
  deliveryStatus: string
  search: string
  page: number
}

const EMPTY_FILTERS: FilterState = {
  from: "",
  to: "",
  source: "",
  paymentStatus: "",
  deliveryStatus: "",
  search: "",
  page: 1,
}

const SOURCE_OPTIONS = [
  { value: "", label: "Todas as origens" },
  { value: "standalone", label: "Venda avulsa" },
  { value: "schedule", label: "Agendamento" },
]

const PAYMENT_OPTIONS = [
  { value: "", label: "Todos os status" },
  { value: "pending", label: "Pendente" },
  { value: "partial", label: "Parcial" },
  { value: "paid", label: "Pago" },
  { value: "overdue", label: "Vencido" },
  { value: "cancelled", label: "Cancelado" },
]

const DELIVERY_OPTIONS = [
  { value: "", label: "Todos" },
  { value: "none", label: "Sem entrega vinculada" },
  { value: "pending", label: "A fazer" },
  { value: "in_progress", label: "Em produção" },
  { value: "done", label: "Concluído" },
  { value: "cancelled", label: "Cancelado" },
]

function hasActiveFilters(filters: FilterState): boolean {
  return Boolean(
    filters.from || filters.to || filters.source || filters.paymentStatus || filters.deliveryStatus || filters.search,
  )
}

function SummaryCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string
  value: string
  icon: typeof Receipt
  tone?: "primary" | "done" | "muted"
}) {
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-3.5">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate text-xs font-medium">{label}</span>
      </div>
      <p
        className={cn(
          "mt-1.5 text-lg font-semibold tracking-tight tabular-nums",
          tone === "primary" && "text-primary",
          tone === "done" && "text-status-done",
          tone === "muted" && "text-muted-foreground",
        )}
      >
        {value}
      </p>
    </div>
  )
}

function SaleRow({ row }: { row: SaleListRow }) {
  const isCancelled = row.status === "cancelled"
  return (
    <tr className="border-b border-border/70 last:border-0 hover:bg-muted/40">
      <td className="px-3 py-3 align-middle font-mono text-xs text-muted-foreground whitespace-nowrap">{row.code}</td>
      <td className="max-w-56 px-3 py-3 align-middle">
        <p className="truncate text-sm font-medium text-foreground">{row.title}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {row.customerName ?? "Sem cliente informado"} · {SALE_SOURCE_LABELS[row.source]}
          {row.agendaCode ? ` · Agenda ${row.agendaCode}` : ""}
        </p>
      </td>
      <td className="px-3 py-3 align-middle text-sm whitespace-nowrap text-muted-foreground">
        {formatDateBR(row.saleDate)}
      </td>
      <td className="px-3 py-3 text-right align-middle text-sm font-medium tabular-nums whitespace-nowrap">
        {formatBRL(row.finalAmount)}
      </td>
      <td
        className={cn(
          "px-3 py-3 text-right align-middle text-sm tabular-nums whitespace-nowrap",
          !isCancelled && row.balance > 0 ? "font-semibold text-primary" : "text-muted-foreground",
        )}
      >
        {formatBRL(row.balance)}
      </td>
      <td className="px-3 py-3 align-middle whitespace-nowrap">
        <SaleDeliveryStatusBadge status={row.deliveryStatus} />
      </td>
      <td className="px-3 py-3 align-middle whitespace-nowrap">
        <SaleStatusBadge status={row.status} />
      </td>
      <td className="px-3 py-3 text-right align-middle whitespace-nowrap">
        <Link
          href={`/vendas/${row.id}`}
          aria-label={`Ver detalhes da venda ${row.code}`}
          title="Ver detalhes"
          className={cn(buttonVariants({ variant: "outline", size: "icon" }))}
        >
          <Eye className="size-4" aria-hidden="true" />
        </Link>
      </td>
    </tr>
  )
}

export function SalesManager({ initial }: { initial: SaleListResult }) {
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS)
  const [searchDraft, setSearchDraft] = useState("")

  const { data, isValidating } = useSWR(
    ["sales", filters.from, filters.to, filters.source, filters.paymentStatus, filters.deliveryStatus, filters.search, filters.page],
    () =>
      listSales({
        from: filters.from || undefined,
        to: filters.to || undefined,
        source: filters.source || undefined,
        paymentStatus: filters.paymentStatus || undefined,
        deliveryStatus: filters.deliveryStatus || undefined,
        search: filters.search || undefined,
        page: filters.page,
      }),
    { fallbackData: initial, keepPreviousData: true, revalidateOnFocus: false },
  )

  const result = data ?? initial
  const { summary, rows, page, totalPages, total, pageSize } = result
  const filtersActive = hasActiveFilters(filters)
  const loading = isValidating

  function updateFilter<K extends keyof FilterState>(key: K, value: FilterState[K]) {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }))
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS)
    setSearchDraft("")
  }

  const firstItem = total === 0 ? 0 : (page - 1) * pageSize + 1
  const lastItem = Math.min(total, page * pageSize)

  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Totalizadores financeiros" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <SummaryCard label="Total de vendas" value={String(summary.count)} icon={Receipt} />
        <SummaryCard label="Valor total das vendas" value={formatBRL(summary.totalValue)} icon={CircleDollarSign} />
        <SummaryCard label="Valor recebido" value={formatBRL(summary.received)} icon={Banknote} tone="done" />
        <SummaryCard
          label="Saldo pendente"
          value={formatBRL(summary.pending)}
          icon={CalendarClock}
          tone={summary.pending > 0 ? "primary" : undefined}
        />
        <SummaryCard label="Valor estornado" value={formatBRL(summary.refunded)} icon={Undo2} tone="muted" />
        <SummaryCard label="Valor cancelado" value={formatBRL(summary.cancelled)} icon={Ban} tone="muted" />
      </section>

      <section aria-label="Filtros de vendas" className="rounded-2xl border border-border bg-card p-4">
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            updateFilter("search", searchDraft.trim())
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <Field label="Buscar" htmlFor="sales-search" className="sm:col-span-2 lg:col-span-4">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <div className="[&_input]:pl-9">
                  <TextInput
                    id="sales-search"
                    value={searchDraft}
                    onChange={setSearchDraft}
                    placeholder="Nome, cliente, código da venda ou agendamento"
                  />
                </div>
              </div>
            </Field>
            <Field label="Data inicial" htmlFor="sales-from" className="lg:col-span-2">
              <TextInput id="sales-from" type="date" value={filters.from} onChange={(v) => updateFilter("from", v)} />
            </Field>
            <Field label="Data final" htmlFor="sales-to" className="lg:col-span-2">
              <TextInput id="sales-to" type="date" value={filters.to} onChange={(v) => updateFilter("to", v)} />
            </Field>
            <Field label="Origem" htmlFor="sales-source" className="lg:col-span-2">
              <Select
                id="sales-source"
                value={filters.source}
                onChange={(v) => updateFilter("source", v)}
                options={SOURCE_OPTIONS}
              />
            </Field>
            <Field label="Status do pagamento" htmlFor="sales-payment-status" className="lg:col-span-2">
              <Select
                id="sales-payment-status"
                value={filters.paymentStatus}
                onChange={(v) => updateFilter("paymentStatus", v)}
                options={PAYMENT_OPTIONS}
              />
            </Field>
            <Field label="Status da entrega" htmlFor="sales-delivery-status" className="lg:col-span-3">
              <Select
                id="sales-delivery-status"
                value={filters.deliveryStatus}
                onChange={(v) => updateFilter("deliveryStatus", v)}
                options={DELIVERY_OPTIONS}
              />
            </Field>
            <div className="flex flex-wrap items-end gap-2 lg:col-span-9">
              <Button type="submit" variant="secondary" size="lg" className="h-10 gap-1.5 px-4">
                <Search className="size-4" aria-hidden="true" />
                Buscar
              </Button>
              {filtersActive ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="lg"
                  onClick={clearFilters}
                  className="h-10 gap-1.5 px-4 text-muted-foreground"
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Limpar filtros
                </Button>
              ) : null}
            </div>
          </div>
        </form>
      </section>

      <section aria-label="Lista de vendas" className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="relative overflow-x-auto" aria-busy={loading}>
          <table className="w-full min-w-[840px] border-collapse text-left">
            <caption className="sr-only">
              Vendas encontradas com código, cliente, origem, data, valores, status da entrega, status do pagamento e
              acesso aos detalhes
            </caption>
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                <th scope="col" className="px-3 py-2.5">
                  Código
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Venda / Cliente
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Data
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  Valor total
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  Saldo pendente
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Entrega
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Pagamento
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody className={cn("transition-opacity", loading && "opacity-60")}>
              {rows.length > 0 ? (
                rows.map((row) => <SaleRow key={row.id} row={row} />)
              ) : (
                <tr>
                  <td colSpan={8} className="px-6 py-14 text-center">
                    <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                      <Receipt className="size-5" aria-hidden="true" />
                    </span>
                    <p className="mt-4 text-base font-medium">
                      {filtersActive ? "Nenhuma venda encontrada" : "Nenhuma venda registrada ainda"}
                    </p>
                    <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted-foreground text-pretty">
                      {filtersActive
                        ? "Ajuste os filtros para localizar outras vendas ou limpe os filtros aplicados."
                        : "Crie uma venda avulsa para começar a registrar recebimentos, descontos e estornos."}
                    </p>
                    <div className="mt-5 flex justify-center">
                      {filtersActive ? (
                        <Button variant="outline" onClick={clearFilters} className="gap-1.5">
                          <RotateCcw className="size-4" aria-hidden="true" />
                          Limpar filtros
                        </Button>
                      ) : (
                        <Link href="/vendas/nova" className={cn(buttonVariants(), "gap-1.5")}>
                          <Plus className="size-4" aria-hidden="true" />
                          Nova venda
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
          <p className="text-xs text-muted-foreground">
            {total === 0
              ? "Nenhuma venda para exibir"
              : `Exibindo ${firstItem}–${lastItem} de ${total} ${total === 1 ? "venda" : "vendas"}`}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => setFilters((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
              aria-label="Página anterior"
              className="gap-1"
            >
              <ChevronLeft className="size-3.5" aria-hidden="true" />
              Anterior
            </Button>
            <span className="px-1 text-xs font-medium text-muted-foreground tabular-nums" aria-live="polite">
              Página {page} de {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages || loading}
              onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
              aria-label="Próxima página"
              className="gap-1"
            >
              Próxima
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
        </footer>
      </section>

      {rows.length > 0 ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
          O vencimento das vendas considera o prazo configurado em Configurações → Pagamentos; vendas avulsas usam a
          data informada manualmente.
        </p>
      ) : null}
    </div>
  )
}
