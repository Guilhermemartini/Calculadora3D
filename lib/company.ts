import type { CompanyInfo } from "@/lib/quote-details"

export const BRAZILIAN_STATES = [
  { value: "AC", label: "Acre" },
  { value: "AL", label: "Alagoas" },
  { value: "AP", label: "Amapá" },
  { value: "AM", label: "Amazonas" },
  { value: "BA", label: "Bahia" },
  { value: "CE", label: "Ceará" },
  { value: "DF", label: "Distrito Federal" },
  { value: "ES", label: "Espírito Santo" },
  { value: "GO", label: "Goiás" },
  { value: "MA", label: "Maranhão" },
  { value: "MT", label: "Mato Grosso" },
  { value: "MS", label: "Mato Grosso do Sul" },
  { value: "MG", label: "Minas Gerais" },
  { value: "PA", label: "Pará" },
  { value: "PB", label: "Paraíba" },
  { value: "PR", label: "Paraná" },
  { value: "PE", label: "Pernambuco" },
  { value: "PI", label: "Piauí" },
  { value: "RJ", label: "Rio de Janeiro" },
  { value: "RN", label: "Rio Grande do Norte" },
  { value: "RS", label: "Rio Grande do Sul" },
  { value: "RO", label: "Rondônia" },
  { value: "RR", label: "Roraima" },
  { value: "SC", label: "Santa Catarina" },
  { value: "SP", label: "São Paulo" },
  { value: "SE", label: "Sergipe" },
  { value: "TO", label: "Tocantins" },
] as const

export const STATE_VALUES = BRAZILIAN_STATES.map((state) => state.value) as string[]

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "")
}

export function formatCep(value: string): string {
  const digits = digitsOnly(value).slice(0, 8)
  if (digits.length <= 5) return digits
  return `${digits.slice(0, 5)}-${digits.slice(5)}`
}

export function formatTaxId(value: string): string {
  const digits = digitsOnly(value).slice(0, 14)
  if (digits.length <= 11) {
    return digits
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1-$2")
  }
  return digits
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2")
}

function isValidCpf(digits: string): boolean {
  if (digits.length !== 11 || /^(\d)\1+$/.test(digits)) return false
  for (let position = 9; position < 11; position += 1) {
    let sum = 0
    for (let index = 0; index < position; index += 1) {
      sum += Number(digits[index]) * (position + 1 - index)
    }
    const check = ((sum * 10) % 11) % 10
    if (check !== Number(digits[position])) return false
  }
  return true
}

function isValidCnpj(digits: string): boolean {
  if (digits.length !== 14 || /^(\d)\1+$/.test(digits)) return false
  const weights = [
    [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
    [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  ]
  for (let round = 0; round < 2; round += 1) {
    const size = 12 + round
    let sum = 0
    for (let index = 0; index < size; index += 1) sum += Number(digits[index]) * weights[round][index]
    const rest = sum % 11
    const check = rest < 2 ? 0 : 11 - rest
    if (check !== Number(digits[size])) return false
  }
  return true
}

export function isValidTaxId(value: string): boolean {
  const digits = digitsOnly(value)
  if (digits.length === 11) return isValidCpf(digits)
  if (digits.length === 14) return isValidCnpj(digits)
  return false
}

export function companyDisplayName(company: Pick<CompanyInfo, "companyName" | "legalName">): string {
  return company.companyName.trim() || company.legalName.trim()
}

// Monta o endereço apenas com os campos preenchidos, para uso em PDF e catálogo.
export function formatCompanyAddress(company: CompanyInfo): string {
  const street = [company.street.trim(), company.streetNumber.trim()].filter(Boolean).join(", ")
  const city = [company.city.trim(), company.state.trim()].filter(Boolean).join(" - ")
  const parts = [
    street,
    company.addressComplement.trim(),
    company.neighborhood.trim(),
    city,
    company.postalCode.trim() ? `CEP ${formatCep(company.postalCode)}` : "",
  ].filter(Boolean)
  return parts.join(" · ")
}
