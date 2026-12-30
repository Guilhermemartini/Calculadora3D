"use client"

import { cn } from "@/lib/utils"
import { Check, Share2 } from "lucide-react"
import { useEffect, useRef, useState } from "react"

export function ShareButton({
  url,
  title,
  text,
  label = "Compartilhar",
  className,
}: {
  url: string
  title: string
  text?: string
  label?: string
  className?: string
}) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  async function handleShare() {
    const shareData = { title, text: text ?? title, url }
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share(shareData)
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 2200)
    } catch {
      window.prompt("Copie o link para compartilhar:", url)
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleShare()}
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
        className,
      )}
    >
      {copied ? <Check className="size-4 text-[var(--store-available)]" aria-hidden="true" /> : <Share2 className="size-4" aria-hidden="true" />}
      <span aria-live="polite">{copied ? "Link copiado!" : label}</span>
    </button>
  )
}
