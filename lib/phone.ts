const MAX_DIGITS = 11
const MIN_DIGITS = 10
const COUNTRY_CODE = "55"

// Dígitos nacionais (com DDD). O código do país é removido apenas quando o número chega completo
// com 55 na frente, para não confundir um DDD 55 digitado pelo usuário.
function nationalDigits(value: string): string {
  const raw = value.trim()
  const digits = raw.replace(/\D/g, "")
  const hasCountryCode =
    digits.length > MAX_DIGITS &&
    digits.startsWith(COUNTRY_CODE) &&
    (digits.length === MAX_DIGITS + COUNTRY_CODE.length || raw.startsWith("+"))
  return hasCountryCode ? digits.slice(COUNTRY_CODE.length) : digits
}

function phoneDigits(value: string): string {
  return nationalDigits(value).slice(0, MAX_DIGITS)
}

export function formatPhone(value: string): string {
  const digits = phoneDigits(value)
  if (digits.length === 0) return ""
  if (digits.length <= 2) return `(${digits}`
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

// Valores já salvos são formatados apenas na apresentação; quando não formam um número completo
// são exibidos exatamente como estão, sem truncar nem descartar dígitos.
export function formatPhoneForDisplay(value: string): string {
  const trimmed = value.trim()
  const digits = nationalDigits(trimmed)
  return digits.length === MIN_DIGITS || digits.length === MAX_DIGITS ? formatPhone(digits) : trimmed
}

export function phoneValidationMessage(value: string): string | null {
  const digits = nationalDigits(value)
  if (digits.length === 0) return null
  const validLength = digits.length === MIN_DIGITS || digits.length === MAX_DIGITS
  if (validLength && digits[0] !== "0") return null
  return "Informe o telefone com DDD: 10 dígitos para fixo ou 11 para celular."
}
