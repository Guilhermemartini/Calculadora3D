import { calculate, DEFAULT_PARAMS, type AdvancedParams, type CalculatorInput, type IncludedItem } from "../lib/calc"

function baseInput(over: Partial<CalculatorInput> = {}): CalculatorInput {
  return {
    filamentOnly: false,
    weight: 250,
    hours: 10,
    minutes: 0,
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
    ...over,
  }
}

function params(over: Partial<AdvancedParams> = {}): AdvancedParams {
  return { ...DEFAULT_PARAMS, ...over }
}

const item = (unitCost: number, quantity: number, id: string): IncludedItem => ({
  id,
  name: id,
  category: "packaging",
  imagePath: null,
  unitCost,
  quantity,
})

let failures = 0
function check(label: string, actual: number, expected: number) {
  const ok = Math.abs(actual - expected) < 0.000001
  if (!ok) failures += 1
  console.log(`${ok ? "OK " : "FAIL"} ${label}: ${actual} (esperado ${expected})`)
}

// Margem dos itens: custo 0,10 em 0/20/50/100%
for (const [margin, expected] of [[0, 0.1], [20, 0.12], [50, 0.15], [100, 0.2]] as const) {
  const result = calculate(baseInput({ includedItems: [item(0.1, 1, "x")] }), params({ includedItemsMargin: margin }))
  check(`margem ${margin}% -> subtotal`, result.includedItems[0].subtotal, expected)
  check(`margem ${margin}% -> total itens`, result.includedItemsTotal, expected)
}

// Exemplo 03.2: 0,11 e 0,36 com 20% e 30 unidades
const ex = calculate(
  baseInput({ includedItems: [item(0.11, 30, "emb"), item(0.36, 30, "ac")] }),
  params({ includedItemsMargin: 20 }),
)
check("exemplo embalagem", ex.includedItems[0].subtotal, 3.96)
check("exemplo acessório", ex.includedItems[1].subtotal, 12.96)
check("exemplo total", ex.includedItemsTotal, 16.92)

// Reserva de falha: base 50 (filamento 25 + impressora 25) e 10% -> 5
const reserve = calculate(baseInput({ weight: 250, hours: 6.25 }), params({ hourlyRate: 4, printFailureEnabled: true, printFailurePercent: 10 }))
check("base filamento+impressora", reserve.filamentCost + reserve.printerCost, 50)
check("reserva 10%", reserve.failureReserve, 5)
check("faturamento sem margem na base?", reserve.subtotal, 55)

// Reserva não incide sobre acabamento nem itens
const reserve2 = calculate(
  baseInput({ weight: 250, hours: 6.25, finishing: "painting", includedItems: [item(0.1, 10, "x")] }),
  params({ hourlyRate: 4, paintingCost: 20, printFailureEnabled: true, printFailurePercent: 10 }),
)
check("reserva ignorando acabamento/itens", reserve2.failureReserve, 5)

// Desabilitada: percentual preservado não impacta
const off = calculate(baseInput({ weight: 250, hours: 6.25 }), params({ hourlyRate: 4, printFailureEnabled: false, printFailurePercent: 50 }))
check("reserva desabilitada", off.failureReserve, 0)
check("subtotal desabilitada", off.subtotal, 50)

// Comparação antes/depois: mesmos dados sem reserva e margem de itens 0% equivalem à fórmula anterior
// Old: filament=25, printer=25, items (0.11*10 + 0.36*10) = 4.70, margin 40% base 50 => 20, urgency 0
const compare = calculate(
  baseInput({ weight: 250, hours: 6.25, includedItems: [item(0.11, 10, "emb"), item(0.36, 10, "ac")] }),
  params({ hourlyRate: 4, profitMargin: 40, includedItemsMargin: 0 }),
)
check("comparação itens", compare.includedItemsTotal, 4.7)
check("comparação lucro", compare.profit, 20)
check("comparação final", compare.final, 74.7)

// Arredondamento automático incide só na peça
const rounded = calculate(
  baseInput({ weight: 255, hours: 6.25, includedItems: [item(0.11, 10, "emb")] }),
  params({ hourlyRate: 4, profitMargin: 0, includedItemsMargin: 0, roundFinalValue: true }),
)
// peça = 25,5 + 25 = 50,5 -> arredondada para 51; itens entram com centavos (1,10)
check("arredonda peça 50,5->51 e mantém itens", rounded.final, 52.1)
check("arredondada subtotal", rounded.includedItemsTotal, 1.1)

// Desconto/acréscimo após arredondamento
const adj = calculate(
  baseInput({ weight: 250, hours: 6.25, surchargeValue: 10, discountValue: 5 }),
  params({ hourlyRate: 4, profitMargin: 0, roundFinalValue: false }),
)
check("acréscimo e desconto", adj.final, 55)

console.log(failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECKS FAILED`)
process.exit(failures === 0 ? 0 : 1)
