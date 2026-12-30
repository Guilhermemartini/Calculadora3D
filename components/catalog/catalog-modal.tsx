"use client"

import { X } from "lucide-react"
import { type ReactNode, useEffect } from "react"

export function CatalogModal({
  title,
  description,
  onClose,
  children,
  widthClassName = "max-w-lg",
}: {
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
  widthClassName?: string
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/50 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="catalog-modal-title"
    >
      <div className={`max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-xl ${widthClassName}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="catalog-modal-title" className="text-base font-semibold text-balance">{title}</h2>
            {description ? <p className="mt-0.5 text-xs text-muted-foreground text-pretty">{description}</p> : null}
          </div>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  )
}
