import {
  type AdvancedParams,
  type CalculatorInput,
  type IncludedItem,
  unitAdditionalCost,
} from "@/lib/calc"

export type BudgetCalculatorData = {
  input: CalculatorInput
  params: AdvancedParams
}

const calculatorDataMarker = "#calculator-data="

export function createBudgetSnapshot(name: string, data: BudgetCalculatorData): string {
  const safeName = name.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&apos;",
    }
    return entities[character]
  })
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="420"><rect width="100%" height="100%" fill="#171717"/><text x="50%" y="48%" text-anchor="middle" fill="#f97316" font-size="34" font-family="sans-serif">${safeName}</text><text x="50%" y="60%" text-anchor="middle" fill="#a3a3a3" font-size="18" font-family="sans-serif">Preview do modelo 3D</text></svg>`
  const serializedData = encodeURIComponent(JSON.stringify(data))
  return `data:image/svg+xml,${encodeURIComponent(svg)}${calculatorDataMarker}${serializedData}`
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

// Orçamentos anteriores à etapa 03 guardavam a seleção de embalagem/acessório e as
// quantidades/valores nos parâmetros. A conversão preserva exatamente o custo usado na época.
function legacyIncludedItems(input: Record<string, unknown>, params: Record<string, unknown>): IncludedItem[] {
  const selection = input.additionalCosts
  if (!["packaging", "accessory", "both"].includes(String(selection))) return []
  const quantity = isNumber(input.additionalCostQuantity) && input.additionalCostQuantity > 0
    ? Math.max(1, Math.round(input.additionalCostQuantity))
    : Math.max(1, Math.round(isNumber(input.quantity) ? input.quantity : 1))
  const items: IncludedItem[] = []
  if (selection === "packaging" || selection === "both") {
    const total = isNumber(params.packagingTotalCost) ? params.packagingTotalCost : 0
    const acquired = isNumber(params.packagingQuantity) ? params.packagingQuantity : 0
    items.push({
      id: "legacy:packaging",
      name: "Embalagem",
      category: "packaging",
      imagePath: null,
      unitCost: unitAdditionalCost(acquired, total),
      quantity,
    })
  }
  if (selection === "accessory" || selection === "both") {
    const total = isNumber(params.accessoryTotalCost) ? params.accessoryTotalCost : 0
    const acquired = isNumber(params.accessoryQuantity) ? params.accessoryQuantity : 0
    items.push({
      id: "legacy:accessory",
      name: "Acessório",
      category: "accessory",
      imagePath: null,
      unitCost: unitAdditionalCost(acquired, total),
      quantity,
    })
  }
  return items
}

function readIncludedItems(input: Record<string, unknown>, params: Record<string, unknown>): IncludedItem[] {
  if (!Array.isArray(input.includedItems)) return legacyIncludedItems(input, params)
  return input.includedItems.filter(isRecord).flatMap((raw) => {
    const category = raw.category === "accessory" ? "accessory" : raw.category === "packaging" ? "packaging" : null
    if (!category) return []
    if (typeof raw.id !== "string" || typeof raw.name !== "string") return []
    if (!isNumber(raw.unitCost) || raw.unitCost < 0 || !isNumber(raw.quantity) || raw.quantity <= 0) return []
    return [{
      id: raw.id,
      name: raw.name,
      category,
      imagePath: typeof raw.imagePath === "string" ? raw.imagePath : null,
      unitCost: raw.unitCost,
      quantity: raw.quantity,
    }]
  })
}

export function readBudgetCalculatorData(snapshotData: string | null): BudgetCalculatorData | null {
  if (!snapshotData) return null
  const markerIndex = snapshotData.indexOf(calculatorDataMarker)
  if (markerIndex < 0) return null

  try {
    const value = JSON.parse(decodeURIComponent(snapshotData.slice(markerIndex + calculatorDataMarker.length))) as {
      input?: Record<string, unknown>
      params?: Record<string, unknown>
    }
    const input = value.input
    const params = value.params
    if (!isRecord(input) || !isRecord(params) || !isRecord(params.urgency)) return null

    const inputNumbers = [input.weight, input.hours, input.minutes, input.filamentPricePerKg, input.quantity, input.discountValue, input.freightDistanceKm]
    const urgency = params.urgency
    const parameterNumbers = [params.hourlyRate, params.profitMargin, params.sandingCost, params.paintingCost, urgency.normal, urgency.urgent, urgency.veryUrgent]
    const validInput = inputNumbers.every(isNumber)
      && typeof input.filamentOnly === "boolean"
      && typeof input.material === "string"
      && ["none", "sanding", "painting", "both"].includes(String(input.finishing ?? ""))
      && ["normal", "urgent", "veryUrgent"].includes(String(input.urgency ?? ""))
      && ["brl", "percent"].includes(String(input.discountType ?? ""))
      && typeof input.freightEnabled === "boolean"
      && typeof input.freightOrigin === "string"
      && typeof input.freightDestination === "string"
      && ["car", "motorcycle"].includes(String(input.vehicle ?? ""))
    const validParams = parameterNumbers.every(isNumber)
      && typeof params.roundFinalValue === "boolean"
      && typeof params.freightEnabled === "boolean"
      && typeof params.freightOrigin === "string"
      && typeof params.freightDestination === "string"
      && isNumber(params.freightDistanceKm)
      && ["car", "motorcycle"].includes(String(params.vehicle ?? ""))

    if (!validInput || !validParams) return null

    const printFailurePercent = isNumber(params.printFailurePercent) && params.printFailurePercent >= 0 && params.printFailurePercent <= 100
      ? params.printFailurePercent
      : 0
    const normalizedParams: AdvancedParams = {
      hourlyRate: params.hourlyRate as number,
      profitMargin: params.profitMargin as number,
      includedItemsMargin: isNumber(params.includedItemsMargin) && params.includedItemsMargin >= 0 ? params.includedItemsMargin : 0,
      printFailureEnabled: params.printFailureEnabled === true,
      printFailurePercent,
      sandingCost: params.sandingCost as number,
      paintingCost: params.paintingCost as number,
      roundFinalValue: params.roundFinalValue as boolean,
      freightEnabled: params.freightEnabled as boolean,
      freightOrigin: params.freightOrigin as string,
      freightDestination: params.freightDestination as string,
      freightDistanceKm: params.freightDistanceKm as number,
      vehicle: params.vehicle as AdvancedParams["vehicle"],
      urgency: {
        normal: urgency.normal as number,
        urgent: urgency.urgent as number,
        veryUrgent: urgency.veryUrgent as number,
      },
    }
    const normalizedInput: CalculatorInput = {
      filamentOnly: input.filamentOnly as boolean,
      weight: input.weight as number,
      hours: input.hours as number,
      minutes: input.minutes as number,
      material: input.material as string,
      filamentPricePerKg: input.filamentPricePerKg as number,
      quantity: input.quantity as number,
      finishing: input.finishing as CalculatorInput["finishing"],
      includedItems: readIncludedItems(input, params),
      urgency: input.urgency as CalculatorInput["urgency"],
      discountValue: input.discountValue as number,
      discountType: input.discountType as CalculatorInput["discountType"],
      discountNote: typeof input.discountNote === "string" ? input.discountNote : "",
      surchargeValue: isNumber(input.surchargeValue) && input.surchargeValue > 0 ? input.surchargeValue : 0,
      surchargeType: input.surchargeType === "percent" ? "percent" : "brl",
      surchargeNote: typeof input.surchargeNote === "string" ? input.surchargeNote : "",
      freightEnabled: input.freightEnabled as boolean,
      freightOrigin: input.freightOrigin as string,
      freightDestination: input.freightDestination as string,
      freightDistanceKm: input.freightDistanceKm as number,
      vehicle: input.vehicle as CalculatorInput["vehicle"],
    }
    return { input: normalizedInput, params: normalizedParams }
  } catch {
    return null
  }
}
