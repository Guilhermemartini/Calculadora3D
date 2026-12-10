import { jsPDF } from "jspdf"
import {
  type AdjustmentType,
  type CalculationResult,
  type CalculatorInput,
  FINISHING_LABELS,
  formatBRL,
  formatPercent,
} from "@/lib/calc"
import { formatPhoneForDisplay } from "@/lib/phone"
import { formatIsoDate, type QuoteDocumentData } from "@/lib/quote-details"

type RGB = [number, number, number]

// Cores do tema escuro de app/globals.css, convertidas de oklch para sRGB.
const COLOR_BACKGROUND: RGB = [15, 14, 13]
const COLOR_PRIMARY: RGB = [255, 110, 29]
const COLOR_TEXT: RGB = [245, 244, 242]
const COLOR_MUTED: RGB = [161, 161, 161]
const COLOR_LINE: RGB = [48, 47, 46]
const COLOR_ON_PRIMARY: RGB = [22, 19, 16]

const MARGIN_X = 16
const HEADER_TOP = 16
const PAGE_TOP = 20
const LINE_HEIGHT = 5
const ROW_MIN_HEIGHT = 7

type Row = { label: string; value: string }

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "orcamento"
}

function imageFormat(dataUrl: string): "PNG" | "JPEG" {
  return dataUrl.startsWith("data:image/png") ? "PNG" : "JPEG"
}

// Preço de venda antes do desconto e do acréscimo, na mesma base usada pelo cálculo.
function commercialSubtotal(result: CalculationResult): number {
  return result.subtotal + result.profit + result.urgencyAmount
}

export function generateQuotePDF(input: CalculatorInput, result: CalculationResult, quote: QuoteDocumentData) {
  const doc = new jsPDF({ unit: "mm", format: "a4" })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const contentWidth = pageWidth - MARGIN_X * 2
  const contentBottom = pageHeight - 34
  const now = new Date()
  const { company, customer, commercial } = quote
  const budgetName = quote.budgetName.trim()
  let y = 0

  const paintPageBackground = () => {
    doc.setFillColor(...COLOR_BACKGROUND)
    doc.rect(0, 0, pageWidth, pageHeight, "F")
  }
  paintPageBackground()

  const setFont = (style: "normal" | "bold" | "italic", size: number, color: RGB = COLOR_TEXT) => {
    doc.setFont("helvetica", style)
    doc.setFontSize(size)
    doc.setTextColor(...color)
  }

  const ensureSpace = (height: number) => {
    if (y + height <= contentBottom) return
    doc.addPage()
    paintPageBackground()
    y = PAGE_TOP
  }

  const sectionTitle = (title: string) => {
    ensureSpace(14)
    setFont("bold", 11, COLOR_PRIMARY)
    doc.text(title.toUpperCase(), MARGIN_X, y)
    y += 3
    doc.setDrawColor(...COLOR_LINE)
    doc.setLineWidth(0.3)
    doc.line(MARGIN_X, y, pageWidth - MARGIN_X, y)
    y += 6
  }

  const rows = (items: Row[]) => {
    for (const item of items) {
      setFont("normal", 10, COLOR_TEXT)
      const valueLines = doc.splitTextToSize(item.value, contentWidth * 0.6)
      const height = Math.max(ROW_MIN_HEIGHT, valueLines.length * LINE_HEIGHT + 2)
      ensureSpace(height)
      setFont("normal", 10, COLOR_MUTED)
      doc.text(item.label, MARGIN_X, y)
      setFont("normal", 10, COLOR_TEXT)
      doc.text(valueLines, pageWidth - MARGIN_X, y, { align: "right" })
      y += height
    }
  }

  const paragraph = (label: string, text: string) => {
    ensureSpace(LINE_HEIGHT + 4)
    setFont("normal", 9, COLOR_MUTED)
    doc.text(label, MARGIN_X, y)
    y += 5
    setFont("normal", 10, COLOR_TEXT)
    for (const line of doc.splitTextToSize(text, contentWidth)) {
      ensureSpace(LINE_HEIGHT)
      doc.text(line, MARGIN_X, y)
      y += LINE_HEIGHT
    }
    y += 3
  }

  // Observação posicionada logo abaixo do ajuste a que se refere.
  const adjustment = (label: string, sign: "+" | "-", amount: number, type: AdjustmentType, value: number, note: string) => {
    const percentText = type === "percent" ? ` (${formatPercent(value)}%)` : ""
    rows([{ label: `${label}${percentText}`, value: `${sign} ${formatBRL(amount)}` }])
    const trimmedNote = note.trim()
    if (!trimmedNote) return
    setFont("italic", 9, COLOR_MUTED)
    for (const line of doc.splitTextToSize(trimmedNote, contentWidth - 6)) {
      ensureSpace(LINE_HEIGHT)
      doc.text(line, MARGIN_X + 6, y)
      y += 4.5
    }
    y += 2
  }

  // Cabeçalho
  let leftBottom = HEADER_TOP
  if (company.logoData) {
    const properties = doc.getImageProperties(company.logoData)
    const ratio = Math.min(40 / properties.width, 18 / properties.height)
    const logoHeight = properties.height * ratio
    doc.addImage(company.logoData, imageFormat(company.logoData), MARGIN_X, HEADER_TOP, properties.width * ratio, logoHeight)
    leftBottom = HEADER_TOP + logoHeight + 4
  }
  if (company.companyName.trim()) {
    setFont("bold", 12)
    doc.text(company.companyName.trim(), MARGIN_X, leftBottom + 4)
    leftBottom += 7
  }
  setFont("bold", 20, COLOR_PRIMARY)
  doc.text("Orçamento", pageWidth - MARGIN_X, HEADER_TOP + 6, { align: "right" })
  setFont("normal", 9, COLOR_MUTED)
  if (quote.budgetNumber) {
    doc.text(`Nº ${quote.budgetNumber}`, pageWidth - MARGIN_X, HEADER_TOP + 12, { align: "right" })
  }
  doc.text(`Emissão: ${now.toLocaleDateString("pt-BR")}`, pageWidth - MARGIN_X, HEADER_TOP + 17, { align: "right" })
  y = Math.max(leftBottom, HEADER_TOP + 20) + 2
  doc.setDrawColor(...COLOR_PRIMARY)
  doc.setLineWidth(0.6)
  doc.line(MARGIN_X, y, pageWidth - MARGIN_X, y)
  y += 10

  // Dados do cliente (somente campos preenchidos)
  const customerRows: Row[] = []
  if (customer.name.trim()) customerRows.push({ label: "Nome", value: customer.name.trim() })
  if (customer.phone.trim()) customerRows.push({ label: "Telefone / WhatsApp", value: formatPhoneForDisplay(customer.phone) })
  if (customer.deliveryDate) customerRows.push({ label: "Data prevista de entrega", value: formatIsoDate(customer.deliveryDate) })
  if (customer.deliveryTime) customerRows.push({ label: "Horário de entrega", value: customer.deliveryTime })
  if (customerRows.length) {
    sectionTitle("Dados do cliente")
    rows(customerRows)
    y += 4
  }

  // Produto
  sectionTitle("Produto")
  const productRows: Row[] = []
  if (budgetName) productRows.push({ label: "Produto", value: budgetName })
  productRows.push({ label: "Quantidade", value: `${input.quantity} peça(s)` })
  if (commercial.productColor.trim()) productRows.push({ label: "Cor", value: commercial.productColor.trim() })
  if (commercial.productDimensions.trim()) productRows.push({ label: "Dimensões", value: commercial.productDimensions.trim() })
  if (!input.filamentOnly && input.finishing !== "none") productRows.push({ label: "Acabamento", value: FINISHING_LABELS[input.finishing] })
  if (commercial.showMaterialInPdf && input.material) productRows.push({ label: "Material", value: input.material })
  rows(productRows)
  if (commercial.productDescription.trim()) {
    y += 2
    paragraph("Descrição", commercial.productDescription.trim())
  }
  y += 4

  // Valores comerciais
  sectionTitle("Valores")
  const subtotal = commercialSubtotal(result)
  const valueRows: Row[] = []
  if (input.quantity > 1) valueRows.push({ label: "Valor unitário", value: formatBRL(result.finalPerPiece) })
  valueRows.push({ label: "Subtotal comercial", value: formatBRL(subtotal) })
  rows(valueRows)

  if (result.surchargeAmount > 0) {
    adjustment("Acréscimo", "+", result.surchargeAmount, input.surchargeType, input.surchargeValue, input.surchargeNote)
  }
  if (result.discountAmount > 0) {
    adjustment("Desconto", "-", result.discountAmount, input.discountType, input.discountValue, input.discountNote)
  }
  const roundingDifference = result.final - (subtotal + result.surchargeAmount - result.discountAmount)
  if (Math.abs(roundingDifference) >= 0.005) {
    rows([{
      label: "Arredondamento",
      value: `${roundingDifference > 0 ? "+" : "-"} ${formatBRL(Math.abs(roundingDifference))}`,
    }])
  }

  // Destaque do valor total
  ensureSpace(26)
  y += 2
  doc.setFillColor(...COLOR_PRIMARY)
  doc.roundedRect(MARGIN_X, y, contentWidth, 18, 3, 3, "F")
  setFont("normal", 11, COLOR_ON_PRIMARY)
  doc.text("Valor total", MARGIN_X + 6, y + 11)
  setFont("bold", 18, COLOR_ON_PRIMARY)
  doc.text(formatBRL(result.final), pageWidth - MARGIN_X - 6, y + 12, { align: "right" })
  y += 26

  // Condições comerciais
  const conditionRows: Row[] = []
  if (commercial.validity.trim()) conditionRows.push({ label: "Validade do orçamento", value: commercial.validity.trim() })
  if (commercial.paymentTerms.trim()) conditionRows.push({ label: "Forma de pagamento", value: commercial.paymentTerms.trim() })
  if (conditionRows.length || commercial.commercialNotes.trim()) {
    sectionTitle("Condições comerciais")
    rows(conditionRows)
    if (commercial.commercialNotes.trim()) {
      if (conditionRows.length) y += 2
      paragraph("Observações", commercial.commercialNotes.trim())
    }
  }

  // Rodapé com dados comerciais da empresa, em todas as páginas
  const footerItems = [
    company.companyName.trim(),
    company.whatsapp.trim() ? `WhatsApp: ${formatPhoneForDisplay(company.whatsapp)}` : "",
    company.instagram.trim() ? `Instagram: ${company.instagram.trim()}` : "",
    company.email.trim(),
  ].filter(Boolean)
  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page)
    const footerY = pageHeight - 16
    doc.setDrawColor(...COLOR_LINE)
    doc.setLineWidth(0.3)
    doc.line(MARGIN_X, footerY - 5, pageWidth - MARGIN_X, footerY - 5)
    setFont("normal", 8, COLOR_MUTED)
    if (footerItems.length) {
      doc.text(doc.splitTextToSize(footerItems.join("  ·  "), contentWidth * 0.7), MARGIN_X, footerY)
    }
    doc.text("Valores sujeitos a alteração.", pageWidth - MARGIN_X, footerY, { align: "right" })
  }

  const dateSuffix = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`
  doc.save(`orcamento-${slugify(budgetName || "impressao-3d")}-${dateSuffix}.pdf`)
}
