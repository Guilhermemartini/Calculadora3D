import { cn } from "@/lib/utils"
import {
  SALE_DELIVERY_STATUS_LABELS,
  SALE_DISPLAY_STATUS_LABELS,
  SALE_PAYMENT_STATUS_LABELS,
  type SaleDeliveryStatus,
  type SaleDisplayStatus,
  type SalePaymentStatus,
} from "@/lib/sales-finance"

const displayStatusStyles: Record<SaleDisplayStatus, string> = {
  pending: "border-status-today/35 bg-status-today/15 text-status-today",
  partial: "border-primary/40 bg-primary/15 text-primary",
  paid: "border-status-done/35 bg-status-done/15 text-status-done",
  overdue: "border-destructive/40 bg-destructive/10 text-destructive",
  cancelled: "border-border bg-muted text-muted-foreground",
}

const paymentStatusStyles: Record<SalePaymentStatus, string> = {
  confirmed: "border-status-done/35 bg-status-done/15 text-status-done",
  partially_refunded: "border-status-today/35 bg-status-today/15 text-status-today",
  refunded: "border-destructive/35 bg-destructive/10 text-destructive",
}

const deliveryStatusStyles: Record<SaleDeliveryStatus, string> = {
  pending: "border-status-today/35 bg-status-today/15 text-status-today",
  in_progress: "border-primary/40 bg-primary/15 text-primary",
  done: "border-status-done/35 bg-status-done/15 text-status-done",
  cancelled: "border-border bg-muted text-muted-foreground",
}

const badgeBase =
  "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap"

export function SaleStatusBadge({ status, className }: { status: SaleDisplayStatus; className?: string }) {
  return (
    <span className={cn(badgeBase, displayStatusStyles[status], className)}>
      {SALE_DISPLAY_STATUS_LABELS[status]}
    </span>
  )
}

export function SalePaymentStatusBadge({
  status,
  className,
}: {
  status: SalePaymentStatus
  className?: string
}) {
  return (
    <span className={cn(badgeBase, paymentStatusStyles[status], className)}>
      {SALE_PAYMENT_STATUS_LABELS[status]}
    </span>
  )
}

export function SaleDeliveryStatusBadge({
  status,
  className,
}: {
  status: SaleDeliveryStatus | null
  className?: string
}) {
  if (!status) return <span className="text-xs text-muted-foreground">—</span>
  return (
    <span className={cn(badgeBase, deliveryStatusStyles[status], className)}>
      {SALE_DELIVERY_STATUS_LABELS[status]}
    </span>
  )
}
