"use client"

import { catalogProductPath, type ProductAvailabilityState } from "@/lib/catalog"
import type { PublicProduct } from "@/lib/catalog-public"
import { cn } from "@/lib/utils"
import { ImageIcon, MessageCircle, Star } from "lucide-react"
import Link from "next/link"

export const AVAILABILITY_VAR: Record<ProductAvailabilityState, string> = {
  available: "var(--store-available)",
  preorder: "var(--store-preorder)",
  unavailable: "var(--store-unavailable)",
}

export function AvailabilityPill({
  state,
  label,
  className,
}: {
  state: ProductAvailabilityState
  label: string
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-border bg-card/95 px-2.5 py-1 text-xs font-medium backdrop-blur",
        className,
      )}
      style={{ color: AVAILABILITY_VAR[state] }}
    >
      <span className="size-1.5 rounded-full" style={{ backgroundColor: AVAILABILITY_VAR[state] }} aria-hidden="true" />
      {label}
    </span>
  )
}

export function StoreProductCard({ catalogSlug, product }: { catalogSlug: string; product: PublicProduct }) {
  const href = catalogProductPath(catalogSlug, product.slug)

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-shadow duration-300 hover:shadow-lg">
      <Link href={href} className="relative block aspect-square overflow-hidden bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/40" tabIndex={-1} aria-hidden="true">
        {product.primaryImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- imagens do catálogo servidas pela rota interna
          <img
            src={product.primaryImage}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <span className="flex size-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImageIcon className="size-8" aria-hidden="true" />
            <span className="text-xs">Sem imagem</span>
          </span>
        )}
        {product.featured ? (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-card/95 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur">
            <Star className="size-3 fill-current text-primary" aria-hidden="true" />
            Destaque
          </span>
        ) : null}
        <AvailabilityPill state={product.availabilityState} label={product.availabilityLabel} className="absolute bottom-3 left-3" />
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{product.categoryName}</p>
        <h3 className="text-base font-semibold leading-snug text-balance">
          <Link href={href} className="rounded outline-none transition-colors hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/40">
            {product.name}
          </Link>
        </h3>
        {product.summary ? <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground text-pretty">{product.summary}</p> : null}

        <div className="mt-auto flex flex-col gap-3 pt-2">
          <p className={cn("font-bold tabular-nums", product.consultPrice ? "text-base" : "text-lg")}>{product.priceLabel}</p>
          {product.whatsappUrl ? (
            <a
              href={product.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              Comprar pelo WhatsApp
            </a>
          ) : product.availabilityState === "unavailable" ? (
            <span className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-border bg-muted px-4 text-sm font-medium text-muted-foreground">
              Indisponível no momento
            </span>
          ) : (
            <Link
              href={href}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
            >
              Ver detalhes
            </Link>
          )}
        </div>
      </div>
    </article>
  )
}
