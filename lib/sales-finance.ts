import { formatBRL } from "@/lib/calc"

export type SaleBaseStatus = "pending" | "partial" | "paid" | "cancelled"
export type SaleDisplayStatus = "pending" | "partial" | "paid" | "overdue" | "cancelled"
export type SalePaymentStatus = "confirmed" | "partially_refunded" | "refunded"
export type SaleSource = "standalone" | "schedule"
export type SaleDeliveryStatus = "pending" | "in_progress" | "done" | "cancelled"

export const SALE_SOURCE_LABELS: Record<SaleSource, string> = {
  standalone: "Venda avulsa",
  schedule: "Agendamento",
}

export const SALE_DISPLAY_STATUS_LABELS: Record<SaleDisplayStatus, string> = {
  pending: "Pendente",
  partial: "Parcial",
  paid: "Pago",
  overdue: "Vencido",
  cancelled: "Cancelado",
}

export const SALE_PAYMENT_STATUS_LABELS: Record<SalePaymentStatus, string> = {
  confirmed: "Confirmado",
  partially_refunded: "Parcialmente estornado",
  refunded: "Estornado",
}

export const SALE_DELIVERY_STATUS_LABELS: Record<SaleDeliveryStatus, string> = {
  pending: "A fazer",
  in_progress: "Em produção",
  done: "Concluído",
  cancelled: "Cancelado",
}

export const SALE_FILTER_STATUS_VALUES: SaleDisplayStatus[] = [
  "pending",
  "partial",
  "paid",
  "overdue",
  "cancelled",
]

export function isSaleSource(value: unknown): value is SaleSource {
  return value === "standalone" || value === "schedule"
}

export function isSaleDisplayStatus(value: unknown): value is SaleDisplayStatus {
  return typeof value === "string" && (SALE_FILTER_STATUS_VALUES as string[]).includes(value)
}

export function isSaleDeliveryStatus(value: unknown): value is SaleDeliveryStatus {
  return typeof value === "string" && (Object.keys(SALE_DELIVERY_STATUS_LABELS) as string[]).includes(value)
}

export function toCents(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100)
}

export function centsToNumber(cents: number): number {
  return Math.round(cents) / 100
}

export function centsToDb(cents: number): string {
  return (Math.round(cents) / 100).toFixed(2)
}

export function formatCents(cents: number): string {
  return formatBRL(Math.round(cents) / 100)
}

export function formatDateBR(value: string | null | undefined): string {
  if (!value) return ""
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : ""
}

export function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

// O sistema é usado no Brasil: o dia corrente é calculado em horário de Brasília para
// não marcar vendas como vencidas antes da meia-noite local.
export function todayIsoDate(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

export type SaleFinancialInput = {
  originalCents: number
  discountCents: number
  finalCents: number
  cancelled: boolean
  dueDate: string | null
  netReceivedCents: number
  refundedCents: number
  todayIso?: string
}

export type SaleFinancials = {
  originalCents: number
  discountCents: number
  finalCents: number
  receivedCents: number
  refundedCents: number
  balanceCents: number
  baseStatus: SaleBaseStatus
  displayStatus: SaleDisplayStatus
  overdue: boolean
  maxPaymentCents: number
  maxDiscountCents: number
}

export function deriveSaleStatus(finalCents: number, netReceivedCents: number): Exclude<SaleBaseStatus, "cancelled"> {
  const balance = Math.max(0, finalCents - Math.max(0, netReceivedCents))
  if (balance <= 0) return "paid"
  return netReceivedCents > 0 ? "partial" : "pending"
}

// Regras centralizadas da etapa 06 (seções 10, 12, 14 e 15 da SPEC).
export function calculateSaleFinancials(input: SaleFinancialInput): SaleFinancials {
  const originalCents = Math.max(0, Math.round(input.originalCents))
  const discountCents = Math.max(0, Math.round(input.discountCents))
  const finalCents = Math.max(0, Math.round(input.finalCents))
  const receivedCents = Math.max(0, Math.round(input.netReceivedCents))
  const refundedCents = Math.max(0, Math.round(input.refundedCents))

  if (input.cancelled) {
    return {
      originalCents,
      discountCents,
      finalCents,
      receivedCents,
      refundedCents,
      balanceCents: 0,
      baseStatus: "cancelled",
      displayStatus: "cancelled",
      overdue: false,
      maxPaymentCents: 0,
      maxDiscountCents: 0,
    }
  }

  const balanceCents = Math.max(0, finalCents - receivedCents)
  const baseStatus = deriveSaleStatus(finalCents, receivedCents)
  const overdue =
    balanceCents > 0 && input.dueDate !== null && input.dueDate < (input.todayIso ?? todayIsoDate())
  const displayStatus: SaleDisplayStatus = overdue ? "overdue" : baseStatus

  return {
    originalCents,
    discountCents,
    finalCents,
    receivedCents,
    refundedCents,
    balanceCents,
    baseStatus,
    displayStatus,
    overdue,
    maxPaymentCents: balanceCents,
    maxDiscountCents: balanceCents,
  }
}

export function paymentStatusFromRefunds(amountCents: number, refundedCents: number): SalePaymentStatus {
  if (refundedCents <= 0) return "confirmed"
  return refundedCents >= amountCents ? "refunded" : "partially_refunded"
}

export function refundableCents(amountCents: number, refundedCents: number): number {
  return Math.max(0, Math.round(amountCents) - Math.round(refundedCents))
}

export type DiscountComputation = {
  limitCents: number
  requestedCents: number
  appliedCents: number
  adjusted: boolean
  newFinalCents: number
}

// Seção 07.1/07.2: o desconto máximo é o saldo pendente e o excedente é ajustado
// automaticamente ao limite antes da confirmação.
export function computeDiscount(
  currentFinalCents: number,
  netReceivedCents: number,
  requestedDiscountCents: number,
): DiscountComputation {
  const final = Math.max(0, Math.round(currentFinalCents))
  const received = Math.max(0, Math.round(netReceivedCents))
  const limitCents = Math.max(0, final - received)
  const requestedCents = Math.max(0, Math.round(requestedDiscountCents))
  const appliedCents = Math.min(requestedCents, limitCents)
  return {
    limitCents,
    requestedCents,
    appliedCents,
    adjusted: requestedCents > limitCents,
    newFinalCents: final - appliedCents,
  }
}

// Seção 07.5: alteração direta do valor nunca fica abaixo do valor líquido recebido
// nem acima do valor final atual.
export function computeDirectValue(
  currentFinalCents: number,
  netReceivedCents: number,
  requestedFinalCents: number,
): DiscountComputation {
  const final = Math.max(0, Math.round(currentFinalCents))
  const received = Math.max(0, Math.round(netReceivedCents))
  const requested = Math.max(0, Math.round(requestedFinalCents))
  const floor = Math.min(final, received)
  const newFinalCents = Math.min(final, Math.max(floor, requested))
  const appliedCents = final - newFinalCents
  return {
    limitCents: Math.max(0, final - received),
    requestedCents: requested,
    appliedCents,
    adjusted: newFinalCents !== requested,
    newFinalCents,
  }
}

export function paymentAmountError(amountCents: number, balanceCents: number): string | null {
  if (!Number.isFinite(amountCents) || amountCents <= 0) return "Informe um valor de pagamento maior que zero."
  if (balanceCents <= 0) return "Esta venda não possui saldo pendente para receber."
  if (amountCents > balanceCents) {
    return `O valor máximo disponível para recebimento é ${formatCents(balanceCents)}.`
  }
  return null
}

export function refundAmountError(amountCents: number, availableCents: number): string | null {
  if (!Number.isFinite(amountCents) || amountCents <= 0) return "Informe um valor de estorno maior que zero."
  if (availableCents <= 0) return "Este pagamento já foi integralmente estornado."
  if (amountCents > availableCents) {
    return `O valor máximo disponível para estorno é ${formatCents(availableCents)}.`
  }
  return null
}

export function paymentKindLabel(amountCents: number, balanceCents: number): string {
  return amountCents >= balanceCents ? "Pagamento integral" : "Pagamento parcial"
}
