export const PAYMENT_TYPES = ["pix", "cash", "debit", "credit", "boleto", "transfer", "other"] as const
export type PaymentType = (typeof PAYMENT_TYPES)[number]

export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  pix: "PIX",
  cash: "Dinheiro",
  debit: "Cartão de Débito",
  credit: "Cartão de Crédito",
  boleto: "Boleto",
  transfer: "Transferência Bancária",
  other: "Outros",
}

export const PIX_KEY_TYPES = ["aleatoria", "cpf_cnpj", "email", "telefone"] as const
export type PixKeyType = (typeof PIX_KEY_TYPES)[number]
export const PIX_KEY_TYPE_LABELS: Record<PixKeyType, string> = {
  aleatoria: "Chave aleatória",
  cpf_cnpj: "CPF/CNPJ",
  email: "E-mail",
  telefone: "Telefone",
}

export const TRANSFER_ACCOUNT_TYPES = ["corrente", "poupanca"] as const
export type TransferAccountType = (typeof TRANSFER_ACCOUNT_TYPES)[number]
export const TRANSFER_ACCOUNT_TYPE_LABELS: Record<TransferAccountType, string> = {
  corrente: "Conta corrente",
  poupanca: "Conta poupança",
}

export type PaymentMethodConfig = {
  pixBeneficiary: string
  pixKeyType: PixKeyType
  pixKey: string
  pixQrCodeData: string | null
  debitOperator: string
  debitFee: number | null
  creditOperator: string
  creditAllowInstallments: boolean
  creditMaxInstallments: number | null
  creditFee: number | null
  boletoIssuer: string
  boletoDueDays: number | null
  boletoFee: number | null
  transferHolder: string
  transferDocument: string
  transferBank: string
  transferAgency: string
  transferAccount: string
  transferAccountType: TransferAccountType
  otherDescription: string
  otherInstructions: string
}

export const EMPTY_PAYMENT_CONFIG: PaymentMethodConfig = {
  pixBeneficiary: "",
  pixKeyType: "aleatoria",
  pixKey: "",
  pixQrCodeData: null,
  debitOperator: "",
  debitFee: null,
  creditOperator: "",
  creditAllowInstallments: false,
  creditMaxInstallments: null,
  creditFee: null,
  boletoIssuer: "",
  boletoDueDays: null,
  boletoFee: null,
  transferHolder: "",
  transferDocument: "",
  transferBank: "",
  transferAgency: "",
  transferAccount: "",
  transferAccountType: "corrente",
  otherDescription: "",
  otherInstructions: "",
}

export type PaymentMethod = {
  id: string
  name: string
  type: PaymentType
  config: PaymentMethodConfig
  isActive: boolean
  isDefault: boolean
}

export function isPaymentType(value: unknown): value is PaymentType {
  return typeof value === "string" && (PAYMENT_TYPES as readonly string[]).includes(value)
}

function readText(value: unknown): string {
  return typeof value === "string" ? value : ""
}

function readOptionalNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

// Leitura defensiva do JSON gravado: campos ausentes voltam ao padrão neutro.
export function parsePaymentConfig(raw: unknown): PaymentMethodConfig {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const keyType = PIX_KEY_TYPES.includes(source.pixKeyType as PixKeyType) ? (source.pixKeyType as PixKeyType) : "aleatoria"
  const accountType = TRANSFER_ACCOUNT_TYPES.includes(source.transferAccountType as TransferAccountType)
    ? (source.transferAccountType as TransferAccountType)
    : "corrente"
  const qrCode = typeof source.pixQrCodeData === "string" && source.pixQrCodeData.startsWith("data:image/") ? source.pixQrCodeData : null
  return {
    pixBeneficiary: readText(source.pixBeneficiary),
    pixKeyType: keyType,
    pixKey: readText(source.pixKey),
    pixQrCodeData: qrCode,
    debitOperator: readText(source.debitOperator),
    debitFee: readOptionalNumber(source.debitFee),
    creditOperator: readText(source.creditOperator),
    creditAllowInstallments: source.creditAllowInstallments === true,
    creditMaxInstallments: readOptionalNumber(source.creditMaxInstallments),
    creditFee: readOptionalNumber(source.creditFee),
    boletoIssuer: readText(source.boletoIssuer),
    boletoDueDays: readOptionalNumber(source.boletoDueDays),
    boletoFee: readOptionalNumber(source.boletoFee),
    transferHolder: readText(source.transferHolder),
    transferDocument: readText(source.transferDocument),
    transferBank: readText(source.transferBank),
    transferAgency: readText(source.transferAgency),
    transferAccount: readText(source.transferAccount),
    transferAccountType: accountType,
    otherDescription: readText(source.otherDescription),
    otherInstructions: readText(source.otherInstructions),
  }
}

export function parsePaymentMethodRow(row: Record<string, unknown>): PaymentMethod {
  return {
    id: String(row.id),
    name: readText(row.name),
    type: isPaymentType(row.type) ? row.type : "other",
    config: parsePaymentConfig(row.config),
    isActive: row.is_active === true,
    isDefault: row.is_default === true,
  }
}

export function formatOptionalCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined) return ""
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)
}
