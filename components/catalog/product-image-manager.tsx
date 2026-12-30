"use client"

import { CATALOG_IMAGE_MAX_BYTES, CATALOG_IMAGE_TYPES, catalogImageUrl } from "@/lib/catalog"
import { cn } from "@/lib/utils"
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Star, Trash2 } from "lucide-react"
import { type ChangeEvent, type DragEvent, useRef, useState } from "react"

export type ProductImageDraft = {
  id: string
  pathname: string
  isPrimary: boolean
}

const MAX_IMAGES = 12

const ICON_BUTTON =
  "flex size-7 items-center justify-center rounded-md bg-background/90 text-muted-foreground shadow-sm transition-colors hover:bg-background hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-40"

export function ProductImageManager({
  value,
  onChange,
  disabled,
}: {
  value: ProductImageDraft[]
  onChange: (images: ProductImageDraft[]) => void
  disabled?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const replaceRef = useRef<HTMLInputElement>(null)
  const [replaceIndex, setReplaceIndex] = useState<number | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const [dragging, setDragging] = useState(false)

  async function uploadOne(file: File): Promise<string> {
    if (!CATALOG_IMAGE_TYPES.includes(file.type)) throw new Error(`"${file.name}": use JPG, PNG ou WebP.`)
    if (file.size === 0 || file.size > CATALOG_IMAGE_MAX_BYTES) throw new Error(`"${file.name}": a imagem deve ter no máximo 5 MB.`)
    const formData = new FormData()
    formData.append("file", file)
    const response = await fetch("/api/catalog-images/upload", { method: "POST", body: formData })
    const data = (await response.json()) as { pathname?: string; error?: string }
    if (!response.ok || !data.pathname) throw new Error(data.error || `Não foi possível enviar "${file.name}".`)
    return data.pathname
  }

  async function addFiles(files: File[]) {
    if (files.length === 0) return
    setError("")
    const room = MAX_IMAGES - value.length
    if (room <= 0) {
      setError(`Limite de ${MAX_IMAGES} imagens por produto.`)
      return
    }
    const accepted = files.slice(0, room)
    if (files.length > room) setError(`Foram adicionadas apenas ${room} imagem(ns): limite de ${MAX_IMAGES} imagens por produto.`)
    setUploading(true)
    const added: ProductImageDraft[] = []
    try {
      for (const file of accepted) {
        const pathname = await uploadOne(file)
        added.push({ id: crypto.randomUUID(), pathname, isPrimary: false })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível enviar a imagem.")
    } finally {
      setUploading(false)
      if (added.length > 0) {
        const merged = [...value, ...added]
        if (!merged.some((image) => image.isPrimary)) merged[0] = { ...merged[0], isPrimary: true }
        onChange(merged)
      }
    }
  }

  function handleAddInput(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ""
    void addFiles(files)
  }

  function handleReplaceInput(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    const index = replaceIndex
    setReplaceIndex(null)
    if (!file || index === null) return
    void (async () => {
      setError("")
      setUploading(true)
      try {
        const pathname = await uploadOne(file)
        onChange(value.map((image, position) => (position === index ? { ...image, pathname } : image)))
      } catch (err) {
        setError(err instanceof Error ? err.message : "Não foi possível substituir a imagem.")
      } finally {
        setUploading(false)
      }
    })()
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    if (disabled || uploading) return
    void addFiles(Array.from(event.dataTransfer.files ?? []))
  }

  function setPrimary(index: number) {
    onChange(value.map((image, position) => ({ ...image, isPrimary: position === index })))
  }

  function remove(index: number) {
    const next = value.filter((_, position) => position !== index)
    if (next.length > 0 && !next.some((image) => image.isPrimary)) next[0] = { ...next[0], isPrimary: true }
    onChange(next)
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= value.length) return
    const next = [...value]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled && !uploading) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "grid grid-cols-2 gap-3 rounded-xl sm:grid-cols-3 lg:grid-cols-4",
          dragging && "rounded-xl ring-3 ring-primary/40",
        )}
      >
        {value.map((image, index) => (
          <div key={image.id} className="flex flex-col gap-1.5">
            <div className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element -- imagem privada do catálogo servida com autorização */}
              <img src={catalogImageUrl(image.pathname) ?? ""} alt={`Imagem ${index + 1} do produto`} className="size-full object-cover" />
              {image.isPrimary ? (
                <span className="absolute left-1.5 top-1.5 rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground">
                  Principal
                </span>
              ) : null}
              <div className="absolute right-1.5 top-1.5 flex gap-1">
                <button
                  type="button"
                  className={ICON_BUTTON}
                  title={image.isPrimary ? "Imagem principal" : "Definir como principal"}
                  aria-label={image.isPrimary ? `Imagem ${index + 1} já é a principal` : `Definir imagem ${index + 1} como principal`}
                  aria-pressed={image.isPrimary}
                  disabled={disabled || image.isPrimary}
                  onClick={() => setPrimary(index)}
                >
                  <Star className={cn("size-3.5", image.isPrimary && "fill-current text-primary")} />
                </button>
                <button
                  type="button"
                  className={ICON_BUTTON}
                  title="Remover imagem"
                  aria-label={`Remover imagem ${index + 1}`}
                  disabled={disabled || uploading}
                  onClick={() => remove(index)}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
              <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between">
                <button
                  type="button"
                  className={ICON_BUTTON}
                  title="Mover para a esquerda"
                  aria-label={`Mover imagem ${index + 1} para a esquerda`}
                  disabled={disabled || uploading || index === 0}
                  onClick={() => move(index, -1)}
                >
                  <ArrowLeft className="size-3.5" />
                </button>
                <button
                  type="button"
                  className={ICON_BUTTON}
                  title="Mover para a direita"
                  aria-label={`Mover imagem ${index + 1} para a direita`}
                  disabled={disabled || uploading || index === value.length - 1}
                  onClick={() => move(index, 1)}
                >
                  <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => {
                setReplaceIndex(index)
                replaceRef.current?.click()
              }}
              className="h-8 rounded-lg border border-border text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50"
            >
              Substituir imagem
            </button>
          </div>
        ))}

        {value.length < MAX_IMAGES ? (
          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => inputRef.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-background p-3 text-center transition-colors hover:border-primary/60 focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50"
          >
            {uploading ? <Loader2 className="size-5 animate-spin text-primary" /> : <ImagePlus className="size-5 text-primary" />}
            <span className="text-xs font-medium">{uploading ? "Enviando..." : "Adicionar imagem"}</span>
            <span className="text-[11px] leading-tight text-muted-foreground">JPG, PNG ou WebP até 5 MB</span>
          </button>
        ) : null}
      </div>

      <p className="text-xs text-muted-foreground">
        Envie, arraste ou substitua imagens. A imagem marcada como principal é usada na vitrine e é obrigatória para publicar o produto.
      </p>
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}

      <input ref={inputRef} type="file" accept={CATALOG_IMAGE_TYPES.join(",")} multiple onChange={handleAddInput} className="sr-only" tabIndex={-1} aria-hidden="true" />
      <input ref={replaceRef} type="file" accept={CATALOG_IMAGE_TYPES.join(",")} onChange={handleReplaceInput} className="sr-only" tabIndex={-1} aria-hidden="true" />
    </div>
  )
}
