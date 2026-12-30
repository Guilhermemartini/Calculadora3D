"use client"

import { adjustStock, registerStockEntry, registerStockExit } from "@/app/actions/stock"
import { Field, NumberInput, Select, TextArea, TextInput } from "@/components/form-controls"
import { DialogShell } from "@/components/stock/dialog-shell"
import { Button } from "@/components/ui/button"
import { formatBRL } from "@/lib/calc"
import {
  formatQuantity,
  localTodayIso,
  OUT_REASON_LABELS,
  OUT_REASONS,
  stockUnitCost,
  supplierOptions,
  type OutReason,
  type StockItem,
  type Supplier,
} from "@/lib/stock"
import { Loader2, PackageMinus, PackagePlus, Save, SlidersHorizontal } from "lucide-react"
import { type FormEvent, useState } from "react"

type MovementMode = "in" | "out" | "adjust"

const MODE_META: Record<MovementMode, { title: string; description: string; icon: typeof PackagePlus; submit: string }> = {
  in: { title: "Registrar entrada", description: "Registre uma nova compra e atualize o saldo e o custo médio.", icon: PackagePlus, submit: "Registrar entrada" },
  out: { title: "Registrar saída", description: "Reduza o saldo disponível sem alterar o custo unitário.", icon: PackageMinus, submit: "Registrar saída" },
  adjust: { title: "Ajustar estoque", description: "Corrija divergências de inventário informando a justificativa.", icon: SlidersHorizontal, submit: "Salvar ajuste" },
}

function formatPreciseCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 4 }).format(value)
}

export function StockMovementDialog({
  mode,
  item,
  suppliers,
  onClose,
  onDone,
}: {
  mode: MovementMode
  item: StockItem
  suppliers: Supplier[]
  onClose: () => void
  onDone: (updated: StockItem) => void
}) {
  const meta = MODE_META[mode]
  const [quantityAcquired, setQuantityAcquired] = useState(0)
  const [totalPurchase, setTotalPurchase] = useState(0)
  const [supplierId, setSupplierId] = useState(item.supplierId ?? "")
  const [purchaseDate, setPurchaseDate] = useState(localTodayIso())
  const [quantity, setQuantity] = useState(0)
  const [movementDate, setMovementDate] = useState(localTodayIso())
  const [outReason, setOutReason] = useState<OutReason | "">("")
  const [newQuantity, setNewQuantity] = useState(item.quantityAvailable)
  const [adjustReason, setAdjustReason] = useState("")
  const [notes, setNotes] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const entryUnitCost = stockUnitCost(totalPurchase, quantityAcquired)
  const entryNewBalance = item.quantityAvailable + quantityAcquired
  const entryNewCost =
    entryNewBalance > 0 ? (item.quantityAvailable * item.unitCost + totalPurchase) / entryNewBalance : item.unitCost
  const adjustmentDifference = newQuantity - item.quantityAvailable

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setSaving(true)
    try {
      let updated: StockItem
      if (mode === "in") {
        if (!(quantityAcquired > 0)) throw new Error("Informe a quantidade adquirida (maior que zero).")
        updated = await registerStockEntry({
          itemId: item.id,
          quantityAcquired,
          totalPurchase,
          supplierId: supplierId || null,
          purchaseDate,
          notes,
        })
      } else if (mode === "out") {
        if (!(quantity > 0)) throw new Error("Informe a quantidade de saída (maior que zero).")
        if (quantity > item.quantityAvailable) throw new Error("A quantidade de saída não pode ser superior ao saldo disponível.")
        if (!outReason) throw new Error("Selecione o motivo da saída.")
        updated = await registerStockExit({ itemId: item.id, quantity, movementDate, reason: outReason, notes })
      } else {
        if (adjustmentDifference === 0) throw new Error("A nova quantidade é igual ao saldo atual.")
        if (!adjustReason.trim()) throw new Error("Informe a justificativa do ajuste.")
        updated = await adjustStock({ itemId: item.id, newQuantity, reason: adjustReason, notes })
      }
      onDone(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível concluir a operação.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <DialogShell
      title={meta.title}
      description={meta.description}
      icon={meta.icon}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="outline" size="lg" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" form="stock-movement-form" size="lg" disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : <Save />}
            {saving ? "Salvando..." : meta.submit}
          </Button>
        </>
      }
    >
      <form id="stock-movement-form" onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-sm">
          <span className="font-medium">{item.name}</span>
          <span className="text-xs text-muted-foreground">
            {mode === "in"
              ? `Saldo atual: ${formatQuantity(item.quantityAvailable)} · Custo médio: ${formatPreciseCurrency(item.unitCost)}`
              : `Quantidade disponível: ${formatQuantity(item.quantityAvailable)}`}
          </span>
        </div>

        <section className="rounded-2xl border border-border bg-card p-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {mode === "in" ? (
              <>
                <Field label="Quantidade adquirida *" htmlFor="entry-quantity">
                  <NumberInput id="entry-quantity" value={quantityAcquired} onChange={setQuantityAcquired} min={0} step="any" />
                </Field>
                <Field label="Valor total da compra *" htmlFor="entry-total">
                  <NumberInput id="entry-total" value={totalPurchase} onChange={setTotalPurchase} min={0} prefix="R$" allowEmpty />
                </Field>
                <Field label="Custo unitário calculado">
                  <div className="flex h-10 items-center rounded-lg border border-input bg-muted/40 px-3 text-sm font-medium">
                    {formatBRL(entryUnitCost)}
                  </div>
                </Field>
                <Field label="Fornecedor" htmlFor="entry-supplier">
                  <Select
                    id="entry-supplier"
                    value={supplierId}
                    onChange={setSupplierId}
                    options={supplierOptions(suppliers, item.supplierId)}
                  />
                </Field>
                <Field label="Data da compra *" htmlFor="entry-date">
                  <TextInput id="entry-date" type="date" value={purchaseDate} onChange={setPurchaseDate} />
                </Field>
                <div className="flex flex-col justify-center gap-1 rounded-lg border border-border bg-background px-3 py-2 text-xs sm:col-span-2">
                  <span className="text-muted-foreground">Após a entrada (custo médio ponderado):</span>
                  <span className="text-sm font-medium">
                    Novo saldo: {formatQuantity(Math.max(0, entryNewBalance))} · Novo custo médio:{" "}
                    {formatPreciseCurrency(entryNewCost)}
                  </span>
                </div>
              </>
            ) : null}

            {mode === "out" ? (
              <>
                <Field label="Quantidade de saída *" htmlFor="exit-quantity">
                  <NumberInput id="exit-quantity" value={quantity} onChange={setQuantity} min={0} max={item.quantityAvailable} step="any" />
                </Field>
                <Field label="Data da movimentação *" htmlFor="exit-date">
                  <TextInput id="exit-date" type="date" value={movementDate} onChange={setMovementDate} />
                </Field>
                <Field label="Motivo da saída *" htmlFor="exit-reason" className="sm:col-span-2">
                  <Select
                    id="exit-reason"
                    value={outReason}
                    onChange={(value) => setOutReason(value as OutReason | "")}
                    options={[
                      { value: "", label: "Selecione o motivo" },
                      ...OUT_REASONS.map((reason) => ({ value: reason, label: OUT_REASON_LABELS[reason] })),
                    ]}
                  />
                </Field>
              </>
            ) : null}

            {mode === "adjust" ? (
              <>
                <Field label="Quantidade atual">
                  <div className="flex h-10 items-center rounded-lg border border-input bg-muted/40 px-3 text-sm">
                    {formatQuantity(item.quantityAvailable)}
                  </div>
                </Field>
                <Field label="Nova quantidade *" htmlFor="adjust-new-quantity">
                  <NumberInput id="adjust-new-quantity" value={newQuantity} onChange={setNewQuantity} min={0} step="any" />
                </Field>
                <Field label="Diferença de estoque calculada" className="sm:col-span-2">
                  <div className="flex h-10 items-center rounded-lg border border-input bg-muted/40 px-3 text-sm font-medium">
                    {adjustmentDifference > 0 ? "+" : ""}
                    {formatQuantity(adjustmentDifference)}
                  </div>
                </Field>
                <Field label="Motivo do ajuste *" htmlFor="adjust-reason" className="sm:col-span-2">
                  <TextInput id="adjust-reason" value={adjustReason} onChange={setAdjustReason} />
                </Field>
              </>
            ) : null}

            <Field label="Observações" htmlFor="movement-notes" className="sm:col-span-2">
              <TextArea id="movement-notes" value={notes} onChange={setNotes} maxLength={600} />
            </Field>
          </div>
        </section>

        {error ? (
          <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </form>
    </DialogShell>
  )
}
