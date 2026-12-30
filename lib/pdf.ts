import { jsPDF } from "jspdf"
import type { CalculationResult, CalculatorInput } from "@/lib/calc"
import { companyDisplayName, formatCompanyAddress } from "@/lib/company"
import { formatPhoneForDisplay } from "@/lib/phone"
import type { QuoteDocumentData } from "@/lib/quote-details"
import { buildQuoteDocumentModel, type QuoteField, type QuoteValueField } from "@/lib/quote-document"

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

export function generateQuotePDF(input: CalculatorInput, result: CalculationResult, quote: QuoteDocumentData) {
  const doc = new jsPDF({ unit: "mm", format: "a4" })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const contentWidth = pageWidth - MARGIN_X * 2
  const contentBottom = pageHeight - 34
  const now = new Date()
  const { company } = quote
  const budgetName = quote.budgetName.trim()
  const model = buildQuoteDocumentModel(input, result, quote)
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

  const rows = (items: QuoteField[]) => {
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

  // Observação posicionada logo abaixo do valor a que se refere.
  const valueRows = (items: QuoteValueField[]) => {
    for (const item of items) {
      rows([item])
      if (!item.note) continue
      setFont("italic", 9, COLOR_MUTED)
      for (const line of doc.splitTextToSize(item.note, contentWidth - 6)) {
        ensureSpace(LINE_HEIGHT)
        doc.text(line, MARGIN_X + 6, y)
        y += 4.5
      }
      y += 2
    }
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
  const displayName = companyDisplayName(company)
  if (displayName) {
    setFont("bold", 12)
    doc.text(displayName, MARGIN_X, leftBottom + 4)
    leftBottom += 7
  }
  if (company.taxId.trim()) {
    setFont("normal", 8, COLOR_MUTED)
    doc.text(`CPF/CNPJ: ${company.taxId.trim()}`, MARGIN_X, leftBottom + 1)
    leftBottom += 5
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
  if (model.customer.length) {
    sectionTitle("Dados do cliente")
    rows(model.customer)
    y += 4
  }

  // Produto
  sectionTitle("Produto")
  rows(model.product)
  if (model.productDescription) {
    y += 2
    paragraph("Descrição", model.productDescription)
  }
  y += 4

  // Valores comerciais
  sectionTitle("Valores")
  valueRows(model.values)

  // Destaque do valor total
  ensureSpace(26)
  y += 2
  doc.setFillColor(...COLOR_PRIMARY)
  doc.roundedRect(MARGIN_X, y, contentWidth, 18, 3, 3, "F")
  setFont("normal", 11, COLOR_ON_PRIMARY)
  doc.text("Valor total", MARGIN_X + 6, y + 11)
  setFont("bold", 18, COLOR_ON_PRIMARY)
  doc.text(model.total, pageWidth - MARGIN_X - 6, y + 12, { align: "right" })
  y += 26

  // Condições comerciais
  if (model.conditions.length || model.commercialNotes) {
    sectionTitle("Condições comerciais")
    rows(model.conditions)
    if (model.commercialNotes) {
      if (model.conditions.length) y += 2
      paragraph("Observações", model.commercialNotes)
    }
  }

  // Rodapé com dados comerciais da empresa, em todas as páginas (somente campos preenchidos)
  const footerContact = [
    displayName,
    company.whatsapp.trim() ? `WhatsApp: ${formatPhoneForDisplay(company.whatsapp)}` : "",
    company.phone.trim() && company.phone.trim() !== company.whatsapp.trim()
      ? `Telefone: ${formatPhoneForDisplay(company.phone)}`
      : "",
    company.instagram.trim() ? `Instagram: ${company.instagram.trim()}` : "",
    company.email.trim(),
    company.website.trim(),
  ].filter(Boolean)
  const footerAddress = formatCompanyAddress(company)
  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page)
    const footerTop = pageHeight - 22
    doc.setDrawColor(...COLOR_LINE)
    doc.setLineWidth(0.3)
    doc.line(MARGIN_X, footerTop - 5, pageWidth - MARGIN_X, footerTop - 5)
    setFont("normal", 8, COLOR_MUTED)
    let footerY = footerTop
    if (footerContact.length) {
      const contactLines = doc.splitTextToSize(footerContact.join("  ·  "), contentWidth * 0.7)
      doc.text(contactLines, MARGIN_X, footerY)
      footerY += contactLines.length * 3.5
    }
    if (footerAddress) {
      const addressLines = doc.splitTextToSize(footerAddress, contentWidth * 0.7)
      doc.text(addressLines, MARGIN_X, footerY)
    }
    doc.text("Valores sujeitos a alteração.", pageWidth - MARGIN_X, footerTop, { align: "right" })
  }

  const dateSuffix = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`
  doc.save(`orcamento-${slugify(budgetName || "impressao-3d")}-${dateSuffix}.pdf`)
}
