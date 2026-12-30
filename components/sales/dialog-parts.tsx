import { AlertCircle } from "lucide-react"

export function DialogError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p className="leading-relaxed text-pretty">{message}</p>
    </div>
  )
}

export function DialogNotice({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div
      role="status"
      className="rounded-xl border border-status-done/35 bg-status-done/10 px-3.5 py-2.5 text-sm leading-relaxed text-status-done text-pretty"
    >
      {message}
    </div>
  )
}

export function formatDateTimeBR(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso))
}
