import { calculate } from "../lib/calc"
import { readBudgetCalculatorData } from "../lib/budget-snapshot"

const marker = "#calculator-data="
const legacy = {
  input: {
    filamentOnly: false, weight: 200, hours: 5, minutes: 0, material: "PLA", filamentPricePerKg: 100, quantity: 1,
    finishing: "none", additionalCosts: "both", additionalCostQuantity: 10, urgency: "normal",
    discountValue: 0, discountType: "brl", discountNote: "", surchargeValue: 0, surchargeType: "brl", surchargeNote: "",
    freightEnabled: false, freightOrigin: "", freightDestination: "", freightDistanceKm: 0, vehicle: "car",
  },
  params: {
    hourlyRate: 4, profitMargin: 40, sandingCost: 10, paintingCost: 20,
    packagingQuantity: 200, packagingTotalCost: 21, accessoryQuantity: 150, accessoryTotalCost: 54,
    roundFinalValue: false, freightEnabled: false, freightOrigin: "", freightDestination: "", freightDistanceKm: 0,
    vehicle: "car", urgency: { normal: 0, urgent: 20, veryUrgent: 50 },
  },
}
const snapshot = `data:image/svg+xml,x${marker}${encodeURIComponent(JSON.stringify(legacy))}`
const data = readBudgetCalculatorData(snapshot)
if (!data) throw new Error("legacy snapshot not parsed")
console.log("items", data.input.includedItems.map((i) => `${i.name}:${i.unitCost}x${i.quantity}`))
console.log("params margin/reserve", data.params.includedItemsMargin, data.params.printFailureEnabled, data.params.printFailurePercent)
const r = calculate(data.input, data.params)
// Custo: filamento 20 + impressora 20 + lucro 40% (16) + itens 4,70 = 60,70
console.log("itemsTotal", r.includedItemsTotal, "final", r.final)
if (Math.abs(r.includedItemsTotal - 4.7) > 1e-9 || Math.abs(r.final - 60.7) > 1e-9) {
  console.error("LEGACY MISMATCH")
  process.exit(1)
}
console.log("LEGACY SNAPSHOT OK")
