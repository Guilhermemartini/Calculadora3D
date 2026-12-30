"use client"

import { catalogCategoryPath, catalogPublicPath } from "@/lib/catalog"
import type { PublicCatalog, PublicProduct } from "@/lib/catalog-public"
import { cn } from "@/lib/utils"
import { ArrowLeft, ImageIcon, MessageCircle, Sparkles } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { AvailabilityPill, StoreProductCard } from "./product-card"
import { ShareButton } from "./share-button"
import { StoreContactSection, StoreFooter, StoreHeader, StorePreviewBar } from "./store-chrome"

export function ProductDetail({ catalog, product }: { catalog: PublicCatalog; product: PublicProduct }) {
  const images = product.images.length > 0 ? product.images : product.primaryImage ? [product.primaryImage] : []
  const [activeImage, setActiveImage] = useState(0)

  useEffect(() => {
    setActiveImage(0)
  }, [product.id])

  const rootPath = catalogPublicPath(catalog.slug)
  const categoryPath = catalogCategoryPath(catalog.slug, product.categorySlug)
  const related = [
    ...catalog.products.filter((item) => item.id !== product.id && item.categoryId === product.categoryId),
    ...catalog.products.filter((item) => item.id !== product.id && item.categoryId !== product.categoryId),
  ].slice(0, 3)
  const currentImage = images[activeImage] ?? images[0] ?? null
  const unavailable = product.availabilityState === "unavailable"

  return (
    <div className="flex min-h-svh flex-col">
      {catalog.isPreview ? <StorePreviewBar /> : null}
      <StoreHeader catalog={catalog} searchAction={rootPath} />

      <main className="flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-9">
          <nav aria-label="Trilha de navegação">
            <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              <li>
                <Link href={rootPath} className="rounded transition-colors hover:text-foreground">
                  Início
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li>
                <Link href={categoryPath} className="rounded transition-colors hover:text-foreground">
                  {product.categoryName}
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="max-w-[50vw] truncate font-medium text-foreground">
                {product.name}
              </li>
            </ol>
          </nav>

          <div className="mt-5 grid gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
            <div className="flex flex-col gap-3">
              <div className="relative aspect-square overflow-hidden rounded-3xl border border-border bg-card">
                {currentImage ? (
                  // eslint-disable-next-line @next/next/no-img-element -- imagem do produto servida pela rota interna
                  <img src={currentImage} alt={product.name} className="size-full object-cover" />
                ) : (
                  <span className="flex size-full flex-col items-center justify-center gap-2 text-muted-foreground">
                    <ImageIcon className="size-10" aria-hidden="true" />
                    <span className="text-sm">Sem imagem deste produto</span>
                  </span>
                )}
              </div>

              {images.length > 1 ? (
                <div className="flex gap-3 overflow-x-auto pb-1">
                  {images.map((image, index) => (
                    <button
                      key={`${image}-${index}`}
                      type="button"
                      onClick={() => setActiveImage(index)}
                      aria-label={`Ver imagem ${index + 1} de ${images.length}`}
                      aria-current={index === activeImage ? "true" : undefined}
                      className={cn(
                        "relative size-20 shrink-0 overflow-hidden rounded-xl border bg-card outline-none transition-all focus-visible:ring-3 focus-visible:ring-ring/40",
                        index === activeImage ? "border-primary ring-2 ring-primary/25" : "border-border hover:border-foreground/30",
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- miniatura servida pela rota interna */}
                      <img src={image} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-2.5">
                <Link
                  href={categoryPath}
                  className="w-fit rounded text-xs font-semibold uppercase tracking-wider text-primary transition-opacity hover:opacity-80 outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
                >
                  {product.categoryName}
                </Link>
                <h1 className="text-3xl font-semibold leading-tight tracking-tight text-balance sm:text-4xl">{product.name}</h1>
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-2xl font-bold tabular-nums sm:text-3xl">{product.priceLabel}</p>
                  <AvailabilityPill state={product.availabilityState} label={product.availabilityLabel} />
                </div>
                {product.availabilityState === "preorder" && product.leadLabel ? (
                  <p className="text-sm text-muted-foreground">{product.leadLabel}</p>
                ) : null}
              </div>

              {product.descriptionHtml ? (
                <div
                  className="store-rich-text text-sm text-foreground"
                  // Conteúdo sanitizado no salvamento (sanitizeCatalogDescription).
                  dangerouslySetInnerHTML={{ __html: product.descriptionHtml }}
                />
              ) : null}

              {product.customizable ? (
                <div className="flex items-start gap-3 rounded-2xl border border-border bg-secondary px-4 py-3.5 text-sm">
                  <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <p className="leading-relaxed text-pretty">
                    <span className="font-medium">Produto personalizável.</span> Combine cores, tamanho e detalhes do seu jeito pelo WhatsApp.
                  </p>
                </div>
              ) : null}

              <div className="flex flex-col gap-2.5">
                <div className="flex flex-col gap-3 sm:flex-row">
                  {product.whatsappUrl ? (
                    <a
                      href={product.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
                    >
                      <MessageCircle className="size-4" aria-hidden="true" />
                      Comprar pelo WhatsApp
                    </a>
                  ) : (
                    <span className="inline-flex h-12 flex-1 items-center justify-center rounded-xl border border-border bg-muted px-6 text-center text-sm font-medium text-muted-foreground">
                      {unavailable ? "Produto indisponível no momento" : "Fale com o vendedor para comprar"}
                    </span>
                  )}
                  <ShareButton
                    url={product.url}
                    title={product.name}
                    text={`Olha o que encontrei no catálogo ${catalog.name}: ${product.name}`}
                    className="h-12"
                  />
                </div>
                {product.consultPrice && !unavailable ? (
                  <p className="text-xs leading-relaxed text-muted-foreground text-pretty">
                    Valor sob consulta: envie uma mensagem para receber o orçamento deste produto.
                  </p>
                ) : null}
                {unavailable ? (
                  <p className="text-xs leading-relaxed text-muted-foreground text-pretty">
                    Este produto não está disponível para venda no momento. Fale com {catalog.name} para saber quando ele volta.
                  </p>
                ) : null}
              </div>

              <Link
                href={rootPath}
                className="inline-flex w-fit items-center gap-2 rounded text-sm font-medium text-muted-foreground transition-colors hover:text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Voltar ao catálogo
              </Link>
            </div>
          </div >
        </div>

        {related.length > 0 ? (
          <section aria-label="Outros produtos" className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
            <div className="mb-4">
              <h2 className="text-xl font-semibold text-balance">Outros produtos</h2>
              <p className="text-sm text-muted-foreground">Mais opções do catálogo {catalog.name}.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <StoreProductCard key={item.id} catalogSlug={catalog.slug} product={item} />
              ))}
            </div>
          </section>
        ) : null}

        <StoreContactSection catalog={catalog} />
      </main>

      <StoreFooter catalog={catalog} />
    </div>
  )
}
