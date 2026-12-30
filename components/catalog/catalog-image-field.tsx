"use client"

import { CATALOG_IMAGE_MAX_BYTES, CATALOG_IMAGE_TYPES, catalogImageUrl } from "@/lib/catalog"
import { cn } from "@/lib/utils"
import { ImagePlus, Loader2, RefreshCw, Trash2 } from "lucide-react"
import { type ChangeEvent, type DragEvent, useId, useRef, useState } from "react"

export function CatalogImageField({
  value,
  onChange,
  alt,
  disabled,
  previewClassName,
  helper = "JPG, PNG ou WebP, até 5 MB",
  emptyLabel = "Selecionar ou arrastar uma imagem",
}: {
  value: string | null
  onChange: (pathname: string | null) => void
  alt: string
  disabled?: boolean
  previewClassName?: string
  helper?: string
  emptyLabel?: string
}) {
  const inputId = useId()
  const [localPreview, setLocalPreview] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const [dragging, setDragging] = useState(false)
  const previewUrlRef = useRef<string | null>(null)

  function releasePreview() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    setLocalPreview(null)
  }

  async function handleFile(file: File | undefined) {
    if (!file) return
    if (!CATALOG_IMAGE_TYPES.includes(file.type)) {
      setError("Formato não aceito. Envie uma imagem JPG, PNG ou WebP.")
      return
    }
    if (file.size === 0 || file.size > CATALOG_IMAGE_MAX_BYTES) {
      setError("A imagem deve ter no máximo 5 MB.")
      return
    }
    setError("")
    releasePreview()
    const previewUrl = URL.createObjectURL(file)
    previewUrlRef.current = previewUrl
    setLocalPreview(previewUrl)
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("file", file)
      const response = await fetch("/api/catalog-images/upload", { method: "POST", body: formData })
      const data = (await response.json()) as { pathname?: string; error?: string }
      if (!response.ok || !data.pathname) throw new Error(data.error || "Não foi possível enviar a imagem.")
      onChange(data.pathname)
      releasePreview()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível enviar a imagem.")
      releasePreview()
    } finally {
      setUploading(false)
    }
  }

  function handleInput(event: ChangeEvent<HTMLInputElement>) {
    void handleFile(event.target.files?.[0])
    event.target.value = ""
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    setDragging(false)
    if (disabled || uploading) return
    void handleFile(event.dataTransfer.files?.[0])
  }

  const previewSrc = localPreview ?? catalogImageUrl(value)

  return (
    <div className="flex flex-col gap-1.5">
      {previewSrc ? (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- imagem privada do catálogo servida com autorização */}
          <img src={previewSrc} alt={alt} className={cn("rounded-lg bg-muted object-cover", previewClassName ?? "size-16")} />
          {uploading ? (
            <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" /> Enviando imagem...
            </span>
          ) : (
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
                  releasePreview()
                  setError("")
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50"
              >
                <Trash2 className="size-3.5" />
                Remover
              </button>
            </div>
          )}
          <input id={inputId} type="file" accept={CATALOG_IMAGE_TYPES.join(",")} onChange={handleInput} disabled={disabled || uploading} className="sr-only" />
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
            "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-background px-4 py-4 text-center transition-colors hover:border-primary/60 focus-within:ring-3 focus-within:ring-ring/40",
            dragging && "border-primary bg-primary/10",
            disabled && "pointer-events-none opacity-50",
          )}
        >
          <ImagePlus className="size-5 text-primary" />
          <span className="text-xs font-medium">{emptyLabel}</span>
          <span className="text-[11px] text-muted-foreground">{helper}</span>
          <input id={inputId} type="file" accept={CATALOG_IMAGE_TYPES.join(",")} onChange={handleInput} disabled={disabled || uploading} className="sr-only" />
        </label>
      )}
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}
