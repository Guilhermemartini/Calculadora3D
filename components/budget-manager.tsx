"use client"

import { deleteBudget, listBudgets, type Budget } from "@/app/actions/budgets"
import { Button } from "@/components/ui/button"
import { calculate, DEFAULT_PARAMS, type CalculatorInput, formatBRL, formatTime } from "@/lib/calc"
import { generateQuotePDF } from "@/lib/pdf"
import { readBudgetCalculatorData } from "@/lib/budget-snapshot"
import { formatIsoDate, type CompanyInfo, type QuoteDocumentData } from "@/lib/quote-details"
import { CalendarCheck, CalendarPlus, Edit3, FileBox, FileDown, Trash2 } from "lucide-react"
import { useEffect, useState } from "react"

function deliveryLabel(budget: Budget): string {
  const parts = [formatIsoDate(budget.customer.deliveryDate), budget.customer.deliveryTime].filter(Boolean)
  return parts.join(" · ")
}

function downloadBudgetPDF(budget: Budget, company: CompanyInfo) {
  const savedData = readBudgetCalculatorData(budget.snapshotData)
  const legacyFinishing = budget.finishes.find((finish) => ["Lixar", "Pintar", "Lixar e Pintar"].includes(finish.name))?.name
  const input: CalculatorInput = savedData?.input ?? {
    filamentOnly: false,
    weight: budget.weight,
    hours: budget.hours,
    minutes: budget.minutes,
    material: "PLA",
    filamentPricePerKg: 100,
    quantity: 1,
    additionalCostsQuantity: 1,
    profitOnAdditionalCosts: false,
    finishing: legacyFinishing === "Lixar e Pintar" ? "both" : legacyFinishing === "Lixar" ? "sanding" : legacyFinishing === "Pintar" ? "painting" : "none",
    additionalCosts: budget.finishes.some((finish) => finish.name === "Embalagem")
      ? budget.finishes.some((finish) => finish.name === "Acessório") ? "both" : "packaging"
      : budget.finishes.some((finish) => finish.name === "Acessório") ? "accessory" : "none",
    urgency: "normal",
    discountValue: 0,
    discountType: "brl",
    discountNote: "",
    surchargeValue: 0,
    surchargeType: "brl",
    surchargeNote: "",
    freightEnabled: budget.freightEnabled,
    freightOrigin: budget.origin ?? "",
    freightDestination: budget.destination ?? "",
    freightDistanceKm: budget.distanceKm,
    vehicle: budget.vehicle === "motorcycle" ? "motorcycle" : "car",
  }
  const params = savedData?.params ?? {
    ...DEFAULT_PARAMS,
    freightEnabled: budget.freightEnabled,
    freightOrigin: budget.origin ?? "",
    freightDestination: budget.destination ?? "",
    freightDistanceKm: budget.distanceKm,
    vehicle: budget.vehicle === "motorcycle" ? "motorcycle" : "car",
  }
  const result = calculate(input, params)
  const quote: QuoteDocumentData = {
    budgetName: budget.name,
    budgetNumber: budget.id.slice(0, 8).toUpperCase(),
    customer: budget.customer,
    commercial: budget.commercial,
    company,
  }
  generateQuotePDF(input, {
    ...result,
    final: budget.totalValue,
    finalPerPiece: budget.totalValue / Math.max(1, input.quantity),
  }, quote)
}

export function BudgetManager({ company }: { company: CompanyInfo }) {
  const [items, setItems] = useState<Budget[]>([])
  const [selected, setSelected] = useState<Budget | null>(null)
  const [loading, setLoading] = useState(true)

  async function refresh() {
    setLoading(true)
    try { setItems(await listBudgets()) } finally { setLoading(false) }
  }
  useEffect(() => { refresh().catch(() => setLoading(false)) }, [])

  async function remove(id: string) {
    if (!window.confirm("Excluir este orçamento?")) return
    await deleteBudget(id)
    setSelected(null)
    await refresh()
  }

  if (loading) return <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">Carregando orçamentos...</div>
  if (!items.length) return <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center"><FileBox className="mx-auto mb-3 size-9 text-muted-foreground" /><p className="text-sm text-muted-foreground">Nenhum orçamento salvo.</p><Button className="mt-4" onClick={() => window.location.assign("/")}>Criar orçamento</Button></div>

  return <>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <button type="button" className="block w-full text-left" onClick={() => setSelected(item)}>
          {item.snapshotData ? <img src={item.snapshotData} alt={`Preview de ${item.name}`} className="h-40 w-full bg-muted object-cover" /> : <div className="flex h-40 items-center justify-center bg-muted"><FileBox className="size-10 text-muted-foreground" /></div>}
          <div className="p-4">
            <h2 className="truncate font-semibold">{item.name}</h2>
            {item.customer.name ? <p className="mt-1 truncate text-sm text-muted-foreground">{item.customer.name}</p> : null}
            {deliveryLabel(item) ? <p className="mt-1 text-xs text-muted-foreground">Entrega: <span className="font-medium text-foreground">{deliveryLabel(item)}</span></p> : null}
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground"><span>Tempo<strong className="mt-1 block text-foreground">{formatTime(item.hours * 60 + item.minutes)}</strong></span><span>Peso<strong className="mt-1 block text-foreground">{item.weight} g</strong></span></div>
            <p className="mt-3 text-lg font-semibold text-primary">{formatBRL(item.totalValue)}</p>
          </div>
        </button>
        <div className="flex gap-2 border-t border-border p-3"><Button variant="outline" size="sm" className="flex-1" onClick={() => window.location.assign(`/?budget=${item.id}`)}><Edit3 /> Editar</Button><Button variant="ghost" size="icon-sm" onClick={() => downloadBudgetPDF(item, company)} aria-label={`Baixar PDF do orçamento ${item.name}`} title="Baixar PDF"><FileDown /></Button><Button variant="ghost" size="icon-sm" onClick={() => remove(item.id)} aria-label="Excluir orçamento"><Trash2 /></Button></div>
      </article>)}
    </div>
    {selected ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4" role="dialog" aria-modal="true" aria-labelledby="budget-detail-title"><div className="max-h-[90svh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card shadow-xl"><div className="flex items-center justify-between border-b border-border px-5 py-4"><h2 id="budget-detail-title" className="font-semibold">{selected.name}</h2><Button variant="ghost" size="icon-sm" onClick={() => setSelected(null)} aria-label="Fechar">×</Button></div><div className="flex flex-col gap-4 p-5 text-sm"><div className="grid grid-cols-2 gap-3"><Info label="Tempo" value={formatTime(selected.hours * 60 + selected.minutes)} /><Info label="Peso" value={`${selected.weight} g`} /><Info label="Valor da impressão" value={formatBRL(selected.printValue)} /><Info label="Frete" value={selected.freightEnabled ? formatBRL(selected.freightValue) : "Não calculado"} /><Info label="Valor total" value={formatBRL(selected.totalValue)} /></div><div><p className="mb-2 font-medium">Cliente e entrega</p>{selected.customer.name || selected.customer.phone || selected.customer.deliveryDate || selected.customer.deliveryTime ? <div className="grid grid-cols-2 gap-3">{selected.customer.name ? <Info label="Cliente" value={selected.customer.name} /> : null}{selected.customer.phone ? <Info label="Telefone / WhatsApp" value={selected.customer.phone} /> : null}{selected.customer.deliveryDate ? <Info label="Data de entrega" value={formatIsoDate(selected.customer.deliveryDate)} /> : null}{selected.customer.deliveryTime ? <Info label="Horário de entrega" value={selected.customer.deliveryTime} /> : null}</div> : <p className="text-muted-foreground">Nenhum dado de cliente informado.</p>}</div><div><p className="mb-2 font-medium">Acabamentos e adicionais</p>{selected.finishes.length ? <ul className="space-y-2">{selected.finishes.map((finish) => <li key={finish.name} className="flex justify-between rounded-lg bg-muted px-3 py-2"><span>{finish.name}</span><span>{formatBRL(finish.value)}</span></li>)}</ul> : <p className="text-muted-foreground">Nenhum acabamento ou adicional.</p>}</div>{selected.freightEnabled ? <div className="rounded-xl bg-muted p-3 text-muted-foreground">{selected.origin} → {selected.destination} · {selected.distanceKm} km · {selected.vehicle === "motorcycle" ? "Moto" : "Carro"}</div> : null}<div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">{selected.stlFileName && selected.stlFileData ? <a className="inline-flex w-fit items-center rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted" href={`/api/budgets-stl/download?id=${encodeURIComponent(selected.id)}`}>Baixar STL · {selected.stlFileName}</a> : <p className="text-xs text-muted-foreground">Nenhum STL anexado</p>}{selected.agendaTaskId ? <Button variant="outline" onClick={() => window.location.assign(`/agenda?task=${encodeURIComponent(selected.agendaTaskId ?? "")}`)}><CalendarCheck /> Visualizar tarefa</Button> : <Button onClick={() => window.location.assign(`/agenda?fromBudget=${encodeURIComponent(selected.id)}`)}><CalendarPlus /> Criar tarefa</Button>}</div></div></div></div> : null}
  </>
}

function Info({ label, value }: { label: string; value: string }) { return <div className="rounded-xl bg-muted p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-semibold">{value}</p></div> }
