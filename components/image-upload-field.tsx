"use client"

import { cn } from "@/lib/utils"
import { ImagePlus, RefreshCw, Trash2 } from "lucide-react"
import { type ChangeEvent, type DragEvent, useId, useState } from "react"

type ImageUploadFieldProps = {
  value: string | null
  onChange: (value: string | null) => void
  accept: string[]
  maxBytes: number
  title: string
  hint: string
  previewAlt: string
  previewClassName?: string
  className?: string
  disabled?: boolean
}

function formatBytes(bytes: number): string {
  if (bytes >= 1_048_576) {
    const megabytes = bytes / 1_048_576
    return `${Number.isInteger(megabytes) ? megabytes : megabytes.toFixed(1)} MB`
  }
  return `${Math.round(bytes / 1024)} KB`
}

function formatLabel(mimeTypes: string[]): string {
  return mimeTypes
    .map((type) => (type === "image/jpeg" ? "JPG" : type.replace("image/", "").toUpperCase()))
    .join(", ")
}

export function ImageUploadField({
  value,
  onChange,
  accept,
  maxBytes,
  title,
  hint,
  previewAlt,
  previewClassName,
  className,
  disabled,
}: ImageUploadFieldProps) {
  const inputId = useId()
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState("")

  function handleFile(file: File | undefined) {
    if (!file) return
    if (!accept.includes(file.type)) {
      setError(`Formato não aceito. Envie uma imagem ${formatLabel(accept)}.`)
      return
    }
    if (file.size > maxBytes) {
      setError(`A imagem deve ter no máximo ${formatBytes(maxBytes)}.`)
      return
    }
    setError("")
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === "string") onChange(reader.result)
    }
    reader.onerror = () => setError("Não foi possível ler a imagem.")
    reader.readAsDataURL(file)
  }

  function handleInput(event: ChangeEvent<HTMLInputElement>) {
    handleFile(event.target.files?.[0])
    event.target.value = ""
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    setDragging(false)
    if (disabled) return
    handleFile(event.dataTransfer.files?.[0])
  }

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {value ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background p-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- preview local em data URL */}
          <img
            src={value}
            alt={previewAlt}
            className={cn("size-16 shrink-0 rounded-lg bg-muted object-contain", previewClassName)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor={inputId}
              className={cn(
                "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/40",
                disabled && "pointer-events-none opacity-50",
              )}
            >
              <RefreshCw className="size-3.5" />
              Substituir
            </label>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                onChange(null)
                setError("")
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50"
            >
              <Trash2 className="size-3.5" />
              Remover
            </button>
          </div>
          <input id={inputId} type="file" accept={accept.join(",")} onChange={handleInput} disabled={disabled} className="sr-only" />
        </div>
      ) : (
        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            event.preventDefault()
            if (!disabled) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-background px-4 py-6 text-center transition-colors hover:border-primary/60 focus-within:ring-3 focus-within:ring-ring/40",
            dragging && "border-primary bg-primary/10",
            disabled && "pointer-events-none opacity-50",
          )}
        >
          <ImagePlus className="size-5 text-primary" />
          <span className="text-sm font-medium">{title}</span>
          <span className="text-xs text-muted-foreground">{hint}</span>
          <input id={inputId} type="file" accept={accept.join(",")} onChange={handleInput} disabled={disabled} className="sr-only" />
        </label>
      )}
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}
