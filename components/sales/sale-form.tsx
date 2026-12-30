"use client"

import { useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertCircle, Loader2, Plus, Save, Trash2 } from "lucide-react"
import { createStandaloneSale } from "@/app/actions/sales"
import { Field, NumberInput, TextArea, TextInput } from "@/components/form-controls"
import { Button, buttonVariants } from "@/components/ui/button"
import { formatBRL } from "@/lib/calc"
import { centsToNumber, formatCents, toCents } from "@/lib/sales-finance"
import { cn } from "@/lib/utils"

type ItemDraft = {
  key: string
  description: string
  quantity: number
  unitPrice: number
}

// Chave estável no primeiro render para o HTML do servidor e do cliente coincidirem.
const FIRST_ITEM_KEY = "item-0"

function newItem(key?: string): ItemDraft {
  return { key: key ?? crypto.randomUUID(), description: "", quantity: 1, unitPrice: 0 }
}

function itemSubtotalCents(item: ItemDraft): number {
  return Math.round(item.quantity * toCents(item.unitPrice))
}

export function SaleForm({ today }: { today: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [title, setTitle] = useState("")
  const [customerName, setCustomerName] = useState("")
  const [saleDate, setSaleDate] = useState(today)
  const [dueDate, setDueDate] = useState("")
  const [notes, setNotes] = useState("")
  const [items, setItems] = useState<ItemDraft[]>(() => [newItem(FIRST_ITEM_KEY)])
  const [error, setError] = useState<string | null>(null)

  const totalCents = useMemo(() => items.reduce((total, item) => total + itemSubtotalCents(item), 0), [items])

  function updateItem(key: string, patch: Partial<ItemDraft>) {
    setItems((prev) => prev.map((item) => (item.key === key ? { ...item, ...patch } : item)))
  }

  function removeItem(key: string) {
    setItems((prev) => (prev.length > 1 ? prev.filter((item) => item.key !== key) : prev))
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setError(null)

    if (!title.trim()) {
      setError("Informe o título da venda.")
      return
    }
    if (!saleDate) {
      setError("Informe a data da venda.")
      return
    }
    const invalidItem = items.findIndex((item) => !item.description.trim())
    if (invalidItem >= 0) {
      setError(`Informe a descrição do item ${invalidItem + 1}.`)
      return
    }
    const zeroQuantity = items.findIndex((item) => !Number.isFinite(item.quantity) || item.quantity <= 0)
    if (zeroQuantity >= 0) {
      setError(`Informe uma quantidade maior que zero no item ${zeroQuantity + 1}.`)
      return
    }

    startTransition(async () => {
      try {
        const created = await createStandaloneSale({
          title,
          customerName: customerName || null,
          saleDate,
          dueDate: dueDate || null,
          notes: notes || null,
          items: items.map((item) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          })),
        })
        router.push(`/vendas/${created.id}`)
      } catch (submitError) {
        setError(submitError instanceof Error ? submitError.message : "Não foi possível salvar a venda.")
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex flex-col gap-6">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p className="leading-relaxed text-pretty">{error}</p>
          </div>
        ) : null}

        <section aria-labelledby="sale-general-title" className="rounded-2xl border border-border bg-card p-5">
          <h2 id="sale-general-title" className="text-base font-semibold">
            Dados da venda
          </h2>
          <p className="mt-1 text-sm text-muted-foreground text-pretty">
            Identificação da venda avulsa. O código sequencial é gerado automaticamente ao salvar.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Título da venda" htmlFor="sale-title" className="sm:col-span-2">
              <TextInput id="sale-title" value={title} onChange={setTitle} placeholder="Ex.: Peças personalizadas — lote 1" />
            </Field>
            <Field label="Cliente (opcional)" htmlFor="sale-customer">
              <TextInput id="sale-customer" value={customerName} onChange={setCustomerName} placeholder="Nome do cliente" />
            </Field>
            <Field label="Data da venda" htmlFor="sale-date">
              <TextInput id="sale-date" type="date" value={saleDate} onChange={setSaleDate} />
            </Field>
            <Field
              label="Vencimento (opcional)"
              htmlFor="sale-due-date"
              hint="Vendas avulsas permitem informar o vencimento manualmente. Sem data, a venda não vence."
            >
              <TextInput id="sale-due-date" type="date" value={dueDate} onChange={setDueDate} />
            </Field>
            <Field label="Observações (opcional)" htmlFor="sale-notes" className="sm:col-span-2">
              <TextArea id="sale-notes" value={notes} onChange={setNotes} maxLength={1000} placeholder="Detalhes do pedido, entrega ou combinações" />
            </Field>
          </div>
        </section>

        <section aria-labelledby="sale-items-title" className="rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="sale-items-title" className="text-base font-semibold">
                Itens da venda
              </h2>
              <p className="mt-1 text-sm text-muted-foreground text-pretty">
                Descreva os produtos ou serviços vendidos com quantidade e valor unitário.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setItems((prev) => [...prev, newItem()])}
              disabled={items.length >= 200}
              className="gap-1.5"
            >
              <Plus className="size-4" aria-hidden="true" />
              Adicionar item
            </Button>
          </div>

          <ul className="mt-4 flex flex-col gap-3">
            {items.map((item, index) => {
              const subtotal = itemSubtotalCents(item)
              return (
                <li key={item.key} className="rounded-xl border border-border bg-background/60 p-3.5">
                  <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
                    <Field label="Descrição" htmlFor={`item-desc-${item.key}`} className="sm:col-span-6">
                      <TextInput
                        id={`item-desc-${item.key}`}
                        value={item.description}
                        onChange={(value) => updateItem(item.key, { description: value })}
                        placeholder="Ex.: Suporte para fone de ouvido"
                      />
                    </Field>
                    <Field label="Quantidade" htmlFor={`item-qty-${item.key}`} className="sm:col-span-2">
                      <NumberInput
                        id={`item-qty-${item.key}`}
                        value={item.quantity}
                        onChange={(value) => updateItem(item.key, { quantity: value })}
                        min={0.001}
                        step="any"
                        aria-label={`Quantidade do item ${index + 1}`}
                      />
                    </Field>
                    <Field label="Valor unitário" htmlFor={`item-price-${item.key}`} className="sm:col-span-3">
                      <NumberInput
                        id={`item-price-${item.key}`}
                        value={item.unitPrice}
                        onChange={(value) => updateItem(item.key, { unitPrice: value })}
                        prefix="R$"
                        min={0}
                        step={0.01}
                        allowEmpty
                        aria-label={`Valor unitário do item ${index + 1}`}
                      />
                    </Field>
                    <div className="flex items-center justify-between gap-2 sm:col-span-1 sm:justify-end">
                      <span className="text-sm font-medium tabular-nums sm:hidden">{formatCents(subtotal)}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeItem(item.key)}
                        disabled={items.length === 1}
                        aria-label={`Remover item ${index + 1}`}
                        title={items.length === 1 ? "A venda precisa de ao menos um item" : "Remover item"}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                  <p className="mt-2 hidden text-xs text-muted-foreground sm:block sm:text-right">
                    Subtotal do item {index + 1}:{" "}
                    <span className="font-medium text-foreground tabular-nums">{formatCents(subtotal)}</span>
                  </p>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <aside className="lg:sticky lg:top-6 lg:self-start">
        <section aria-labelledby="sale-summary-title" className="rounded-2xl border border-border bg-card p-5">
          <h2 id="sale-summary-title" className="text-base font-semibold">
            Resumo da venda
          </h2>
          <dl className="mt-4 flex flex-col gap-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Itens</dt>
              <dd className="font-medium tabular-nums">{items.length}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3">
              <dt className="text-muted-foreground">Valor total</dt>
              <dd className="text-xl font-semibold tracking-tight tabular-nums">{formatBRL(centsToNumber(totalCents))}</dd>
            </div>
          </dl>

          <p className="mt-4 text-xs leading-relaxed text-muted-foreground text-pretty">
            A venda avulsa não cria agendamento nem bloqueio de entrega. Após salvar, você poderá registrar pagamentos,
            conceder descontos, gerar cobrança PIX, estornar ou cancelar.
          </p>

          <div className="mt-5 flex flex-col gap-2">
            <Button type="submit" size="lg" disabled={pending} className="w-full gap-1.5">
              {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
              {pending ? "Salvando..." : "Salvar venda"}
            </Button>
            <Link href="/vendas" className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "w-full")}>
              Cancelar
            </Link>
          </div>
        </section>
      </aside>
    </form>
  )
}
