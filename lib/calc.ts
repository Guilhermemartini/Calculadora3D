import type { StockCategory } from "@/lib/stock"

export type Finishing = "none" | "sanding" | "painting" | "both"
export type Urgency = "normal" | "urgent" | "veryUrgent"
export type AdjustmentType = "brl" | "percent"
export type DiscountType = AdjustmentType
export type Vehicle = "car" | "motorcycle"

// Material selecionado no estoque para compor os itens inclusos do orçamento.
// marginPercent e subtotal só são preenchidos no snapshot salvo do orçamento.
export interface IncludedItem {
  id: string
  name: string
  category: StockCategory
  imagePath: string | null
  unitCost: number // custo unitário de aquisição fornecido pelo estoque (duas casas)
  quantity: number
  marginPercent?: number
  subtotal?: number
}

export interface CalculatedIncludedItem extends IncludedItem {
  marginPercent: number
  commercialUnitValue: number
  subtotal: number
}

export interface AdvancedParams {
  hourlyRate: number // R$/h (impressora + energia)
  profitMargin: number // % — margem de lucro geral (peça)
  includedItemsMargin: number // % — margem de lucro dos itens inclusos
  printFailureEnabled: boolean
  printFailurePercent: number // % de 0 a 100
  sandingCost: number // R$
  paintingCost: number // R$
  roundFinalValue: boolean
  freightEnabled: boolean
  freightOrigin: string
  freightDestination: string
  freightDistanceKm: number
  vehicle: Vehicle
  urgency: {
    normal: number // %
    urgent: number // %
    veryUrgent: number // %
  }
}

export interface CalculatorInput {
  filamentOnly: boolean
  weight: number // g (por peça)
  hours: number
  minutes: number
  material: string
  filamentPricePerKg: number // R$/kg
  quantity: number
  finishing: Finishing
  includedItems: IncludedItem[]
  urgency: Urgency
  discountValue: number
  discountType: DiscountType
  discountNote: string
  surchargeValue: number
  surchargeType: AdjustmentType
  surchargeNote: string
  freightEnabled: boolean
  freightOrigin: string
  freightDestination: string
  freightDistanceKm: number
  vehicle: Vehicle
}

export interface CalculationResult {
  pricePerGram: number
  weightTotal: number
  timePerPieceMinutes: number
  timeTotalMinutes: number
  filamentCost: number
  printerCost: number
  failureReserve: number
  finishingCost: number
  includedItems: CalculatedIncludedItem[]
  includedItemsTotal: number
  itemsCost: number
  freightCost: number
  subtotal: number
  profit: number
  urgencyAmount: number
  surchargeAmount: number
  discountAmount: number
  final: number
  finalPerPiece: number
}

export const DEFAULT_PARAMS: AdvancedParams = {
  hourlyRate: 4,
  profitMargin: 40,
  includedItemsMargin: 0,
  printFailureEnabled: false,
  printFailurePercent: 0,
  sandingCost: 10,
  paintingCost: 20,
  roundFinalValue: false,
  freightEnabled: false,
  freightOrigin: "",
  freightDestination: "",
  freightDistanceKm: 0,
  vehicle: "car",
  urgency: {
    normal: 0,
    urgent: 20,
    veryUrgent: 50,
  },
}

function finishingPerPiece(finishing: Finishing, params: AdvancedParams): number {
  switch (finishing) {
    case "sanding":
      return params.sandingCost
    case "painting":
      return params.paintingCost
    case "both":
      return params.sandingCost + params.paintingCost
    default:
      return 0
  }
}

// Regra histórica do custo unitário a partir de quantidade e valor total (duas casas).
export function unitAdditionalCost(quantity: number, totalCost: number): number {
  if (quantity <= 0) return 0
  return Math.round((Math.max(0, totalCost) / quantity) * 100) / 100
}

function roundToCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function roundFinalValue(value: number, enabled: boolean): number {
  return enabled ? Math.ceil(roundToCents(value)) : value
}

// Reserva para falha de impressão: base (filamento + impressora/energia) × percentual.
// Não incide sobre acabamento, itens inclusos, frete, margem, descontos ou acréscimos.
function failureReserveFor(filamentCost: number, printerCost: number, params: AdvancedParams): number {
  if (!params.printFailureEnabled) return 0
  const percent = Number.isFinite(params.printFailurePercent) ? params.printFailurePercent : 0
  const safePercent = Math.min(100, Math.max(0, percent))
  return (filamentCost + printerCost) * (safePercent / 100)
}

// Itens inclusos: valor comercial unitário = custo unitário × (1 + margem / 100).
// O valor unitário não é arredondado antes de multiplicar; apenas o subtotal recebe duas casas.
function calculateIncludedItems(items: IncludedItem[], params: AdvancedParams): CalculatedIncludedItem[] {
  const marginPercent = Math.max(0, Number.isFinite(params.includedItemsMargin) ? params.includedItemsMargin : 0)
  return (items ?? []).map((item) => {
    const unitCost = Math.max(0, Number.isFinite(item.unitCost) ? item.unitCost : 0)
    const quantity = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0)
    const commercialUnitValue = unitCost * (1 + marginPercent / 100)
    const subtotal = roundToCents(commercialUnitValue * quantity)
    return { ...item, unitCost, quantity, marginPercent, commercialUnitValue, subtotal }
  })
}

interface AdjustedTotals {
  profit: number
  urgencyAmount: number
  surchargeAmount: number
  discountAmount: number
  final: number
}

function applyAdjustments(
  baseSubtotal: number,
  finishingSubtotal: number,
  includedItemsTotal: number,
  input: CalculatorInput,
  params: AdvancedParams,
): AdjustedTotals {
  // A margem geral incide apenas sobre filamento, impressora/energia, reserva e frete.
  const profit = baseSubtotal * ((params.profitMargin || 0) / 100)
  const afterProfit = baseSubtotal + profit + finishingSubtotal + includedItemsTotal
  const urgencyPercent = params.urgency[input.urgency] || 0
  const urgencyAmount = afterProfit * (urgencyPercent / 100)
  const urgencyMultiplier = 1 + urgencyPercent / 100
  // O arredondamento incide só sobre a peça; itens inclusos entram com centavos e margem própria.
  const pieceValue = (baseSubtotal + profit + finishingSubtotal) * urgencyMultiplier
  const includedItemsValue = includedItemsTotal * urgencyMultiplier
  const commercialValue = roundFinalValue(pieceValue, params.roundFinalValue) + includedItemsValue
  // Acréscimo e desconto, percentuais ou em R$, usam o valor comercial já arredondado.
  let surchargeAmount = 0
  if (input.surchargeValue > 0) {
    surchargeAmount =
      input.surchargeType === "percent"
        ? commercialValue * (input.surchargeValue / 100)
        : input.surchargeValue
  }
  let discountAmount = 0
  if (input.discountValue > 0) {
    discountAmount =
      input.discountType === "percent"
        ? commercialValue * (input.discountValue / 100)
        : input.discountValue
  }
  const final = roundToCents(Math.max(0, commercialValue + surchargeAmount - discountAmount))
  return { profit, urgencyAmount, surchargeAmount, discountAmount, final }
}

// Ordem dos cálculos:
// 1. custos diretos (filamento, impressora/energia, acabamento, frete);
// 2. reserva para falha de impressão sobre filamento + impressora/energia (quando habilitada);
// 3. margem geral sobre os custos-base (inclui a reserva e o frete);
// 4. urgência sobre peça e itens inclusos; arredondamento automático somente na peça;
// 5. itens inclusos somados com margem própria e centavos preservados;
// 6. acréscimo e desconto comerciais sobre o valor já arredondado.
export function calculate(input: CalculatorInput, params: AdvancedParams): CalculationResult {
  const qty = Math.max(1, input.quantity || 0)
  const weight = Math.max(0, input.weight || 0)

  // 1. Custo por grama
  const pricePerGram = (input.filamentPricePerKg || 0) / 1000
  // 2. Custo total do filamento (por peça)
  const filamentCostPerPiece = weight * pricePerGram
  // 3. Multiplicar pela quantidade
  const filamentCost = filamentCostPerPiece * qty

  const weightTotal = weight * qty
  const freightRate = params.vehicle === "motorcycle" ? 0.8 : 1.2
  const freightCost = params.freightEnabled
    ? Math.max(0, params.freightDistanceKm || 0) * freightRate
    : 0
  const timePerPieceMinutes = (input.hours || 0) * 60 + (input.minutes || 0)
  const timeTotalMinutes = timePerPieceMinutes * qty

  const emptyResult: CalculationResult = {
    pricePerGram,
    weightTotal,
    timePerPieceMinutes,
    timeTotalMinutes,
    filamentCost,
    printerCost: 0,
    failureReserve: 0,
    finishingCost: 0,
    includedItems: [],
    includedItemsTotal: 0,
    itemsCost: 0,
    freightCost: 0,
    subtotal: filamentCost,
    profit: 0,
    urgencyAmount: 0,
    surchargeAmount: 0,
    discountAmount: 0,
    final: roundFinalValue(filamentCost, params.roundFinalValue),
    finalPerPiece: qty > 0 ? roundFinalValue(filamentCost, params.roundFinalValue) / qty : 0,
  }

  if (input.filamentOnly) return emptyResult

  // 4. Custo impressora + energia
  const printerCost = (timeTotalMinutes / 60) * (params.hourlyRate || 0)
  // 5. Acabamento (direto, fora da margem)
  const finishingCost = finishingPerPiece(input.finishing, params) * qty
  // 6. Reserva para falha de impressão
  const failureReserve = failureReserveFor(filamentCost, printerCost, params)
  // 7. Itens inclusos com margem própria
  const includedItems = calculateIncludedItems(input.includedItems, params)
  const includedItemsTotal = roundToCents(includedItems.reduce((total, item) => total + item.subtotal, 0))
  const itemsCost = roundToCents(includedItems.reduce((total, item) => total + item.unitCost * item.quantity, 0))
  // 8. Custos-base usados para a margem geral
  const baseSubtotal = filamentCost + printerCost + failureReserve + freightCost
  const subtotal = baseSubtotal + finishingCost + includedItemsTotal
  const { profit, urgencyAmount, surchargeAmount, discountAmount, final } = applyAdjustments(
    baseSubtotal,
    finishingCost,
    includedItemsTotal,
    input,
    params,
  )

  return {
    pricePerGram,
    weightTotal,
    timePerPieceMinutes,
    timeTotalMinutes,
    filamentCost,
    printerCost,
    failureReserve,
    finishingCost,
    includedItems,
    includedItemsTotal,
    itemsCost,
    freightCost,
    subtotal,
    profit,
    urgencyAmount,
    surchargeAmount,
    discountAmount,
    final,
    finalPerPiece: qty > 0 ? final / qty : 0,
  }
}

export function formatBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number.isFinite(value) ? value : 0)
}

export function formatPercent(value: number): string {
  return (Number.isFinite(value) ? value : 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })
}

export function formatTime(totalMinutes: number): string {
  const minutes = Math.round(totalMinutes)
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h > 0 && m > 0) return `${h}h ${m}min`
  if (h > 0) return `${h}h`
  return `${m}min`
}

export const MATERIALS = ["PLA", "PETG", "ABS", "TPU", "ASA", "Outro"] as const

export const FINISHING_LABELS: Record<Finishing, string> = {
  none: "Nenhum",
  sanding: "Lixar",
  painting: "Pintar",
  both: "Lixar e Pintar",
}

export const URGENCY_LABELS: Record<Urgency, string> = {
  normal: "Normal",
  urgent: "Urgente",
  veryUrgent: "Muito urgente",
}
