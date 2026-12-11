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
  additionalCostQuantity: number | null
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

export function unitAdditionalCost(quantity: number, totalCost: number): number {
  if (quantity <= 0) return 0
  return Math.round((Math.max(0, totalCost) / quantity) * 100) / 100
}

function roundToCents(value: number): number {
  return Math.round(value * 100) / 100
}

function roundFinalValue(value: number, enabled: boolean): number {
  return enabled ? Math.ceil(roundToCents(value)) : value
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
  packagedExtrasSubtotal: number,
  input: CalculatorInput,
  params: AdvancedParams,
): AdjustedTotals {
  // A margem incide apenas sobre filamento, impressora/energia e frete.
  const profit = baseSubtotal * ((params.profitMargin || 0) / 100)
  const afterProfit = baseSubtotal + profit + finishingSubtotal + packagedExtrasSubtotal
  const urgencyPercent = params.urgency[input.urgency] || 0
  const urgencyAmount = afterProfit * (urgencyPercent / 100)
  const urgencyMultiplier = 1 + urgencyPercent / 100
  // O arredondamento incide só sobre a peça; embalagem e acessórios entram com centavos.
  const pieceValue = (baseSubtotal + profit + finishingSubtotal) * urgencyMultiplier
  const packagedExtrasValue = packagedExtrasSubtotal * urgencyMultiplier
  const commercialValue = roundFinalValue(pieceValue, params.roundFinalValue) + packagedExtrasValue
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
  const additionalQuantity = Math.max(1, Math.round(input.additionalCostQuantity ?? qty))
  const packagingUnitCost = unitAdditionalCost(params.packagingQuantity, params.packagingTotalCost)
  const accessoryUnitCost = unitAdditionalCost(params.accessoryQuantity, params.accessoryTotalCost)
  const packagingCost = ["packaging", "both"].includes(input.additionalCosts)
    ? packagingUnitCost * additionalQuantity
    : 0
  const accessoryCost = ["accessory", "both"].includes(input.additionalCosts)
    ? accessoryUnitCost * additionalQuantity
    : 0
  // 6. Custos-base usados para a margem. Acabamento, embalagem e acessórios são adicionais diretos.
  const baseSubtotal = filamentCost + printerCost + freightCost
  const packagedExtrasSubtotal = packagingCost + accessoryCost
  const subtotal = baseSubtotal + finishingCost + packagedExtrasSubtotal
  // 7. Lucro, urgência, arredondamento automático, acréscimo e desconto, nessa ordem.
  const { profit, urgencyAmount, surchargeAmount, discountAmount, final } = applyAdjustments(
    baseSubtotal,
    finishingCost,
    packagedExtrasSubtotal,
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
