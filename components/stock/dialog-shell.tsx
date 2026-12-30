"use client"

import { cn } from "@/lib/utils"
import { X, type LucideIcon } from "lucide-react"
import { type ReactNode, useEffect } from "react"

export function DialogShell({
  title,
  description,
  icon: Icon,
  onClose,
  children,
  footer,
  size = "md",
}: {
  title: string
  description?: string
  icon?: LucideIcon
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  size?: "md" | "lg"
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:p-6">
      <button type="button" aria-label="Fechar" className="fixed inset-0 -z-10 cursor-default" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "my-auto w-full rounded-2xl border border-border bg-background shadow-xl",
          size === "lg" ? "max-w-3xl" : "max-w-2xl",
        )}
      >
        <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex items-start gap-3">
            {Icon ? (
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <Icon className="size-4" />
              </div>
            ) : null}
            <div>
              <h2 className="text-base font-semibold leading-tight">{title}</h2>
              {description ? <p className="mt-1 text-xs text-muted-foreground">{description}</p> : null}
            </div>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            <X className="size-4" />
          </button>
        </header>
        <div className="max-h-[calc(100vh-11rem)] overflow-y-auto px-5 py-4">{children}</div>
        {footer ? <footer className="flex flex-wrap justify-end gap-3 border-t border-border px-5 py-4">{footer}</footer> : null}
      </div>
    </div>
  )
}
