export type Finishing = "none" | "sanding" | "painting" | "both"
export type Urgency = "normal" | "urgent" | "veryUrgent"
export type AdjustmentType = "brl" | "percent"
export type DiscountType = AdjustmentType
export type AdditionalCosts = "none" | "packaging" | "accessory" | "both"
export type Vehicle = "car" | "motorcycle"

export interface AdvancedParams {
  hourlyRate: number // R$/h (impressora + energia)
  profitMargin: number // %
  sandingCost: number // R$
  paintingCost: number // R$
  packagingQuantity: number
  packagingTotalCost: number
  accessoryQuantity: number
  accessoryTotalCost: number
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
  additionalCosts: AdditionalCosts
  additionalCostsQuantity: number
  profitOnAdditionalCosts: boolean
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
  finishingCost: number
  packagingCost: number
  accessoryCost: number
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
  sandingCost: 10,
  paintingCost: 20,
  packagingQuantity: 0,
  packagingTotalCost: 0,
  accessoryQuantity: 0,
  accessoryTotalCost: 0,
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

function unitCost(quantity: number, totalCost: number): number {
  return quantity > 0 ? Math.max(0, totalCost) / quantity : 0
}

function roundFinalValue(value: number, enabled: boolean): number {
  return enabled ? Math.ceil(value) : value
}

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

  if (input.filamentOnly) {
    return {
      pricePerGram,
      weightTotal,
      timePerPieceMinutes,
      timeTotalMinutes,
      filamentCost,
      printerCost: 0,
      finishingCost: 0,
      packagingCost: 0,
      accessoryCost: 0,
      freightCost: 0,
      subtotal: filamentCost,
      profit: 0,
      urgencyAmount: 0,
      surchargeAmount: 0,
      discountAmount: 0,
      final: roundFinalValue(filamentCost, params.roundFinalValue),
      finalPerPiece: qty > 0 ? roundFinalValue(filamentCost, params.roundFinalValue) / qty : 0,
    }
  }

  // 4. Custo impressora + energia
  const printerCost = (timeTotalMinutes / 60) * (params.hourlyRate || 0)
  // 5. Acabamento
  const finishingCost = finishingPerPiece(input.finishing, params) * qty
  const packagingCostPerPiece = unitCost(params.packagingQuantity, params.packagingTotalCost)
  const accessoryCostPerPiece = unitCost(params.accessoryQuantity, params.accessoryTotalCost)
  const additionalCostsQty = Math.max(1, input.additionalCostsQuantity || 0)
  const packagingCost = ["packaging", "both"].includes(input.additionalCosts)
    ? packagingCostPerPiece * additionalCostsQty
    : 0
  const accessoryCost = ["accessory", "both"].includes(input.additionalCosts)
    ? accessoryCostPerPiece * additionalCostsQty
    : 0
  // 6. Custos-base usados para a margem. Acabamento, embalagem e acessórios são adicionais diretos.
  const baseSubtotal = filamentCost + printerCost + freightCost
  const additionalCostsSubtotal = packagingCost + accessoryCost
  const extrasSubtotal = finishingCost + additionalCostsSubtotal
  const subtotal = baseSubtotal + extrasSubtotal
  // 7. A margem incide sobre filamento, impressora/energia e frete. Orçamentos novos também aplicam sobre embalagem e acessórios, sem repetir a base.
  const marginBase = input.profitOnAdditionalCosts ? baseSubtotal + additionalCostsSubtotal : baseSubtotal
  const profit = marginBase * ((params.profitMargin || 0) / 100)
  const afterProfit = baseSubtotal + profit + extrasSubtotal
  // 8. Urgência
  const urgencyPercent = params.urgency[input.urgency] || 0
  const urgencyAmount = afterProfit * (urgencyPercent / 100)
  const afterUrgency = afterProfit + urgencyAmount
  // 9. Acréscimo (percentual calculado sobre a mesma base do desconto)
  let surchargeAmount = 0
  if (input.surchargeValue > 0) {
    surchargeAmount =
      input.surchargeType === "percent"
        ? afterUrgency * (input.surchargeValue / 100)
        : input.surchargeValue
  }
  // 10. Desconto
  let discountAmount = 0
  if (input.discountValue > 0) {
    discountAmount =
      input.discountType === "percent"
        ? afterUrgency * (input.discountValue / 100)
        : input.discountValue
  }
  // 11. Valor final
  const calculatedFinal = Math.max(0, afterUrgency + surchargeAmount - discountAmount)
  const final = roundFinalValue(calculatedFinal, params.roundFinalValue)

  return {
    pricePerGram,
    weightTotal,
    timePerPieceMinutes,
    timeTotalMinutes,
    filamentCost,
    printerCost,
    finishingCost,
    packagingCost,
    accessoryCost,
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
