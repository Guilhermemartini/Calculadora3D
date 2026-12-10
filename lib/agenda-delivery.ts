import type { AgendaTask } from "@/app/actions/agenda"
import { toLocalDateKey } from "@/lib/agenda-filters"
import { useEffect, useState } from "react"

export type DeliveryState = "concluida" | "atrasada" | "hoje" | "futura"

export type DeliveryTone = { label: string | null; text: string; surface: string }

const DELIVERY_TONES: Record<DeliveryState, DeliveryTone> = {
  atrasada: { label: "Atrasada", text: "text-destructive", surface: "border-destructive/60 bg-destructive/10" },
  hoje: { label: "Entrega hoje", text: "text-status-today", surface: "border-status-today/60 bg-status-today/10" },
  futura: { label: null, text: "text-foreground", surface: "border-primary/30 bg-primary/10" },
  concluida: { label: null, text: "text-foreground", surface: "border-primary/30 bg-primary/10" },
}

const CREATED_AT_FORMAT = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
})

export function formatCreatedAt(createdAt: string | null) {
  return createdAt ? CREATED_AT_FORMAT.format(new Date(createdAt)) : "data não registrada"
}

export function getDeliveryState(task: AgendaTask, now: Date): DeliveryState {
  if (task.status === "concluido") return "concluida"
  const today = toLocalDateKey(now)
  const deliveryDay = task.date.slice(0, 10)
  if (deliveryDay < today) return "atrasada"
  if (deliveryDay > today) return "futura"
  const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
  return task.time < currentTime ? "atrasada" : "hoje"
}

export function getDeliveryTone(task: AgendaTask, now: Date | null): DeliveryTone {
  return DELIVERY_TONES[now ? getDeliveryState(task, now) : "futura"]
}

// The clock is read only after mount so server and client markup match during hydration.
export function useCurrentTime(intervalMs = 60_000) {
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    const refresh = () => setNow(new Date())
    refresh()
    const timer = window.setInterval(refresh, intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])
  return now
}
