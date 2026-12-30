"use client"

import { saveStockItem } from "@/app/actions/stock"
import { Field, NumberInput, Select, TextArea, TextInput } from "@/components/form-controls"
import { DialogShell } from "@/components/stock/dialog-shell"
import { StockImageUploader } from "@/components/stock/stock-image-uploader"
import { SupplierFormDialog } from "@/components/stock/supplier-form-dialog"
import { Button } from "@/components/ui/button"
import { formatBRL } from "@/lib/calc"
import {
  formatQuantity,
  localTodayIso,
  STOCK_CATEGORY_LABELS,
  STOCK_CATEGORIES,
  stockUnitCost,
  supplierOptions,
  type StockCategory,
  type StockItem,
  type StockStatus,
  type Supplier,
} from "@/lib/stock"
import { Loader2, PackagePlus, Plus, Save } from "lucide-react"
import { type FormEvent, useState } from "react"

export function ItemFormDialog({
  category,
  item,
  suppliers,
  onClose,
  onSaved,
  onSupplierCreated,
}: {
  category: StockCategory
  item: StockItem | null
  suppliers: Supplier[]
  onClose: () => void
  onSaved: (saved: StockItem) => void
  onSupplierCreated: (supplier: Supplier) => void
}) {
  const editing = Boolean(item)
  const [itemCategory, setItemCategory] = useState<StockCategory>(item?.category ?? category)
  const [name, setName] = useState(item?.name ?? "")
  const [description, setDescription] = useState(item?.description ?? "")
  const [supplierId, setSupplierId] = useState(item?.supplierId ?? "")
  const [supplierList, setSupplierList] = useState<Supplier[]>(suppliers)
  const [purchaseDate, setPurchaseDate] = useState(localTodayIso())
  const [imagePath, setImagePath] = useState<string | null>(item?.imagePath ?? null)
  const [quantityAcquired, setQuantityAcquired] = useState(0)
  const [totalPurchase, setTotalPurchase] = useState(0)
  const [quantityAvailable, setQuantityAvailable] = useState(0)
  const [availableTouched, setAvailableTouched] = useState(false)
  const [minQuantity, setMinQuantity] = useState(0)
  const [status, setStatus] = useState<StockStatus>(item?.status ?? "active")
  const [notes, setNotes] = useState(item?.notes ?? "")
  const [showSupplierForm, setShowSupplierForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const unitCost = stockUnitCost(totalPurchase, quantityAcquired)

  function handleError(message: string) {
    setError(message)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    if (!name.trim()) return handleError("Informe o nome do item.")
    if (!editing) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)) return handleError("Informe a data da compra.")
      if (!(quantityAcquired > 0)) return handleError("Informe a quantidade adquirida (maior que zero).")
      if (totalPurchase < 0) return handleError("Informe o valor total da compra.")
    }
    setSaving(true)
    try {
      const saved = await saveStockItem({
        id: item?.id ?? null,
        category: itemCategory,
        name,
        description,
        supplierId: supplierId || null,
        purchaseDate,
        imagePath,
        quantityAcquired: editing ? 0 : quantityAcquired,
        totalPurchase: editing ? 0 : totalPurchase,
        quantityAvailable: editing ? 0 : quantityAvailable,
        minQuantity,
        status,
        notes,
      })
      onSaved(saved)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar o item de estoque.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <DialogShell
        title="Cadastrar item de estoque"
        description={editing ? "Edite as informações do item. O saldo é alterado apenas por entradas, saídas e ajustes." : "Cadastre embalagens e acessórios usados nos seus orçamentos."}
        icon={PackagePlus}
        onClose={onClose}
        size="lg"
        footer={
          <>
            <Button type="button" variant="outline" size="lg" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" form="stock-item-form" size="lg" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />}
              {saving ? "Salvando..." : editing ? "Salvar item" : "Cadastrar item de estoque"}
            </Button>
          </>
        }
      >
        <form id="stock-item-form" onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <section className="rounded-2xl border border-border bg-card p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Tipo do item *" htmlFor="stock-item-category">
                <Select
                  id="stock-item-category"
                  value={itemCategory}
                  onChange={(value) => setItemCategory(value as StockCategory)}
                  options={STOCK_CATEGORIES.map((value) => ({ value, label: STOCK_CATEGORY_LABELS[value] }))}
                />
              </Field>
              <Field label="Status *" htmlFor="stock-item-status">
                <Select
                  id="stock-item-status"
                  value={status}
                  onChange={(value) => setStatus(value as StockStatus)}
                  options={[
                    { value: "active", label: "Ativo" },
                    { value: "inactive", label: "Inativo" },
                  ]}
                />
              </Field>
              <div className="sm:col-span-2">
                <span className="mb-1.5 block text-sm font-medium text-foreground/90">Imagem do item</span>
                <StockImageUploader value={imagePath} onChange={setImagePath} disabled={saving} />
              </div>
              <Field label="Nome do item *" htmlFor="stock-item-name" className="sm:col-span-2">
                <TextInput id="stock-item-name" value={name} onChange={setName} />
              </Field>
              <Field label="Fornecedor" htmlFor="stock-item-supplier" className="sm:col-span-2">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="w-full">
                    <Select
                      id="stock-item-supplier"
                      value={supplierId}
                      onChange={setSupplierId}
                      options={supplierOptions(supplierList, item?.supplierId ?? null)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="shrink-0"
                    onClick={() => setShowSupplierForm(true)}
                  >
                    <Plus />
                    Novo fornecedor
                  </Button>
                </div>
              </Field>
              <Field label="Descrição" htmlFor="stock-item-description" className="sm:col-span-2">
                <TextArea id="stock-item-description" value={description} onChange={setDescription} maxLength={600} />
              </Field>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h3 className="mb-3 text-sm font-semibold">Compra e custo</h3>
            {editing && item ? (
              <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                <div className="flex justify-between gap-2 rounded-lg bg-background px-3 py-2">
                  <dt className="text-muted-foreground">Data da compra</dt>
                  <dd>{item.purchaseDate.split("-").reverse().join("/")}</dd>
                </div>
                <div className="flex justify-between gap-2 rounded-lg bg-background px-3 py-2">
                  <dt className="text-muted-foreground">Quantidade adquirida</dt>
                  <dd>{formatQuantity(item.quantityAcquired)}</dd>
                </div>
                <div className="flex justify-between gap-2 rounded-lg bg-background px-3 py-2">
                  <dt className="text-muted-foreground">Valor total da compra</dt>
                  <dd>{formatBRL(item.totalPurchase)}</dd>
                </div>
                <div className="flex justify-between gap-2 rounded-lg bg-background px-3 py-2">
                  <dt className="text-muted-foreground">Custo unitário</dt>
                  <dd>{formatBRL(stockUnitCost(item.totalPurchase, item.quantityAcquired))}</dd>
                </div>
                <div className="flex justify-between gap-2 rounded-lg bg-background px-3 py-2 sm:col-span-2">
                  <dt className="text-muted-foreground">Saldo disponível</dt>
                  <dd>{formatQuantity(item.quantityAvailable)}</dd>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground sm:col-span-2">
                  Para registrar novas compras ou corrigir o saldo, use Registrar entrada, Registrar saída ou Ajustar estoque.
                </p>
              </dl>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Data da compra *" htmlFor="stock-item-purchase-date">
                  <TextInput id="stock-item-purchase-date" type="date" value={purchaseDate} onChange={setPurchaseDate} />
                </Field>
                <Field label="Quantidade adquirida *" htmlFor="stock-item-quantity-acquired">
                  <NumberInput
                    id="stock-item-quantity-acquired"
                    value={quantityAcquired}
                    onChange={(value) => {
                      setQuantityAcquired(value)
                      if (!availableTouched) setQuantityAvailable(value)
                    }}
                    min={0}
                    step="any"
                  />
                </Field>
                <Field label="Valor total da compra *" htmlFor="stock-item-total-purchase">
                  <NumberInput
                    id="stock-item-total-purchase"
                    value={totalPurchase}
                    onChange={setTotalPurchase}
                    min={0}
                    prefix="R$"
                    allowEmpty
                  />
                </Field>
                <Field label="Custo unitário" hint="Calculado automaticamente: valor total ÷ quantidade adquirida.">
                  <div className="flex h-10 items-center rounded-lg border border-input bg-muted/40 px-3 text-sm font-medium">
                    {formatBRL(unitCost)}
                  </div>
                </Field>
                <Field label="Quantidade mínima de estoque *" htmlFor="stock-item-min-quantity">
                  <NumberInput id="stock-item-min-quantity" value={minQuantity} onChange={setMinQuantity} min={0} step="any" />
                </Field>
                <Field label="Quantidade disponível em estoque *" htmlFor="stock-item-available">
                  <NumberInput
                    id="stock-item-available"
                    value={quantityAvailable}
                    onChange={(value) => {
                      setAvailableTouched(true)
                      setQuantityAvailable(value)
                    }}
                    min={0}
                    step="any"
                  />
                </Field>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <Field label="Observações" htmlFor="stock-item-notes">
              <TextArea id="stock-item-notes" value={notes} onChange={setNotes} maxLength={600} />
            </Field>
          </section>

          {error ? (
            <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </form>
      </DialogShell>

      {showSupplierForm ? (
        <SupplierFormDialog
          supplier={null}
          onClose={() => setShowSupplierForm(false)}
          onSaved={(saved) => {
            setSupplierList((current) => [...current, saved])
            setSupplierId(saved.id)
            onSupplierCreated(saved)
            setShowSupplierForm(false)
          }}
        />
      ) : null}
    </>
  )
}
