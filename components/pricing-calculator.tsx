"use client"

import { getCalculatorSettings, saveCalculatorSettings, type CalculatorSettings } from "@/app/actions/settings"
import { saveBudget, type Budget } from "@/app/actions/budgets"
import { AdvancedParamsSection } from "@/components/advanced-params"
import { Field, NumberInput, Select, Switch } from "@/components/form-controls"
import { IncludedItemsField } from "@/components/included-items-field"
import { PhoneInput } from "@/components/phone-input"
import { PriceAdjustmentFields } from "@/components/price-adjustment-fields"
import { QuoteDialog } from "@/components/quote-dialog"
import { SummaryPanel } from "@/components/summary-panel"
import { Button } from "@/components/ui/button"
import { createBudgetSnapshot, readBudgetCalculatorData } from "@/lib/budget-snapshot"
import { phoneValidationMessage } from "@/lib/phone"
import {
  EMPTY_COMMERCIAL,
  EMPTY_CUSTOMER,
  type CommercialDetails,
  type CompanyInfo,
  type CustomerDetails,
  type QuoteDocumentData,
  sanitizeValidityDays,
} from "@/lib/quote-details"
import { upload as uploadToBlob } from "@vercel/blob/client"
import type { SelectableStockItem } from "@/lib/stock"
import {
  type AdvancedParams,
  type CalculatorInput,
  DEFAULT_PARAMS,
  FINISHING_LABELS,
  type Finishing,
  MATERIALS,
  URGENCY_LABELS,
  type Urgency,
  calculate,
} from "@/lib/calc"
import { Box, Clock, FileText, Package, Store, User } from "lucide-react"
import Link from "next/link"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

const DEFAULT_INPUT: CalculatorInput = {
  filamentOnly: false,
  weight: 20,
  hours: 1,
  minutes: 30,
  material: "PLA",
  filamentPricePerKg: 100,
  quantity: 1,
  finishing: "none",
  includedItems: [],
  urgency: "normal",
  discountValue: 0,
  discountType: "brl",
  discountNote: "",
  surchargeValue: 0,
  surchargeType: "brl",
  surchargeNote: "",
  freightEnabled: false,
  freightOrigin: "",
  freightDestination: "",
  freightDistanceKm: 0,
  vehicle: "car",
}

function settingsFromParams(params: AdvancedParams): CalculatorSettings {
  return {
    hourlyRate: params.hourlyRate,
    profitMargin: params.profitMargin,
    sandingCost: params.sandingCost,
    paintingCost: params.paintingCost,
    urgencyNormal: params.urgency.normal,
    urgencyUrgent: params.urgency.urgent,
    urgencyVeryUrgent: params.urgency.veryUrgent,
    includedItemsMargin: params.includedItemsMargin,
    printFailureEnabled: params.printFailureEnabled,
    printFailurePercent: params.printFailurePercent,
    roundFinalValue: params.roundFinalValue,
  }
}

function paramsFromSettings(settings: CalculatorSettings): AdvancedParams {
  return {
    ...DEFAULT_PARAMS,
    hourlyRate: settings.hourlyRate,
    profitMargin: settings.profitMargin,
    sandingCost: settings.sandingCost,
    paintingCost: settings.paintingCost,
    includedItemsMargin: settings.includedItemsMargin,
    printFailureEnabled: settings.printFailureEnabled,
    printFailurePercent: settings.printFailurePercent,
    roundFinalValue: settings.roundFinalValue,
    urgency: {
      normal: settings.urgencyNormal,
      urgent: settings.urgencyUrgent,
      veryUrgent: settings.urgencyVeryUrgent,
    },
  }
}

function sameSettings(left: CalculatorSettings | null, right: CalculatorSettings) {
  return left !== null && JSON.stringify(left) === JSON.stringify(right)
}

export function PricingCalculator({
  userId,
  initialBudget,
  company,
  stockItems,
}: {
  userId: string
  initialBudget: Budget | null
  company: CompanyInfo
  stockItems: SelectableStockItem[]
}) {
  const initialCalculatorData = useMemo(
    () => readBudgetCalculatorData(initialBudget?.snapshotData ?? null),
    [initialBudget?.snapshotData],
  )
  const initialInput: CalculatorInput = initialCalculatorData?.input ?? (initialBudget ? {
    ...DEFAULT_INPUT,
    weight: initialBudget.weight,
    hours: initialBudget.hours,
    minutes: initialBudget.minutes,
    freightEnabled: initialBudget.freightEnabled,
    freightOrigin: initialBudget.origin ?? "",
    freightDestination: initialBudget.destination ?? "",
    freightDistanceKm: initialBudget.distanceKm,
    vehicle: initialBudget.vehicle === "motorcycle" ? "motorcycle" : "car",
  } : DEFAULT_INPUT)
  const [input, setInput] = useState<CalculatorInput>(initialInput)
  const [params, setParams] = useState<AdvancedParams>(initialCalculatorData?.params ?? DEFAULT_PARAMS)
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading")
  const [savedSettings, setSavedSettings] = useState<CalculatorSettings | null>(null)
  const [savingSnapshot, setSavingSnapshot] = useState<CalculatorSettings | null>(null)
  const [savingSettings, setSavingSettings] = useState(false)
  const [saveState, setSaveState] = useState<"idle" | "saved" | "error">("idle")
  const savingSettingsRef = useRef(false)
  const [quoteOpen, setQuoteOpen] = useState(false)
  const [budgetName, setBudgetName] = useState(initialBudget?.name ?? "")
  const [stlFile, setStlFile] = useState<File | null>(null)
  const [stlUploadProgress, setStlUploadProgress] = useState<number | null>(null)
  const [budgetError, setBudgetError] = useState("")
  const [savingBudget, setSavingBudget] = useState(false)
  const [budgetSaved, setBudgetSaved] = useState(false)
  const [customer, setCustomer] = useState<CustomerDetails>(initialBudget?.customer ?? EMPTY_CUSTOMER)
  const [commercial, setCommercial] = useState<CommercialDetails>(initialBudget?.commercial ?? EMPTY_COMMERCIAL)

  const loadSettings = useCallback(async () => {
    setLoadState("loading")
    setSavedSettings(null)
    setSaveState("idle")
    try {
      const result = await getCalculatorSettings()
      const settings = result.exists ? result.settings : settingsFromParams(DEFAULT_PARAMS)
      if (!initialCalculatorData) setParams(paramsFromSettings(settings))
      setSavedSettings(settings)
      setLoadState("ready")
    } catch {
      setLoadState("error")
    }
  }, [initialCalculatorData])

  useEffect(() => {
    void loadSettings()
  }, [loadSettings])

  const dirty = loadState === "ready" && !sameSettings(savedSettings, settingsFromParams(params))
  const changedDuringSave = savingSettings && !sameSettings(savingSnapshot, settingsFromParams(params))

  function updateParams(next: AdvancedParams) {
    setParams(next)
    setSaveState((current) => current === "saved" || current === "error" ? "idle" : current)
  }

  async function handleSaveSettings() {
    if (loadState !== "ready" || !dirty || savingSettingsRef.current) return
    const submitted = settingsFromParams(params)
    savingSettingsRef.current = true
    setSavingSnapshot(submitted)
    setSavingSettings(true)
    setSaveState("idle")
    try {
      await saveCalculatorSettings(submitted)
      setSavedSettings(submitted)
      setSaveState("saved")
    } catch {
      setSaveState("error")
    } finally {
      savingSettingsRef.current = false
      setSavingSnapshot(null)
      setSavingSettings(false)
    }
  }

  const calculationInput = useMemo(
    () => ({
      ...input,
      freightEnabled: params.freightEnabled,
      freightOrigin: params.freightOrigin,
      freightDestination: params.freightDestination,
      freightDistanceKm: params.freightDistanceKm,
      vehicle: params.vehicle,
    }),
    [input, params.freightEnabled, params.freightOrigin, params.freightDestination, params.freightDistanceKm, params.vehicle],
  )

  const result = useMemo(() => calculate(calculationInput, params), [calculationInput, params])

  const set = <K extends keyof CalculatorInput>(key: K, value: CalculatorInput[K]) =>
    setInput((prev) => ({ ...prev, [key]: value }))

  const updateCustomer = (key: keyof CustomerDetails, value: string) => setCustomer((current) => ({ ...current, [key]: value }))
  const updateCommercial = <K extends keyof CommercialDetails>(key: K, value: CommercialDetails[K]) => setCommercial((current) => ({ ...current, [key]: value }))
  const quoteDocument: QuoteDocumentData = {
    budgetName: budgetName.trim(),
    budgetNumber: initialBudget ? initialBudget.id.slice(0, 8).toUpperCase() : null,
    customer,
    commercial,
    company,
  }
  const filamentOnly = input.filamentOnly
  const customerPhoneError = phoneValidationMessage(customer.phone)

  async function handleSaveBudget() {
    if (!budgetName.trim() || savingBudget) return
    if (customerPhoneError) {
      setBudgetError(customerPhoneError)
      return
    }
    if (stlFile && !stlFile.name.toLowerCase().endsWith(".stl")) {
      setBudgetError("Selecione um arquivo com extensão .stl.")
      return
    }
    if (stlFile && stlFile.size > 50_000_000) {
      setBudgetError("O arquivo STL deve ter no máximo 50.000.000 bytes (50 MB).")
      return
    }
    setSavingBudget(true)
    setBudgetError("")
    const id = initialBudget?.id ?? crypto.randomUUID()
    let uploadedPathname = ""
    try {
      let stlFileData: string | null = initialBudget?.stlFileData ?? null
      if (stlFile) {
        setStlUploadProgress(0)
        const safeFilename = stlFile.name.replace(/[\\/\\r\\n]/g, "_")
        const blob = await uploadToBlob(`budgets/${userId}/pending/${id}/${safeFilename}`, stlFile, {
          access: "public",
          handleUploadUrl: "/api/budgets-stl/upload",
          clientPayload: JSON.stringify({ budgetId: id, originalFilename: stlFile.name }),
          contentType: "model/stl",
          multipart: true,
          onUploadProgress: ({ percentage }) => setStlUploadProgress(percentage),
        })
        uploadedPathname = blob.pathname
        stlFileData = blob.pathname
      }
      // Snapshot preserva os valores efetivamente usados: margem dos itens e subtotal comercial.
      const snapshotInput: CalculatorInput = {
        ...calculationInput,
        includedItems: result.includedItems.map((item) => ({
          id: item.id,
          name: item.name,
          category: item.category,
          imagePath: item.imagePath,
          unitCost: item.unitCost,
          quantity: item.quantity,
          marginPercent: item.marginPercent,
          subtotal: item.subtotal,
        })),
      }
      const snapshot = createBudgetSnapshot(budgetName.trim(), { input: snapshotInput, params })
      await saveBudget({
        id, name: budgetName.trim(), stlFileName: stlFile?.name ?? initialBudget?.stlFileName ?? null, stlFileData, snapshotData: snapshot,
        weight: input.weight, hours: input.hours, minutes: input.minutes, printValue: result.final,
        finishes: [
          { name: FINISHING_LABELS[input.finishing], value: result.finishingCost },
          ...result.includedItems.map((item) => ({ name: item.name, value: item.subtotal })),
        ].filter((item) => item.value > 0),
        freightEnabled: calculationInput.freightEnabled, origin: calculationInput.freightOrigin || null, destination: calculationInput.freightDestination || null, distanceKm: calculationInput.freightDistanceKm, vehicle: calculationInput.vehicle, freightValue: result.freightCost, totalValue: result.final, customer, commercial,
      })
      setBudgetSaved(true)
      window.setTimeout(() => setBudgetSaved(false), 2500)
    } catch (error) {
      if (uploadedPathname) await fetch("/api/budgets-stl/upload", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pathname: uploadedPathname }) }).catch(() => undefined)
      setBudgetError(error instanceof Error ? error.message : "Não foi possível salvar o orçamento.")
    } finally {
      setSavingBudget(false)
      setStlUploadProgress(null)
    }
  }

  // Leva custo de produção e preço de venda por peça para o cadastro de produto do catálogo.
  const unitCount = Math.max(1, calculationInput.quantity || 1)
  const productionCostPerPiece =
    (result.filamentCost + result.printerCost + result.failureReserve + result.finishingCost + result.itemsCost) /
    unitCount
  const catalogProductHref =
    `/catalogo/produtos/novo?custo=${productionCostPerPiece.toFixed(2)}&preco=${result.finalPerPiece.toFixed(2)}`

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      {/* Formulário */}
      <div className="flex flex-col gap-6">
        {/* Cobrar apenas filamento */}
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4 text-card-foreground shadow-sm">
          <div className="flex flex-col gap-0.5">
            <label htmlFor="filament-only" className="text-sm font-semibold">
              Cobrar apenas filamento
            </label>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Considera somente o custo do filamento, ignorando mão de obra, energia, acabamento, lucro,
              urgência e desconto.
            </p>
          </div>
          <Switch
            id="filament-only"
            checked={input.filamentOnly}
            onChange={(v) => set("filamentOnly", v)}
          />
        </div>

        {/* Dados do cliente (não alteram o cálculo) */}
        <section className="rounded-2xl border border-border bg-card px-5 py-5 text-card-foreground shadow-sm">
          <div className="mb-4 flex items-center gap-2.5"><User className="size-4 text-primary" /><h2 className="text-base font-semibold">Dados do cliente</h2></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome do cliente" htmlFor="customer-name"><input id="customer-name" value={customer.name} onChange={(e) => updateCustomer("name", e.target.value)} placeholder="Opcional" className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-3 focus:ring-ring/40" /></Field>
            <Field label="Telefone / WhatsApp" htmlFor="customer-phone"><PhoneInput id="customer-phone" value={customer.phone} onValueChange={(value) => updateCustomer("phone", value)} aria-invalid={Boolean(customerPhoneError)} />{customerPhoneError ? <p className="mt-1.5 text-xs text-destructive">{customerPhoneError}</p> : null}</Field>
            <Field label="Data de entrega" htmlFor="delivery-date"><input id="delivery-date" type="date" value={customer.deliveryDate} onChange={(e) => updateCustomer("deliveryDate", e.target.value)} className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-3 focus:ring-ring/40" /></Field>
            <Field label="Horário de entrega" htmlFor="delivery-time"><input id="delivery-time" type="time" value={customer.deliveryTime} onChange={(e) => updateCustomer("deliveryTime", e.target.value)} className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-3 focus:ring-ring/40" /></Field>
          </div>
        </section>

        {/* Peça e material */}
        <section className="rounded-2xl border border-border bg-card px-5 py-5 text-card-foreground shadow-sm">
          <div className="mb-4 flex items-center gap-2.5">
            <Box className="size-4 text-primary" />
            <h2 className="text-base font-semibold">Dados da peça</h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Peso da peça" htmlFor="weight" hint="Peso de uma única peça.">
              <NumberInput
                id="weight"
                value={input.weight}
                onChange={(v) => set("weight", v)}
                suffix="g"
              />
            </Field>
            <Field label="Tipo de material" htmlFor="material" hint="Apenas informativo.">
              <Select
                id="material"
                value={input.material}
                onChange={(v) => set("material", v)}
                options={MATERIALS.map((m) => ({ value: m, label: m }))}
              />
            </Field>
          </div>

          <div className="mt-4">
            <Field label="Tempo de impressão (por peça)">
              <div className="grid grid-cols-2 gap-3">
                <NumberInput value={input.hours} onChange={(v) => set("hours", v)} suffix="h" min={0} />
                <NumberInput
                  value={input.minutes}
                  onChange={(v) => set("minutes", v)}
                  suffix="min"
                  min={0}
                  max={59}
                />
              </div>
            </Field>
          </div>
        </section>

        {/* Custos */}
        <section className="rounded-2xl border border-border bg-card px-5 py-5 text-card-foreground shadow-sm">
          <div className="mb-4 flex items-center gap-2.5">
            <Package className="size-4 text-primary" />
            <h2 className="text-base font-semibold">Filamento e quantidade</h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Preço do filamento" htmlFor="filament-price" hint="Valor pago por 1 kg.">
              <NumberInput
                id="filament-price"
                value={input.filamentPricePerKg}
                onChange={(v) => set("filamentPricePerKg", v)}
                prefix="R$"
                suffix="/kg"
              />
            </Field>
            <Field label="Quantidade" htmlFor="quantity">
              <NumberInput
                id="quantity"
                value={input.quantity}
                onChange={(v) => set("quantity", Math.max(1, Math.round(v)))}
                min={1}
                step={1}
              />
            </Field>
          </div>
        </section>

        {/* Serviços - ocultado quando apenas filamento */}
        <section
          className={cnSection(filamentOnly)}
          aria-hidden={filamentOnly}
        >
          <div className="mb-4 flex items-center gap-2.5">
            <Clock className="size-4 text-primary" />
            <h2 className="text-base font-semibold">Serviços e ajustes</h2>
            {filamentOnly ? (
              <span className="ml-auto rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                Desativado
              </span>
            ) : null}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Acabamento">
              <Select
                value={input.finishing}
                onChange={(v) => set("finishing", v as Finishing)}
                disabled={filamentOnly}
                options={(Object.keys(FINISHING_LABELS) as Finishing[]).map((f) => ({
                  value: f,
                  label: FINISHING_LABELS[f],
                }))}
              />
            </Field>
            <Field label="Urgência">
              <Select
                value={input.urgency}
                onChange={(v) => set("urgency", v as Urgency)}
                disabled={filamentOnly}
                options={(Object.keys(URGENCY_LABELS) as Urgency[]).map((u) => ({
                  value: u,
                  label: URGENCY_LABELS[u],
                }))}
              />
            </Field>
            <IncludedItemsField
              items={input.includedItems}
              onChange={(items) => set("includedItems", items)}
              stockItems={stockItems}
              marginPercent={params.includedItemsMargin}
              defaultQuantity={input.quantity}
              disabled={filamentOnly}
            />
          </div>

          <div className="mt-4 flex flex-col gap-6">
            <PriceAdjustmentFields
              idPrefix="discount"
              label="Desconto"
              noteLabel="Observação do desconto"
              notePlaceholder="Informe o motivo do desconto..."
              value={input.discountValue}
              type={input.discountType}
              note={input.discountNote}
              disabled={filamentOnly}
              onValueChange={(v) => set("discountValue", v)}
              onTypeChange={(v) => set("discountType", v)}
              onNoteChange={(v) => set("discountNote", v)}
            />
            <PriceAdjustmentFields
              idPrefix="surcharge"
              label="Acréscimo"
              noteLabel="Observação do acréscimo"
              notePlaceholder="Informe o motivo do acréscimo..."
              value={input.surchargeValue}
              type={input.surchargeType}
              note={input.surchargeNote}
              disabled={filamentOnly}
              onValueChange={(v) => set("surchargeValue", v)}
              onTypeChange={(v) => set("surchargeType", v)}
              onNoteChange={(v) => set("surchargeNote", v)}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card px-5 py-5 text-card-foreground shadow-sm">
          <div className="mb-4 flex items-center gap-2.5"><FileText className="size-4 text-primary" /><h2 className="text-base font-semibold">Informações comerciais</h2></div>
          <p className="mb-4 text-xs leading-relaxed text-muted-foreground">Usadas apenas no PDF do orçamento. Não alteram o valor calculado.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Descrição do produto" htmlFor="product-description"><textarea id="product-description" rows={3} value={commercial.productDescription} onChange={(e) => updateCommercial("productDescription", e.target.value)} className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-3 focus:ring-ring/40" /></Field></div>
            <Field label="Cor" htmlFor="product-color"><input id="product-color" value={commercial.productColor} onChange={(e) => updateCommercial("productColor", e.target.value)} className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-3 focus:ring-ring/40" /></Field>
            <Field label="Dimensões" htmlFor="product-dimensions"><input id="product-dimensions" value={commercial.productDimensions} onChange={(e) => updateCommercial("productDimensions", e.target.value)} placeholder="Ex.: 10 x 5 x 2 cm" className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-3 focus:ring-ring/40" /></Field>
            <Field label="Validade do orçamento (dias)" htmlFor="validity"><div className="relative"><input id="validity" type="text" inputMode="numeric" autoComplete="off" value={commercial.validity} onChange={(e) => updateCommercial("validity", sanitizeValidityDays(e.target.value))} placeholder="Opcional" className="h-10 w-full rounded-xl border border-input bg-background pl-3 pr-14 text-sm outline-none focus:ring-3 focus:ring-ring/40" /><span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">dias</span></div></Field>
            <Field label="Forma de pagamento" htmlFor="payment-terms"><input id="payment-terms" value={commercial.paymentTerms} onChange={(e) => updateCommercial("paymentTerms", e.target.value)} placeholder="Ex.: Pix ou 50% de entrada" className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-3 focus:ring-ring/40" /></Field>
            <div className="sm:col-span-2"><Field label="Observações comerciais" htmlFor="commercial-notes"><textarea id="commercial-notes" rows={3} value={commercial.commercialNotes} onChange={(e) => updateCommercial("commercialNotes", e.target.value)} className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-3 focus:ring-ring/40" /></Field></div>
            <label htmlFor="show-material" className="flex items-start gap-3 text-sm sm:col-span-2">
              <input id="show-material" type="checkbox" checked={commercial.showMaterialInPdf} onChange={(e) => updateCommercial("showMaterialInPdf", e.target.checked)} className="mt-0.5 size-4 accent-primary" />
              <span><span className="font-medium">Exibir material no PDF</span><span className="block text-xs text-muted-foreground">Desmarcado por padrão.</span></span>
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card px-5 py-5 text-card-foreground shadow-sm">
          <div className="mb-4 flex items-center gap-2.5"><FileText className="size-4 text-primary" /><h2 className="text-base font-semibold">{initialBudget ? "Editar orçamento" : "Salvar orçamento"}</h2></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome do orçamento" htmlFor="budget-name"><input id="budget-name" value={budgetName} onChange={(e) => setBudgetName(e.target.value)} placeholder="Ex.: Suporte de parede" className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-3 focus:ring-ring/40" /></Field>
            <Field label="Modelo STL" htmlFor="budget-stl"><input id="budget-stl" type="file" accept=".stl,model/stl" onChange={(event) => { const file = event.target.files?.[0] ?? null; setBudgetError(""); if (file && !file.name.toLowerCase().endsWith(".stl")) { setBudgetError("Selecione um arquivo com extensão .stl."); event.currentTarget.value = ""; setStlFile(null); return } setStlFile(file) }} className="h-10 w-full cursor-pointer rounded-xl border border-input bg-background px-3 py-2 text-sm" /><span className="mt-1 block truncate text-xs text-muted-foreground">{stlUploadProgress !== null ? `Enviando STL: ${Math.round(stlUploadProgress)}%` : stlFile?.name ?? initialBudget?.stlFileName ?? "Opcional · até 50 MB"}</span></Field>
          </div>
          {budgetError ? <p role="alert" className="mt-3 text-sm text-destructive">{budgetError}</p> : null}
        </section>

        <AdvancedParamsSection
          params={params}
          onChange={updateParams}
          onReset={() => updateParams(DEFAULT_PARAMS)}
          onSave={() => void handleSaveSettings()}
          onRetry={() => void loadSettings()}
          loadState={loadState}
          saving={savingSettings}
          dirty={dirty}
          changedDuringSave={changedDuringSave}
          saveState={saveState}
        />

        </div>

      {/* Resumo (fixo em telas grandes) */}
      <div className="lg:sticky lg:top-6 lg:self-start">
        <div className="flex flex-col gap-4">
          <SummaryPanel
            input={calculationInput}
            result={result}
            showFailureReserve={params.printFailureEnabled && !input.filamentOnly}
          />
          <Button size="lg" className="h-11 w-full text-sm" onClick={handleSaveBudget} disabled={!budgetName.trim() || savingBudget || loadState !== "ready"}>
            <FileText />
            {savingBudget ? "Salvando..." : budgetSaved ? (initialBudget ? "Orçamento atualizado" : "Orçamento salvo") : (initialBudget ? "Salvar alterações" : "Salvar orçamento")}
          </Button>
          <Button variant="outline" size="lg" className="h-11 w-full text-sm" onClick={() => setQuoteOpen(true)} disabled={loadState !== "ready"}>
            Gerar orçamento em PDF
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="h-11 w-full text-sm"
            render={<Link href={catalogProductHref} />}
            nativeButton={false}
            disabled={loadState !== "ready"}
          >
            <Store />
            Cadastrar no catálogo
          </Button>
          <p className="-mt-1 text-xs leading-relaxed text-muted-foreground text-pretty">
            Abre o cadastro de produto do catálogo com o custo de produção e o preço de venda por peça já preenchidos.
          </p>
        </div>
      </div>

      <QuoteDialog
        open={quoteOpen}
        onClose={() => setQuoteOpen(false)}
        input={calculationInput}
        result={result}
        quote={quoteDocument}
      />
    </div>
  )
}

function cnSection(disabled: boolean) {
  return [
    "rounded-2xl border border-border bg-card px-5 py-5 text-card-foreground shadow-sm transition-opacity",
    disabled ? "opacity-60" : "",
  ]
    .filter(Boolean)
    .join(" ")
}
