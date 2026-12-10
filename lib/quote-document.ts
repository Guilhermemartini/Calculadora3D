import {
  type AdjustmentType,
  type CalculationResult,
  type CalculatorInput,
  FINISHING_LABELS,
  formatBRL,
  formatPercent,
} from "@/lib/calc"
import { formatPhoneForDisplay } from "@/lib/phone"
import { formatIsoDate, formatValidityDays, type QuoteDocumentData } from "@/lib/quote-details"

export type QuoteField = { label: string; value: string }
export type QuoteValueField = QuoteField & { note: string }

export type QuoteDocumentModel = {
  customer: QuoteField[]
  product: QuoteField[]
  productDescription: string
  values: QuoteValueField[]
  total: string
  conditions: QuoteField[]
  commercialNotes: string
}

// Preço de venda antes do desconto e do acréscimo, na mesma base usada pelo cálculo.
function commercialSubtotal(result: CalculationResult): number {
  return result.subtotal + result.profit + result.urgencyAmount
}

function adjustmentLabel(label: string, type: AdjustmentType, value: number): string {
  return type === "percent" ? `${label} (${formatPercent(value)}%)` : label
}

export function buildQuoteDocumentModel(
  input: CalculatorInput,
  result: CalculationResult,
  quote: QuoteDocumentData,
): QuoteDocumentModel {
  const { customer, commercial } = quote
  const budgetName = quote.budgetName.trim()
  const subtotal = commercialSubtotal(result)

  const customerFields: QuoteField[] = []
  if (customer.name.trim()) customerFields.push({ label: "Nome", value: customer.name.trim() })
  if (customer.phone.trim()) customerFields.push({ label: "Telefone / WhatsApp", value: formatPhoneForDisplay(customer.phone) })
  if (customer.deliveryDate) customerFields.push({ label: "Data prevista de entrega", value: formatIsoDate(customer.deliveryDate) })
  if (customer.deliveryTime) customerFields.push({ label: "Horário de entrega", value: customer.deliveryTime })

  const productFields: QuoteField[] = []
  if (budgetName) productFields.push({ label: "Produto", value: budgetName })
  productFields.push({ label: "Quantidade", value: `${input.quantity} peça(s)` })
  if (commercial.productColor.trim()) productFields.push({ label: "Cor", value: commercial.productColor.trim() })
  if (commercial.productDimensions.trim()) productFields.push({ label: "Dimensões", value: commercial.productDimensions.trim() })
  if (!input.filamentOnly && input.finishing !== "none") productFields.push({ label: "Acabamento", value: FINISHING_LABELS[input.finishing] })
  if (commercial.showMaterialInPdf && input.material) productFields.push({ label: "Material", value: input.material })

  const values: QuoteValueField[] = []
  if (input.quantity > 1) values.push({ label: "Valor unitário", value: formatBRL(result.finalPerPiece), note: "" })
  values.push({ label: "Subtotal comercial", value: formatBRL(subtotal), note: "" })
  if (result.surchargeAmount > 0) {
    values.push({
      label: adjustmentLabel("Acréscimo", input.surchargeType, input.surchargeValue),
      value: `+ ${formatBRL(result.surchargeAmount)}`,
      note: input.surchargeNote.trim(),
    })
  }
  if (result.discountAmount > 0) {
    values.push({
      label: adjustmentLabel("Desconto", input.discountType, input.discountValue),
      value: `- ${formatBRL(result.discountAmount)}`,
      note: input.discountNote.trim(),
    })
  }
  const roundingDifference = result.final - (subtotal + result.surchargeAmount - result.discountAmount)
  if (Math.abs(roundingDifference) >= 0.005) {
    values.push({
      label: "Arredondamento",
      value: `${roundingDifference > 0 ? "+" : "-"} ${formatBRL(Math.abs(roundingDifference))}`,
      note: "",
    })
  }

  const conditions: QuoteField[] = []
  const validity = formatValidityDays(commercial.validity)
  if (validity) conditions.push({ label: "Validade do orçamento", value: validity })
  if (commercial.paymentTerms.trim()) conditions.push({ label: "Forma de pagamento", value: commercial.paymentTerms.trim() })

  return {
    customer: customerFields,
    product: productFields,
    productDescription: commercial.productDescription.trim(),
    values,
    total: formatBRL(result.final),
    conditions,
    commercialNotes: commercial.commercialNotes.trim(),
  }
}

function fieldLines(fields: QuoteField[]): string[] {
  return fields.map((field) => `${field.label}: ${field.value}`)
}

function valueLines(fields: QuoteValueField[]): string[] {
  return fields.flatMap((field) =>
    field.note
      ? [`${field.label}: ${field.value}`, `   Observação: ${field.note}`]
      : [`${field.label}: ${field.value}`],
  )
}

export function buildQuoteText(model: QuoteDocumentModel): string {
  const sections: Array<{ title: string; lines: string[] }> = [
    { title: "Dados do cliente", lines: fieldLines(model.customer) },
    {
      title: "Produto",
      lines: [...fieldLines(model.product), ...(model.productDescription ? [`Descrição: ${model.productDescription}`] : [])],
    },
    { title: "Valores", lines: [...valueLines(model.values), `Valor total: ${model.total}`] },
    {
      title: "Condições comerciais",
      lines: [...fieldLines(model.conditions), ...(model.commercialNotes ? [`Observações: ${model.commercialNotes}`] : [])],
    },
  ]
  const body = sections
    .filter((section) => section.lines.length > 0)
    .flatMap((section) => [section.title.toUpperCase(), ...section.lines, ""])
  return ["ORÇAMENTO", "", ...body, "Valores sujeitos a alteração."].join("\n")
}
