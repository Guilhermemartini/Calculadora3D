"use client"

import { NumberInput } from "@/components/form-controls"
import { formatBRL, type IncludedItem } from "@/lib/calc"
import {
  formatQuantity,
  STOCK_CATEGORY_LABELS,
  stockImageUrl,
  type SelectableStockItem,
  type StockCategory,
} from "@/lib/stock"
import { AlertTriangle, ChevronDown, Package, PackagePlus, X } from "lucide-react"

const SELECT_CLASS =
  "h-10 w-full cursor-pointer appearance-none rounded-xl border border-input bg-background pl-3 pr-9 text-sm outline-none transition-colors focus:ring-3 focus:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50"

function commercialSubtotal(unitCost: number, quantity: number, marginPercent: number): number {
  const margin = Number.isFinite(marginPercent) && marginPercent > 0 ? marginPercent : 0
  return Math.round((unitCost * (1 + margin / 100) * quantity + Number.EPSILON) * 100) / 100
}

export function IncludedItemsField({
  items,
  onChange,
  stockItems,
  marginPercent,
  defaultQuantity,
  disabled,
}: {
  items: IncludedItem[]
  onChange: (items: IncludedItem[]) => void
  stockItems: SelectableStockItem[]
  marginPercent: number
  defaultQuantity: number
  disabled?: boolean
}) {
  const selectedIds = new Set(items.map((item) => item.id))
  const available = stockItems.filter((item) => !selectedIds.has(item.id))
  const byCategory = (category: StockCategory) => available.filter((item) => item.category === category)
  const stockById = new Map(stockItems.map((item) => [item.id, item]))

  function addItem(id: string) {
    const stockItem = stockItems.find((item) => item.id === id)
    if (!stockItem) return
    onChange([
      ...items,
      {
        id: stockItem.id,
        name: stockItem.name,
        category: stockItem.category,
        imagePath: stockItem.imagePath,
        unitCost: stockItem.unitCost,
        quantity: Math.max(1, Math.round(defaultQuantity || 1)),
      },
    ])
  }

  function removeItem(id: string) {
    onChange(items.filter((item) => item.id !== id))
  }

  function setQuantity(id: string, quantity: number) {
    onChange(items.map((item) => (item.id === id ? { ...item, quantity: Math.max(1, Math.round(quantity)) } : item)))
  }

  const heading = (
    <div>
      <p className="text-sm font-medium text-foreground/90">Itens inclusos</p>
      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
        Selecione embalagens e acessórios do seu estoque. A quantidade é independente da quantidade de peças impressas.
      </p>
    </div>
  )

  if (stockItems.length === 0) {
    return (
      <div className="flex flex-col gap-3 sm:col-span-2">
        {heading}
        <div className="flex flex-col items-start gap-2 rounded-xl border border-dashed border-border bg-background px-4 py-4 text-sm">
          <p className="font-medium">Nenhum material cadastrado no estoque.</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Cadastre embalagens e acessórios no estoque para selecioná-los nos orçamentos.
          </p>
          <a
            href="/estoque?aba=embalagens"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            Ir para o estoque
          </a>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3 sm:col-span-2">
      {heading}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {(["packaging", "accessory"] as StockCategory[]).map((category) => {
          const options = byCategory(category)
          return (
            <div key={category} className="flex flex-col gap-1.5">
              <label htmlFor={`add-included-${category}`} className="text-sm font-medium text-foreground/90">
                Adicionar {STOCK_CATEGORY_LABELS[category].toLowerCase()}
              </label>
              <div className="relative flex items-center">
                <select
                  id={`add-included-${category}`}
                  value=""
                  disabled={disabled || options.length === 0}
                  onChange={(event) => addItem(event.target.value)}
                  className={SELECT_CLASS}
                >
                  <option value="">
                    {options.length === 0 ? `Nenhum ${STOCK_CATEGORY_LABELS[category].toLowerCase()} disponível` : `Selecionar ${STOCK_CATEGORY_LABELS[category].toLowerCase()}`}
                  </option>
                  {options.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name} — {formatBRL(option.unitCost)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted-foreground" />
              </div>
            </div>
          )
        })}
      </div>

      {items.length === 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-background px-4 py-3 text-xs text-muted-foreground">
          <PackagePlus className="size-4" />
          Nenhum item incluso. Selecione embalagens e acessórios acima.
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => {
            const imageUrl = stockImageUrl(item.imagePath)
            const stockItem = stockById.get(item.id)
            const availableQuantity = stockItem?.quantityAvailable ?? null
            const exceeds = availableQuantity !== null && item.quantity > availableQuantity
            const subtotal = commercialSubtotal(item.unitCost, item.quantity, marginPercent)
            return (
              <li key={item.id} className="rounded-xl border border-border bg-background px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  {imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- miniatura privada servida com autenticação
                    <img src={imageUrl} alt="" className="size-9 shrink-0 rounded-lg bg-muted object-cover" />
                  ) : (
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <Package className="size-4" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {STOCK_CATEGORY_LABELS[item.category]} · Custo unitário {formatBRL(item.unitCost)}
                      {marginPercent > 0 ? ` · Margem ${marginPercent.toLocaleString("pt-BR")}%` : ""}
                    </p>
                  </div>
                  <div className="w-24">
                    <NumberInput
                      value={item.quantity}
                      onChange={(value) => setQuantity(item.id, value)}
                      min={1}
                      step={1}
                      suffix="un."
                      disabled={disabled}
                      aria-label={`Quantidade de ${item.name}`}
                    />
                  </div>
                  <span className="w-24 text-right text-sm font-medium tabular-nums">{formatBRL(subtotal)}</span>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    disabled={disabled}
                    aria-label={`Remover ${item.name}`}
                    title="Remover"
                    className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50"
                  >
                    <X className="size-4" />
                  </button>
                </div>
                {exceeds && availableQuantity !== null ? (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-status-today">
                    <AlertTriangle className="size-3" />
                    Quantidade superior ao saldo disponível em estoque ({formatQuantity(availableQuantity)}). O orçamento pode ser gerado normalmente.
                  </p>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
