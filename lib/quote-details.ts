export type CustomerDetails = {
  name: string
  phone: string
  deliveryDate: string
  deliveryTime: string
}

export type CommercialDetails = {
  productDescription: string
  productColor: string
  productDimensions: string
  validity: string
  paymentTerms: string
  commercialNotes: string
  showMaterialInPdf: boolean
}

export type CompanyInfo = {
  companyName: string
  legalName: string
  taxId: string
  whatsapp: string
  phone: string
  instagram: string
  email: string
  website: string
  logoData: string | null
  postalCode: string
  state: string
  city: string
  neighborhood: string
  street: string
  streetNumber: string
  addressComplement: string
}

export type QuoteDocumentData = {
  budgetName: string
  budgetNumber: string | null
  customer: CustomerDetails
  commercial: CommercialDetails
  company: CompanyInfo
}

export const EMPTY_CUSTOMER: CustomerDetails = {
  name: "",
  phone: "",
  deliveryDate: "",
  deliveryTime: "",
}

export const EMPTY_COMMERCIAL: CommercialDetails = {
  productDescription: "",
  productColor: "",
  productDimensions: "",
  validity: "",
  paymentTerms: "",
  commercialNotes: "",
  showMaterialInPdf: false,
}

export const EMPTY_COMPANY: CompanyInfo = {
  companyName: "",
  legalName: "",
  taxId: "",
  whatsapp: "",
  phone: "",
  instagram: "",
  email: "",
  website: "",
  logoData: null,
  postalCode: "",
  state: "",
  city: "",
  neighborhood: "",
  street: "",
  streetNumber: "",
  addressComplement: "",
}

export function formatIsoDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : ""
}

// Validade em dias: somente dígitos, sem zeros à esquerda e com até três caracteres.
export function sanitizeValidityDays(value: string): string {
  return value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 3)
}

// Valores gravados antes da validade virar dias: mantém o primeiro número informado, se houver.
export function normalizeValidityDays(stored: string): string {
  const match = /\d+/.exec(stored)
  return match ? sanitizeValidityDays(match[0]) : ""
}

export function formatValidityDays(validity: string): string {
  const days = Number.parseInt(validity, 10)
  if (!Number.isInteger(days) || days <= 0) return ""
  return `${days} ${days === 1 ? "dia" : "dias"}`
}
