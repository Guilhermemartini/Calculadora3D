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
  whatsapp: string
  instagram: string
  email: string
  logoData: string | null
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
  whatsapp: "",
  instagram: "",
  email: "",
  logoData: null,
}

export function formatIsoDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : ""
}
